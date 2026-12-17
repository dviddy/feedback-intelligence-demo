const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { JSDOM, VirtualConsole, requestInterceptor } = require('jsdom');

const root = path.join(__dirname, '..');
const preview = 'strategic-intelligence';
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const html = read(preview + '/index.html');
const scripts = [...html.matchAll(/<script defer src="([^"]+)"/g)]
  .map(([, file]) => path.posix.normalize(preview + '/' + file));
const coreScripts = scripts.slice(0, -1);
const clone = value => JSON.parse(JSON.stringify(value));

function loadCore() {
  const context = vm.createContext({ window: {} });
  for (const file of coreScripts) vm.runInContext(read(file), context, { filename: file });
  return context.window;
}

const core = loadCore();
const model = core.STRATEGIC_INTELLIGENCE.build();
const [signIn, callback, card] = model.cases;
const comments = observations => observations.flatMap(row => row.sources);
const sourceIds = observations => Array.from(comments(observations), source => source.recordId);

test('opportunity order follows the authored walkthrough and support uses complete native V2 membership', () => {
  assert.deepEqual(Array.from(model.cases, row => row.id), ['sign-in', 'callback', 'card']);
  const expected = [
    [signIn, 1, [
      'JDEMO2-login-failure-frustrated-access-3',
    ]],
    [callback, 2, [
      'JDEMO2-service-wait-time-callback-not-yet-3',
      'JDEMO2-service-wait-time-month-end-queue-3',
    ]],
    [card, 2, [
      'JDEMO2-supplemental-card-decline-card-test-needed-2-expectation',
      'JDEMO2-card-decline-card-test-needed-3',
      'JDEMO2-card-decline-cash-original-unverified-3',
    ]],
  ];
  const originals = new Map(core.FEEDBACK_JOURNEY_PROVENANCE_V2.evidenceRecords.map(row => [row.recordId, row]));
  for (const [item, episodes, ids] of expected) {
    assert.deepEqual(sourceIds(item.analysis.observations), ids);
    assert.equal(item.analysis.evidenceStrength.supportingJourneyCount, episodes);
    assert.equal(item.analysis.evidenceStrength.supportingObservationCount, ids.length);
    for (const row of item.analysis.observations) {
      for (const source of row.sources) {
        assert.equal(source.text, originals.get(source.recordId).text);
        assert.equal(source.text.slice(source.span.start, source.span.end), source.quote);
        assert.equal(originals.get(source.recordId).episodeId, row.episodeId);
        assert.ok(Date.parse(source.knownAt) <= Date.parse(row.effectiveCutoff));
        assert.ok(Date.parse(row.effectiveCutoff) <= Date.parse(model.journeyCutoff));
      }
    }
  }
});

test('inclusive reporting periods reconcile complete main feedback numerators, denominators and exact comments', () => {
  const { current, comparison } = model.evidenceReceipt;
  assert.deepEqual(clone(current), ['2026-07-03', '2026-09-30']);
  assert.deepEqual(clone(comparison), ['2026-04-04', '2026-07-02']);
  assert.deepEqual(clone(model.counts), { current: 626, comparison: 556 });
  const source = core.FEEDBACK_DEMO_DATA.records;
  assert.equal(source.length, 1200);
  for (const [key, period, expectedTotal, expectedLogin] of [
    ['current', current, 626, 43], ['comparison', comparison, 556, 23],
  ]) {
    const cohort = Array.from(source.filter(row => row.date >= period[0] && row.date <= period[1]));
    const login = cohort.filter(row => row.trend === 'Login Failure');
    assert.equal(cohort.length, expectedTotal);
    assert.equal(login.length, expectedLogin);
    assert.deepEqual(clone(signIn.feedback[key + 'DenominatorIds']), cohort.map(row => row.id));
    assert.deepEqual(clone(signIn.feedback[key + 'RecordIds']), login.map(row => row.id));
    assert.deepEqual(clone(signIn.feedback[key + 'Comments']), clone(login));
    assert.equal(signIn.feedback[key + 'Prevalence'], expectedLogin / expectedTotal);
  }
  assert.equal(model.journeyCutoff, '2026-09-30T23:59:59.000Z');
});

test('cohort metrics keep native units and exact membership apart from opportunity support', () => {
  const [startDate, endDate] = model.evidenceReceipt.current;
  const projection = core.FEEDBACK_JOURNEY_MODEL_V2.project(core.FEEDBACK_JOURNEY_PROVENANCE_V2, {
    period: { startDate, endDate },
  });
  const metrics = core.FEEDBACK_JOURNEY_METRICS_V2.measure(projection);
  const login = metrics.journeys.find(row => row.journeyId === 'journey-login-failure');
  const cards = metrics.journeys.find(row => row.journeyId === 'journey-card-decline');
  for (const [adapted, native, unit, num, den] of [
    [signIn.analysis.descriptiveMetrics[0], login.attempts.repeated, 'attempt', 9, undefined],
    [signIn.analysis.descriptiveMetrics[1], login.assistance.distinctContacts, 'assistedContact', 9, undefined],
    [signIn.analysis.descriptiveMetrics[2], login.highEffortShare, 'interaction', 8, 51],
    [card.analysis.descriptiveMetrics[0], cards.outcomes.issueResolution.buckets.resolved.share, 'episode', 5, 12],
  ]) {
    assert.equal(adapted.populationUnit, unit);
    assert.equal(adapted.value, native.value);
    assert.deepEqual(adapted.membership.numerator, native.membership.numerator);
    assert.deepEqual(adapted.membership.denominator, native.membership.denominator);
    assert.equal(adapted.membership.numerator.memberIds.length, num);
    assert.equal(adapted.membership.denominator?.memberIds.length, den);
  }
  assert.equal(callback.analysis.descriptiveMetrics.length, 0);
});

test('preserves the conflicting browser evidence, later callback completion and card outcome contrast', () => {
  const browser = signIn.competingExplanation;
  assert.equal(browser.status, 'withheld');
  assert.equal(browser.reason, 'conflictingEvidence');
  assert.equal(browser.recommendation, undefined);
  const [conflict] = browser.qualifications;
  assert.deepEqual(sourceIds([conflict.observation]), ['JDEMO2-login-failure-browser-conflict-1']);
  assert.deepEqual(sourceIds(conflict.qualifyingEvidence), [
    'JDEMO2-login-failure-browser-conflict-2', 'JDEMO2-login-failure-browser-conflict-3',
  ]);
  assert.equal(conflict.qualifyingEvidence[1].sources[0].diagnosticStatus, 'inconclusive');
  const [superseded] = callback.analysis.qualifications;
  assert.equal(superseded.reason, 'supersededByEligibleEvidence');
  assert.deepEqual(sourceIds([superseded.observation]), ['JDEMO2-service-wait-time-callback-late-record-3']);
  assert.deepEqual(sourceIds(superseded.qualifyingEvidence), ['JDEMO2-service-wait-time-callback-late-record-4']);
  assert.equal(superseded.observation.episodeId, superseded.qualifyingEvidence[0].episodeId);
  assert.ok(!sourceIds(callback.analysis.observations).some(id => id.includes('callback-after-boundary')));
  assert.deepEqual(Array.from(card.contextEvidence, row => row.recordId), [
    'JDEMO2-card-decline-cash-original-unverified-2', 'JDEMO2-card-decline-moved-to-phone-4',
  ]);
  for (const row of card.contextEvidence) {
    assert.ok(Date.parse(row.knownAt) <= Date.parse(row.effectiveCutoff));
    assert.ok(!sourceIds(card.analysis.observations).includes(row.recordId));
  }
});

test('missing qualifying evidence stays unavailable and does not revise the simulated approval', () => {
  const window = loadCore();
  const record = window.FEEDBACK_JOURNEY_PROVENANCE_V2.evidenceRecords
    .find(row => row.recordId === 'JDEMO2-login-failure-frustrated-access-3');
  record.text = record.text.replace('gave me no hint', 'gave a clue');
  const receipt = window.STRATEGIC_INTELLIGENCE.build();
  assert.equal(receipt.cases[0].analysis, undefined);
  assert.equal(receipt.cases[0].analysisWithheld.reason, 'noMatchingEvidence');
  assert.equal(receipt.plan.scheduled[0].item.decision.disposition, 'approved-scheduled');
});

test('roadmap calendar uses inclusive day lengths and released exact approvals', () => {
  const plan = model.plan;
  assert.deepEqual(Array.from(plan.scheduled, ({ item, start, end, offset, days }) =>
    [item.id, start, end, offset, days]), [['sign-in', '2027-01-11', '2027-02-05', 10, 26]]);
  assert.deepEqual(Array.from(plan.months, row => row.days), [31, 28, 31]);
  assert.equal(plan.totalDays, 90);
  assert.deepEqual(Array.from(plan.unscheduled, item => item.id), ['callback']);
  assert.deepEqual(Array.from(plan.deferred, item => item.id), ['card']);

  const project = core.STRATEGIC_INTELLIGENCE.projectRoadmap;
  for (const edit of [
    scenario => { scenario.roadmap.approved = false; },
    scenario => { scenario.roadmap.approvedInitiatives = []; },
    scenario => { scenario.cases[0].initiative.revision = 'INIT-ACCESS-01 v2'; },
    scenario => { scenario.cases[0].decision.evidenceRevision = 'different evidence revision'; },
    scenario => { scenario.cases[0].decision.authority = 'System recommendation'; },
    scenario => { scenario.cases[0].decision.date = '2026-10-17'; },
    scenario => { scenario.cases[0].decision.window = ['2027-02-30', '2027-03-03']; },
    scenario => { scenario.cases[0].decision.window = ['2027-01-11']; },
  ]) {
    const changed = clone(core.STRATEGIC_SCENARIO);
    edit(changed);
    assert.equal(project(changed).scheduled.length, 0);
  }
  const changed = clone(core.STRATEGIC_SCENARIO);
  changed.roadmap.approvedInitiatives.push(changed.cases[2].initiative.revision);
  changed.cases[2].decision.window = ['2027-01-18', '2027-01-29'];
  assert.equal(project(changed).scheduled.length, 1);
  assert.equal(project(changed).deferred.length, 1);
  changed.cases[1].decision.window = ['2027-02-01', '2027-02-10'];
  assert.equal(project(changed).unscheduled.length, 0);
});

test('source boundary rejects nonsynthetic data and receipt version mismatches', () => {
  for (const edit of [
    window => { window.FEEDBACK_DEMO_DATA.meta.synthetic = false; },
    window => { window.FEEDBACK_JOURNEY_PROVENANCE_V2.provenance.kind = 'institutional'; },
    window => { window.FEEDBACK_JOURNEY_PROVENANCE_V2.fixtureVersion = 'unreviewed'; },
    window => { window.STRATEGIC_SCENARIO.evidenceReceipt.ruleVersion = 2; },
  ]) {
    const window = loadCore();
    edit(window);
    assert.throws(() => window.STRATEGIC_INTELLIGENCE.build(), /bundled synthetic sources|contract version/);
  }
});

const origin = 'https://offline-preview.test';
const styles = ['assets/brand.css', preview + '/preview.css'];
const injected = '<img src="https://unexpected.test/probe" onerror="window.payloadRan=true">';
async function openPreview(t, { inject = false } = {}) {
  const requests = [];
  const errors = [];
  const blockedCalls = [];
  const virtualConsole = new VirtualConsole().on('jsdomError', error => errors.push(error));
  const dom = new JSDOM(html, {
    url: origin + '/' + preview + '/index.html', runScripts: 'dangerously', virtualConsole,
    resources: { interceptors: [requestInterceptor(request => {
      const url = new URL(request.url);
      requests.push(url.href);
      const file = url.pathname.slice(1);
      if (url.origin !== origin || ![...scripts, ...styles].includes(file)) return new Response('', { status: 403 });
      let content = read(file);
      if (inject && file === 'data/demo-data.js') {
        content = content.replaceAll('My username and password worked last week;', injected.replaceAll('"', '\\"') + ' My username and password worked last week;');
      }
      return new Response(content, {
        headers: { 'Content-Type': styles.includes(file) ? 'text/css' : 'application/javascript' },
      });
    })] },
    beforeParse(window) {
      // jsdom has no native modal implementation. Browser validation exercises the real dialog.
      Object.assign(window.HTMLDialogElement.prototype, {
        showModal() { this.open = true; },
        close() { this.open = false; this.dispatchEvent(new window.Event('close')); },
      });
      const forbidden = name => () => {
        blockedCalls.push(name);
        throw new Error('Unexpected API use: ' + name);
      };
      for (const name of ['fetch', 'XMLHttpRequest', 'WebSocket', 'EventSource']) window[name] = forbidden(name);
      for (const name of ['localStorage', 'sessionStorage', 'indexedDB', 'caches']) {
        Object.defineProperty(window, name, { get: forbidden(name) });
      }
      window.navigator.sendBeacon = forbidden('sendBeacon');
      Object.defineProperty(window.document, 'cookie', { get: forbidden('cookie'), set: forbidden('cookie') });
    },
  });
  t.after(() => dom.window.close());
  await new Promise(resolve => dom.window.addEventListener('load', resolve, { once: true }));
  assert.equal(dom.window.document.querySelector('[role="alert"]'), null);
  return { window: dom.window, d: dom.window.document, requests, errors, blockedCalls };
}

const openCard = (d, id) => d.querySelector(`.opportunity-card[data-case="${id}"] button`).click();
const selectTab = (d, label) => d.getElementById('tab-' + label).click();

test('opportunity and roadmap navigation open the correct modal, with focus restoration and keyboard tabs', async t => {
  const { window, d, errors } = await openPreview(t);
  for (const [id, heading] of [['sign-in', /rejected sign-in/], ['callback', /requesting a callback/], ['card', /original card works/]]) {
    const trigger = d.querySelector(`.opportunity-card[data-case="${id}"] button`);
    trigger.click();
    assert.equal(d.querySelector('dialog').open, true);
    assert.match(d.getElementById('case-title').textContent, heading);
    d.querySelector('#panel-overview button').click();
    const evidenceTab = d.getElementById('tab-evidence');
    assert.equal(d.activeElement, evidenceTab);
    evidenceTab.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'End', bubbles: true }));
    assert.equal(d.activeElement.id, 'tab-measurement');
    assert.equal(d.querySelectorAll('[role="tabpanel"]:not([hidden])').length, 1);
    d.querySelector('[aria-label="Close opportunity"]').click();
    assert.equal(d.activeElement, trigger);
  }
  assert.deepEqual([...d.querySelectorAll('.timeline-row[data-case]')].map(row => row.dataset.case), ['sign-in']);
  assert.equal(d.querySelector('.timeline-bar').style.getPropertyValue('--duration'), '28.888888888888886%');
  for (const id of ['sign-in', 'callback', 'card']) {
    d.querySelector(`#roadmap [data-case="${id}"] button`).click();
    assert.equal(d.getElementById('tab-initiative').getAttribute('aria-selected'), 'true');
    selectTab(d, 'evidence');
    assert.ok(d.getElementById('panel-evidence').querySelector('blockquote'));
    d.querySelector('[aria-label="Close opportunity"]').click();
  }
  assert.deepEqual(errors, []);
});

test('disclosures render exact evidence as text and preserve all current or comparison members', async t => {
  const { window, d, errors, requests } = await openPreview(t, { inject: true });
  openCard(d, 'sign-in');
  selectTab(d, 'evidence');
  const panel = d.getElementById('panel-evidence');
  const details = [...panel.querySelectorAll('.period-comments')];
  for (const [index, period] of ['current', 'comparison'].entries()) {
    const disclosure = details[index];
    disclosure.open = true;
    disclosure.dispatchEvent(new window.Event('toggle'));
    const quotes = [...disclosure.querySelectorAll('figure')];
    assert.deepEqual(quotes.map(row => row.dataset.recordId), clone(signIn.feedback[period + 'RecordIds']));
  }
  const quote = panel.querySelector('[data-record-id="DEMO-0761"] blockquote');
  assert.ok(quote.textContent.includes(injected));
  assert.equal(quote.querySelector('img'), null);
  assert.equal(window.payloadRan, undefined);
  assert.ok(requests.every(url => new URL(url).origin === origin));
  assert.deepEqual(errors, []);
});

test('measurement shows candidate definitions and provenance without invented outcomes or live approvals', async t => {
  const { d } = await openPreview(t);
  for (const item of model.cases) {
    openCard(d, item.id);
    selectTab(d, 'measurement');
    const panel = d.getElementById('panel-measurement');
    assert.match(panel.textContent, /Actual outcomeUnavailable/);
    assert.match(panel.textContent, /BaselineUnavailable/);
    assert.match(panel.textContent, /TargetPending/);
    for (const key of ['title', 'provenance', 'owner', 'numerator', 'denominator', 'source']) {
      assert.ok(panel.textContent.includes(item.measure[key]));
    }
    assert.equal(panel.querySelector('form, input, select, textarea, button'), null);
    d.querySelector('[aria-label="Close opportunity"]').click();
  }
});

test('the entry point and inspected views load only bundled assets and never use storage or dispatch APIs', async t => {
  const { d, errors, requests, blockedCalls } = await openPreview(t);
  for (const item of model.cases) {
    openCard(d, item.id);
    for (const label of ['evidence', 'assessment', 'initiative', 'measurement']) selectTab(d, label);
    d.querySelector('[aria-label="Close opportunity"]').click();
  }
  assert.deepEqual(requests.map(url => url.replace(origin + '/', '')).sort(), [...scripts, ...styles].sort());
  assert.equal(d.querySelector('input[type="file"], form, iframe'), null);
  assert.match(d.querySelector('meta[http-equiv="Content-Security-Policy"]').content, /connect-src 'none'/);
  assert.deepEqual(blockedCalls, []);
  assert.deepEqual(errors, []);
});

const planning = core.STRATEGIC_PLANNING;
const authority = (role, extra = {}) => ({ actor: 'Fictional Reviewer', role, rationale: 'Simulated review for this scope.', confirm: true, ...extra });
const newSession = () => planning.create(model);
const assessmentInput = (session, id, action) => {
  const snapshot = session.snapshot();
  return authority(planning.strategy, {
    action, contextRevision: snapshot.contexts.at(-1)?.revision ?? 0,
    assessmentRevision: snapshot.cases[id].assessments.at(-1)?.revision ?? 0,
    relevance: 'Access recovery supports the fictional strategic objective.',
    assessment: 'Use a controlled test and preserve existing controls.', revisit: 'After coverage review.',
  });
};
const draftData = {
  name: 'Controlled recovery pilot', objective: 'Test safety-reviewed recovery wording', kind: 'Limited pilot',
  outcome: 'Understand if members identify the correct next step', scope: 'Controlled test only',
  alternatives: 'Retain current wording', owner: 'Fictional Digital Banking', departments: 'Fictional Identity',
  resources: 'Use authorized study time', dependencies: 'Review security language',
  risks: 'Disclosure of account validity', conditions: 'Use approved prompts and controlled scenarios',
  timing: 'Scheduled', start: '2028-02-27', end: '2028-03-03',
};
const measureData = {
  name: 'Correct next step', purpose: 'Check comprehension', definition: 'Eligible participants identifying the next step',
  unit: 'Share', calculation: 'Ratio', numerator: 'Correct responses', denominator: 'Eligible completed responses',
  population: 'Consented participants with a completed scenario', source: 'Controlled study notes',
  methodology: 'Collect after each assigned scenario', owner: 'Fictional Research',
  cadence: 'After the pilot', criteria: 'Review results and coverage before expansion',
};

function selectForDevelopment(session, id = 'sign-in') {
  const context = session.snapshot().contexts.at(-1) ?? session.saveContext({ objectives: 'Fictional safe account access' });
  session.assess(id, assessmentInput(session, id, 'investigate'));
  session.investigate(id, {
    contextRevision: context.revision, investigationRevision: session.snapshot().cases[id].investigations.length,
    symptoms: 'Unclear next step after rejection', requirements: 'Review synthetic authentication traces.',
  });
  session.assess(id, assessmentInput(session, id, 'validate'));
  session.assess(id, assessmentInput(session, id, 'select'));
}

function draft(session, edits = {}, id = 'sign-in') {
  const data = session.snapshot();
  return session.saveProposal(id, { ...draftData, ...edits, contextRevision: data.contexts.at(-1).revision,
    proposalRevision: data.cases[id].proposals.length, newRevision: true });
}

function measure(session, edits = {}, id = 'sign-in') {
  const data = session.snapshot();
  return session.saveMeasure(id, { ...measureData, ...edits, contextRevision: data.contexts.at(-1).revision,
    proposalRevision: data.cases[id].proposals.length, measureRevision: data.cases[id].measures.length });
}

function decisionInput(session, edits = {}, id = 'sign-in') {
  const data = session.snapshot();
  return authority(planning.leadership, {
    contextRevision: data.contexts.at(-1).revision, proposalRevision: data.cases[id].proposals.length,
    measureRevision: data.cases[id].measures.length, action: 'approve', conditions: true, reviewed: true, ...edits,
  });
}

function releaseInput(session, edits = {}) {
  const snapshot = session.snapshot();
  return authority(planning.leadership, { contextRevision: snapshot.contexts.at(-1).revision,
    releaseRevision: snapshot.releases.length, available: clone(snapshot.available),
    items: clone(snapshot.available), reviewed: true, ...edits });
}

test('reference model is detached and frozen, while new planning sessions and resets are independent', () => {
  const original = JSON.stringify(model);
  assert.equal(Object.isFrozen(model.cases[0].analysis.observations[0].sources[0]), true);
  assert.equal(Object.isFrozen(model.plan.scheduled[0].item.decision.window), true);
  assert.equal(Object.isFrozen(core.STRATEGIC_SCENARIO.cases[0].decision), false);
  const session = newSession();
  const second = newSession();
  selectForDevelopment(session);
  draft(session);
  const snap = session.snapshot();
  snap.cases['sign-in'].proposals[0].data.name = 'Changed from outside';
  assert.equal(session.snapshot().cases['sign-in'].proposals[0].data.name, draftData.name);
  assert.equal(second.snapshot().contexts.length, 0);
  session.reset();
  assert.deepEqual(clone(session.snapshot()), clone(second.snapshot()));
  assert.equal(JSON.stringify(model), original);
});

test('context revisions invalidate draft readiness and reopen opportunity review without rewriting decisions', () => {
  const session = newSession();
  selectForDevelopment(session);
  const first = draft(session);
  const kpi = measure(session);
  const stale = decisionInput(session);
  assert.equal(session.saveContext({ contextRevision: 1, objectives: 'Fictional safe account access' }).revision, 1);
  const CT = session.saveContext({ contextRevision: 1, objectives: 'Revised fictional objective' });
  assert.equal(CT.revision, 2);
  assert.throws(() => session.saveContext({ contextRevision: 1, objectives: 'Stale editor' }), /latest context/);
  assert.equal(first.pin.contextRevision, 1);
  assert.equal(kpi.contextRevision, 1);
  assert.throws(() => session.decide('sign-in', stale), /current institutional context/);
  assert.throws(() => session.decide('sign-in', decisionInput(session)), /select this opportunity/i);
  selectForDevelopment(session);
  assert.throws(() => session.decide('sign-in', decisionInput(session)), /changed/);
  assert.equal(draft(session).pin.contextRevision, 2);
  assert.equal(session.snapshot().cases['sign-in'].proposals[0].pin.contextRevision, 1);
});

test('named human assessment requires rationale, appropriate role and explicit progression', () => {
  const session = newSession();
  session.saveContext({ objectives: 'Fictional relevance' });
  assert.throws(() => session.assess('sign-in', assessmentInput(session, 'sign-in', 'select')), /before taking/);
  assert.throws(() => session.assess('sign-in', {
    ...assessmentInput(session, 'sign-in', 'investigate'), role: 'System',
  }), /authorized role/);
  assert.throws(() => session.assess('sign-in', {
    ...assessmentInput(session, 'sign-in', 'investigate'), rationale: '',
  }), /rationale/);
  session.assess('sign-in', assessmentInput(session, 'sign-in', 'investigate'));
  assert.throws(() => session.assess('sign-in', assessmentInput(session, 'sign-in', 'validate')), /before taking/);
  const rejected = session.assess('sign-in', assessmentInput(session, 'sign-in', 'reject'));
  assert.equal(rejected.action, 'reject');
  assert.throws(() => session.assess('sign-in', assessmentInput(session, 'sign-in', 'defer')), /reopen/);
  session.assess('sign-in', assessmentInput(session, 'sign-in', 'review'));
  assert.throws(() => session.assess('sign-in', {
    ...assessmentInput(session, 'sign-in', 'defer'), revisit: '',
  }), /reconsider/);
  assert.equal(session.assess('sign-in', assessmentInput(session, 'sign-in', 'defer')).action, 'defer');
  assert.equal(signIn.analysis.evidenceStrength.supportingObservationCount, 1);
});

test('root-cause validation requires operational provenance, conflict reconciliation and independent human confirmation', () => {
  const session = newSession();
  session.saveContext({ objectives: 'Fictional safe access' });
  session.assess('sign-in', assessmentInput(session, 'sign-in', 'investigate'));
  const input = authority(planning.analyst, {
    contextRevision: 1, investigationRevision: 0, validate: true, independent: true, sufficient: true,
    symptoms: 'Unclear prompt', requirements: 'Validate a bounded log trace', corroboration: 'Controlled reproduction',
    operationalSource: 'Fictional security log study A', conflicts: 'Same error on another browser',
    reconciliation: 'Observed the same ambiguous message under the controlled test on both versions',
    conclusion: 'Prompt was ambiguous in the controlled scenario.',
  });
  for (const changes of [
    { operationalSource: '' }, { independent: false }, { sufficient: false }, { conflicts: '' },
    { reconciliation: '' }, { conclusion: '' }, { role: planning.strategy }, { confirm: false },
  ]) assert.throws(() => session.investigate('sign-in', { ...input, ...changes }), /operational source|authorized role/);
  const validated = session.investigate('sign-in', input);
  assert.equal(validated.status, 'validated');
  assert.equal(validated.confirmation.role, planning.analyst);
  assert.throws(() => session.investigate('sign-in', input), /latest investigation/);
});

test('incomplete initiatives, unresolved interventions and missing or incomplete measurement cannot be approved', () => {
  const session = newSession();
  selectForDevelopment(session);
  draft(session, { owner: '', end: '2028-02-30' });
  assert.throws(() => session.decide('sign-in', decisionInput(session)), /owner.*valid schedule/);
  draft(session, { kind: 'Intervention' });
  assert.throws(() => session.decide('sign-in', decisionInput(session)), /validated cause/);
  draft(session, { timing: 'Unscheduled' });
  assert.throws(() => session.decide('sign-in', decisionInput(session)), /clear dates/);
  draft(session);
  assert.throws(() => session.decide('sign-in', decisionInput(session)), /Save a measurement/);
  measure(session, { denominator: '', baseline: '50%', target: '80%' });
  assert.throws(() => session.decide('sign-in', decisionInput(session)), /denominator.*baseline.*target date/);
  assert.equal(session.snapshot().available.length, 0);
});

test('decision review binds the exact initiative and plan, with no automatic approval or target adoption', () => {
  const session = newSession();
  selectForDevelopment(session);
  const first = draft(session);
  measure(session);
  const stale = decisionInput(session);
  const second = draft(session, { scope: 'Controlled usability test with approved prompts' });
  assert.equal(second.revision, first.revision + 1);
  assert.throws(() => session.decide('sign-in', stale), /exact current/);
  measure(session, { target: '75%', targetDate: '2028-03-31' });
  const reviewed = decisionInput(session);
  measure(session, { target: '80%', targetDate: '2028-03-31' });
  assert.throws(() => session.decide('sign-in', reviewed), /latest measurement/);
  assert.throws(() => session.decide('sign-in', decisionInput(session, { reviewed: false })), /exact proposal/);
  assert.throws(() => session.decide('sign-in', decisionInput(session, { role: planning.strategy })), /authorized role/);
  assert.throws(() => session.decide('sign-in', decisionInput(session, { conditions: false })), /dependencies/);
  const decision = session.decide('sign-in', decisionInput(session));
  assert.equal(decision.targetApproved, false);
  assert.equal(decision.proposalRevision, second.revision);
  assert.equal(session.snapshot().releases.length, 0);
  assert.throws(() => session.decide('sign-in', decisionInput(session)), /exact current/);
});

test('simulated initiative approval and release preserve an open cause, exact sequence and leap-year geometry', () => {
  const session = newSession();
  selectForDevelopment(session);
  draft(session);
  measure(session, { baseline: '50%', baselineProvenance: 'Fictional planning assumption for the test cohort',
    target: '80%', targetDate: '2028-03-31' });
  const approve = session.decide('sign-in', decisionInput(session, { approveTarget: true }));
  assert.equal(approve.targetApproved, true);
  assert.equal(session.snapshot().cases['sign-in'].investigations[0].status, 'open');
  assert.equal(session.snapshot().releases.length, 0);
  assert.throws(() => session.release(releaseInput(session, { reviewed: false })), /exact roadmap/);
  assert.throws(() => session.release(releaseInput(session, { role: planning.strategy })), /authorized role/);
  assert.throws(() => session.release(releaseInput(session, { items: [{ id: 'card', revision: 1 }] })), /only exact approved/i);
  selectForDevelopment(session, 'callback');
  draft(session, { name: 'Callback diagnostic', kind: 'Diagnostic review', timing: 'Unscheduled', start: '', end: '' }, 'callback');
  measure(session, {}, 'callback');
  session.decide('callback', decisionInput(session, {}, 'callback'));
  const ordered = releaseInput(session);
  ordered.items.reverse();
  const released = session.release(ordered);
  assert.deepEqual(Array.from(released.items, row => row.id), ['callback', 'sign-in']);
  assert.equal(released.items[0].proposal.timing, 'Unscheduled');
  const calendar = planning.timeline(released.items);
  assert.deepEqual(Array.from(calendar.bands, band => band.days), [29, 31]);
  assert.deepEqual(Array.from(calendar.scheduled, row => [row.offset, row.days]), [[26, 6]]);
  assert.equal(calendar.totalDays, 60);
  assert.throws(() => session.release(ordered), /revisions changed/);
});

test('material edits, deferral, reapproval and rerelease preserve committed initiative and roadmap history', () => {
  const session = newSession();
  selectForDevelopment(session);
  draft(session);
  measure(session);
  const approved = session.decide('sign-in', decisionInput(session));
  const oldRelease = session.release(releaseInput(session));
  const oldPlan = JSON.stringify(oldRelease);
  const staleReleaseForm = releaseInput(session);
  draft(session, { name: 'Revised pilot', start: '2028-03-01' });
  const defer = session.decide('sign-in', decisionInput(session, { action: 'defer' }));
  assert.equal(defer.action, 'defer');
  assert.equal(session.snapshot().available[0].revision, 1);
  draft(session, { name: 'Revised pilot', start: '2028-03-01' });
  measure(session, { target: '78%', targetDate: '2028-03-20' });
  const reapprove = session.decide('sign-in', decisionInput(session, { approveTarget: true }));
  assert.equal(reapprove.proposalRevision, 3);
  assert.throws(() => session.release(staleReleaseForm), /revisions changed/);
  assert.throws(() => session.release(releaseInput(session, { items: [{ id: 'sign-in', revision: 1 }] })), /only exact approved/i);
  const amended = session.release(releaseInput(session));
  session.saveContext({ contextRevision: 1, objectives: 'New fictional objective' });
  const snap = session.snapshot();
  assert.equal(JSON.stringify(snap.releases[0]), oldPlan);
  assert.deepEqual(snap.cases['sign-in'].decisions[0], approved);
  assert.equal(amended.items[0].revision, 3);
  assert.equal(amended.items[0].proposal.start, '2028-03-01');
  assert.equal(snap.releases[0].contextRevision, 1);
});

function submit(d, label, data) {
  const control = [...d.querySelectorAll('button[type=submit]')].find(row => row.textContent === label);
  assert.ok(control, `Found action ${label}`);
  const form = control.form;
  for (const [name, value] of Object.entries(data)) {
    const element = form.elements.namedItem(name);
    assert.ok(element, `Found field ${name}`);
    if (element.type === 'checkbox') element.checked = value;
    else element.value = value;
  }
  form.dispatchEvent(new d.defaultView.Event('submit', { bubbles: true, cancelable: true }));
  return form.querySelector('[role=alert]').textContent;
}

test('executive summary and evidence visuals derive exact counts while technical details start collapsed', async t => {
  const { d } = await openPreview(t);
  assert.deepEqual([...d.querySelectorAll('.summary-metrics dd')].map(row => row.textContent), ['3', '2', '1', '1']);
  openCard(d, 'sign-in');
  selectTab(d, 'evidence');
  assert.match(d.querySelector('#current-decision').textContent, /Pilot approved/);
  const [current, comparison] = d.querySelectorAll('.period-measure');
  assert.match(current.textContent, /43 of 626 records/);
  assert.match(comparison.textContent, /23 of 556 records/);
  assert.equal(d.querySelector('.quote').firstElementChild.tagName, 'BLOCKQUOTE');
  assert.equal(d.querySelector('.quote-details').open, false);
  assert.equal([...d.querySelectorAll('summary')].find(row => row.textContent === 'Methodology').parentElement.open, false);
});

test('interactive form workflow saves decisions, releases exact approvals, and keeps reference and session state separate', async t => {
  const { d, window, requests, errors, blockedCalls } = await openPreview(t);
  const mode = name => d.getElementById('mode-' + name).click();
  const close = () => d.querySelector('[aria-label="Close opportunity"]').click();
  const assessment = (choice, extra = {}) => ({
    ...authority(planning.strategy), choice, relevance: 'Safe access', assessment: injected, ...extra,
  });
  const walkthrough = d.querySelector('#roadmap').textContent;
  mode('planning');
  assert.match(d.querySelector('#roadmap').textContent, /No roadmap release/);
  assert.equal(submit(d, 'Save context', { objectives: injected, priorities: 'Safe recovery' }), '');
  openCard(d, 'sign-in');
  selectTab(d, 'assessment');
  assert.equal(submit(d, 'Confirm opportunity decision', assessment('Investigation requested')), '');
  assert.equal(submit(d, 'Save investigation', { symptoms: 'Rejected sign-in', requirements: 'Review simulated operational logs.' }), '');
  assert.equal(submit(d, 'Confirm opportunity decision', assessment('Organizational relevance validated')), '');
  assert.equal(submit(d, 'Confirm opportunity decision', assessment('Selected for development')), '');
  assert.match(d.getElementById('case-title').textContent, /rejected sign-in/);
  assert.equal(d.querySelector('#panel-assessment img'), null);
  assert.ok(d.querySelector('#panel-assessment').textContent.includes(injected));
  selectTab(d, 'initiative');
  assert.equal(submit(d, 'Save initiative draft', draftData), '');
  const approve = { ...authority(planning.leadership), choice: 'Approve', conditions: true, reviewed: true };
  assert.match(submit(d, 'Confirm leadership decision', approve), /Save a measurement plan/);
  selectTab(d, 'measurement');
  assert.equal(submit(d, 'Save measurement plan', { ...measureData, target: '80%', targetDate: '2028-03-31' }), '');
  assert.match(d.getElementById('panel-measurement').textContent, /BaselineUnavailableTarget80%Proposed/);
  selectTab(d, 'initiative');
  assert.equal(submit(d, 'Confirm leadership decision', { ...approve, approveTarget: true }), '');
  assert.match(d.querySelector('.workflow [aria-current="step"]').textContent, /Roadmap releaseCurrent/);
  assert.equal(d.querySelectorAll('.workflow [aria-current="step"]').length, 1);
  assert.match(d.querySelector('#current-decision').textContent, /Initiative approved/);
  selectTab(d, 'measurement');
  assert.match(d.getElementById('panel-measurement').textContent, /Target80%Approved · simulated/);
  close();
  assert.equal(d.activeElement.id, 'open-sign-in');
  assert.match(d.querySelector('#roadmap').textContent, /No roadmap release/);
  assert.equal(d.querySelector('.strategic-report'), null);
  assert.equal(submit(d, 'Confirm roadmap release', {
    ...authority(planning.leadership), actor: '=1+1', rationale: 'First export checkpoint.',
    'include-sign-in': true, 'order-sign-in': '1', reviewed: true,
  }), '');
  assert.match(d.querySelector('#roadmap').textContent, /Released roadmap v1/);
  assert.equal(d.querySelector('#roadmap .timeline-row[data-case]').dataset.case, 'sign-in');
  assert.match(d.querySelector('.opportunity-card[data-case="sign-in"] .status').textContent, /Released to roadmap/);
  openCard(d, 'sign-in');
  assert.match(d.querySelector('#current-decision').textContent, /Released to roadmap/);
  assert.equal(d.querySelector('.workflow [aria-current="step"]'), null);
  close();
  mode('walkthrough');
  assert.equal(d.querySelector('#roadmap').textContent, walkthrough);
  assert.equal(d.querySelector('form'), null);
  mode('planning');
  assert.match(d.querySelector('#roadmap').textContent, /Released roadmap v1/);
  assert.equal(submit(d, 'Confirm roadmap release', {
    ...authority(planning.leadership), rationale: 'Second export checkpoint.',
    'include-sign-in': true, 'order-sign-in': '1', reviewed: true,
  }), '');
  const report = d.querySelector('.strategic-report');
  const reportText = () => report.querySelector('.report-body').textContent;
  const releasePicker = report.querySelector('select');
  assert.equal(releasePicker.value, '2');
  assert.match(reportText(), /Strategic roadmap v2.*Second export checkpoint/);
  releasePicker.value = '1';
  releasePicker.dispatchEvent(new window.Event('change'));
  assert.match(reportText(), /Strategic roadmap v1.*First export checkpoint/);
  assert.doesNotMatch(reportText(), /Second export checkpoint/);
  assert.match(reportText(), /Measurement plan v1.*80% · Approved \(simulated\).*Actual outcomeUnavailable/);
  let printed = false;
  let exportedBlob;
  let downloadedAs;
  window.print = () => { printed = true; };
  window.URL.createObjectURL = blob => { exportedBlob = blob; return 'blob:local-report'; };
  window.URL.revokeObjectURL = () => {};
  window.HTMLAnchorElement.prototype.click = function () { downloadedAs = this.download; };
  [...report.querySelectorAll('button')].find(row => row.textContent === 'Print / save PDF').click();
  assert.equal(printed, true);
  [...report.querySelectorAll('button')].find(row => row.textContent === 'Download roadmap CSV').click();
  assert.equal(downloadedAs, 'strategic-roadmap-v1.csv');
  const exportedCsv = await new Promise((resolve, reject) => {
    const reader = new window.FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsText(exportedBlob);
  });
  assert.match(exportedCsv, /"Synthetic","1","'=1\+1","1","sign-in"/);
  assert.match(exportedCsv, /"80%","Approved \(simulated\)","2028-03-31","Unavailable"/);
  assert.ok(d.getElementById('planning-context').textContent.includes(injected));
  assert.equal(d.querySelector('img'), null);
  d.querySelector('.reset-session summary').click();
  [...d.querySelectorAll('button')].find(row => row.textContent === 'Confirm reset').click();
  assert.match(d.querySelector('#roadmap').textContent, /No roadmap release/);
  assert.doesNotMatch(d.getElementById('planning-context').textContent, /Current context v/);
  assert.equal(window.payloadRan, undefined);
  assert.deepEqual(requests.map(url => url.replace(origin + '/', '')).sort(), [...scripts, ...styles].sort());
  assert.deepEqual(blockedCalls, []);
  assert.deepEqual(errors, []);
});

test('workflow derives seven stages and sends stale, incomplete and open-cause cases to the applicable next editor', () => {
  const guide = core.STRATEGIC_GUIDE;
  const session = newSession();
  const read = () => guide.progress(session.snapshot(), signIn, planning);
  assert.equal(read().stages.length, 7);
  assert.equal(read().next.editor, 'context');
  session.saveContext({ objectives: 'Safe account access' });
  assert.equal(read().next.choice, 'review');
  session.assess('sign-in', assessmentInput(session, 'sign-in', 'review'));
  assert.equal(read().next.choice, 'investigate');
  session.assess('sign-in', assessmentInput(session, 'sign-in', 'investigate'));
  assert.equal(read().next.editor, 'investigation');
  session.investigate('sign-in', { contextRevision: 1, investigationRevision: 0, symptoms: 'Unclear prompt', requirements: 'Review logs.' });
  assert.equal(read().next.choice, 'validate');
  assert.equal(read().stages[2].status, 'Optional');
  session.assess('sign-in', assessmentInput(session, 'sign-in', 'validate'));
  assert.equal(read().next.choice, 'select');
  session.assess('sign-in', assessmentInput(session, 'sign-in', 'select'));
  assert.equal(read().next.editor, 'proposal');
  draft(session, { owner: '' });
  assert.equal(read().next.label, 'Complete initiative draft');
  draft(session, { kind: 'Intervention' });
  assert.equal(read().next.editor, 'investigation');
  draft(session);
  assert.equal(read().next.editor, 'measure');
  measure(session, { numerator: '' });
  assert.equal(read().next.label, 'Complete measurement plan');
  measure(session);
  assert.equal(read().next.editor, 'approval');
  session.decide('sign-in', decisionInput(session));
  assert.equal(read().next.editor, 'release');
  session.saveContext({ contextRevision: 1, objectives: 'Revised before release' });
  assert.equal(read().next.editor, 'release');
  assert.equal(read().stages[5].status, 'Complete');
  session.release(releaseInput(session));
  assert.equal(read().next, null);
  assert.equal(read().stages[6].status, 'Complete');
  selectForDevelopment(session);
  draft(session, { scope: 'New limited study' });
  assert.equal(read().next.editor, 'measure');
  session.saveContext({ contextRevision: 2, objectives: 'Revised objective' });
  assert.equal(read().stages[1].status, 'Review required');
  assert.equal(read().stages[3].status, 'Review required');
  assert.equal(session.snapshot().releases[0].items[0].revision, 3);
});

test('draft suggestions cite exact scoped evidence and omit operational facts and commitments', () => {
  const guide = core.STRATEGIC_GUIDE;
  const revision = { revision: 1, data: { objectives: 'Simulated safe recovery' } };
  for (const group of ['assessment', 'investigation', 'proposal', 'measure']) {
    const suggestion = guide.suggestions(signIn, revision, group, model.evidenceReceipt.id);
    assert.match(suggestion.provenance, /JHCU-Q3-2026 v1.*login.authentication-recovery-guidance.*Context v1/);
    assert.equal(suggestion.evidence[0].recordId, 'JDEMO2-login-failure-frustrated-access-3');
    assert.equal(suggestion.evidence[0].text, signIn.analysis.observations[0].sources[0].text);
    assert.ok(suggestion.evidence.some(row => row.recordId.endsWith('browser-conflict-3')));
    const forbidden = ['owner', 'resources', 'start', 'end', 'target', 'baseline', 'corroboration', 'conclusion'];
    assert.ok(suggestion.entries.every(([field]) => !forbidden.includes(field)));
  }
  assert.equal(guide.suggestions({ ...signIn, analysis: null }, revision, 'assessment', model.evidenceReceipt.id).entries.length, 0);
  assert.equal(Object.hasOwn(Object.fromEntries(guide.suggestions(callback, revision, 'investigation', model.evidenceReceipt.id).entries), 'attribution'), false);
});

test('guided navigation opens exact prerequisites, applies drafts only by request and requires confirmation with remembered identity', async t => {
  const { d, blockedCalls, errors } = await openPreview(t);
  d.getElementById('mode-planning').click();
  openCard(d, 'sign-in');
  const next = () => d.querySelector('[data-next]').click();
  next();
  assert.equal(d.querySelector('dialog').open, false);
  assert.equal(d.querySelector('[data-editor=context]').open, true);
  assert.equal(submit(d, 'Save context', { objectives: injected }), '');
  openCard(d, 'sign-in');
  next();
  const assessment = () => d.querySelector('[data-editor=assessment] form');
  assert.equal(assessment().elements.choice.value, 'Under review');
  assert.equal(assessment().elements.assessment.value, '');
  assessment().elements.assessment.value = 'My original assessment';
  assessment().querySelector('[data-use-draft]').click();
  assert.equal(assessment().elements.assessment.value, 'My original assessment');
  assert.match(assessment().elements.relevance.value, /<img/);
  assert.equal(d.querySelector('img'), null);
  assert.equal(submit(d, 'Confirm opportunity decision', { ...authority(planning.strategy), remember: true }), '');
  next();
  assert.equal(assessment().elements.choice.value, 'Investigation requested');
  assert.equal(assessment().elements.actor.value, 'Fictional Reviewer');
  assert.equal(assessment().elements.role.value, planning.strategy);
  assert.equal(assessment().elements.confirm.checked, false);
  assert.match(submit(d, 'Confirm opportunity decision', { rationale: 'Proceed.' }), /Confirm the decision/);
  assessment().querySelector('[data-use-draft]').click();
  assert.equal(assessment().elements.rationale.value, 'Proceed.');
  assessment().elements.confirm.checked = true;
  const values = Object.fromEntries(new d.defaultView.FormData(assessment()));
  assert.deepEqual([values.actor, values.role, values.rationale, values.confirm],
    ['Fictional Reviewer', planning.strategy, 'Proceed.', 'on']);
  assert.equal(submit(d, 'Confirm opportunity decision', { confirm: true }), '');
  next();
  const investigation = d.querySelector('[data-editor=investigation]');
  assert.equal(investigation.open, true);
  assert.equal(investigation.querySelector('[name=symptoms]').value, '');
  investigation.querySelector('[data-use-draft]').click();
  assert.match(investigation.querySelector('[name=symptoms]').value, /guidance gap/);
  assert.equal(investigation.querySelector('[name=corroboration]').value, '');
  assert.equal(investigation.querySelector('[name=role]').value, '');
  assert.equal(investigation.querySelector('[name=validate]').checked, false);
  assert.deepEqual(blockedCalls, []);
  assert.deepEqual(errors, []);
});
