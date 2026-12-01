const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { JSDOM } = require('jsdom');
const { calculateFinancialScenario } = require('../journey-view-v2.js');

const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
const base = 'https://dviddy.github.io/feedback-intelligence-demo/';
const fragment = '#journey-mapping';
const preview = '?journeyVersion=2';
const scripts = ['data/demo-data.js', 'data/recurring-language.js', 'presentation.js', 'data/journey-provenance.js',
  'journey-model.js', 'executive-report-pdf.js', 'executive-report-adapter.js', 'journey-view-v2.js', 'demo.js'];
const previewScripts = ['data/journey-provenance-v2.js', 'journey-model-v2.js', 'journey-metrics-v2.js', 'journey-improvement-v2.js'];

async function app(t, { url = base + fragment, alter } = {}) {
  const dom = new JSDOM(read('index.html'), { url, runScripts: 'outside-only', pretendToBeVisual: true });
  t.after(() => dom.window.close());
  const w = dom.window;
  const d = w.document;
  const requested = [];
  const append = d.head.append.bind(d.head);
  d.head.append = (...nodes) => {
    append(...nodes);
    for (const node of nodes) {
      if (node.tagName !== 'SCRIPT') continue;
      const src = node.getAttribute('src');
      assert.ok(previewScripts.includes(src), `Unexpected preview source ${src}`);
      requested.push(src);
      w.queueMicrotask(() => {
        w.eval(read(src));
        if (src === previewScripts[0]) alter?.(w.FEEDBACK_JOURNEY_PROVENANCE_V2);
        node.dispatchEvent(new w.Event('load'));
      });
    }
  };
  for (const file of scripts) w.eval(read(file));
  if (w.DemoJourneyPreview) {
    await w.DemoJourneyPreview.load();
    await Promise.resolve();
  }
  const generate = () => d.querySelector('.pain-point-generate').click();
  const maps = () => Array.from(d.querySelectorAll('.journey-v2-map'));
  const nav = key => d.querySelector(`.section-nav [data-workspace="${key}"]`).click();
  const change = (id, value) => {
    const element = d.getElementById(id);
    element.value = value;
    element.dispatchEvent(new w.Event('change'));
  };
  const apply = () => d.getElementById('periodForm').dispatchEvent(new w.Event('submit', { cancelable: true }));
  const period = (start, end) => {
    change('periodPreset', 'custom');
    d.getElementById('compareEnabled').checked = false;
    change('currentStart', start);
    change('currentEnd', end);
    apply();
  };
  return { d, w, requested, generate, maps, nav, change, apply, period };
}

const stage = (map, index) => map.querySelectorAll('.journey-v2-stage')[index];
const measure = (map, key) => map.querySelector(`.journey-v2-measure[data-metric="${key}"]`);
const evidence = map => map.querySelector('.journey-v2-evidence');
const recordIds = panel => Array.from(panel.querySelectorAll('.journey-v2-record'), row => row.dataset.recordId);
const populationButton = (panel, label) =>
  Array.from(panel.querySelectorAll('.journey-v2-evidence-tabs button')).find(node => node.textContent === label);
function allRecords(panel) {
  const more = Array.from(panel.querySelectorAll('button')).find(node => node.textContent === 'Show more evidence');
  while (!more.hidden) more.click();
  return recordIds(panel);
}
function currentProjection(w) {
  return w.FEEDBACK_JOURNEY_MODEL_V2.project(w.FEEDBACK_JOURNEY_PROVENANCE_V2,
    { period: { startDate: '2026-07-03', endDate: '2026-09-30' } });
}

test('the hosted default and old V2 link load V2 while the explicit legacy link loads V1', async t => {
  for (const query of ['', preview]) {
    const state = await app(t, { url: base + query + fragment });
    assert.deepEqual(state.requested, previewScripts);
    assert.equal(state.w.location.search, query);
    assert.equal(state.w.location.hash, fragment);
    state.generate();
    assert.equal(state.maps().length, 2);
  }
  for (const url of [base + '?journeyVersion=1' + fragment, 'http://127.0.0.1:8000/index.html?journeyVersion=1' + fragment]) {
    const original = await app(t, { url });
    original.generate();
    assert.deepEqual(original.requested, []);
    assert.equal(original.w.FEEDBACK_JOURNEY_PROVENANCE_V2, undefined);
    assert.equal(original.w.FEEDBACK_JOURNEY_IMPROVEMENT_V2, undefined);
    assert.equal(original.maps().length, 0);
    assert.equal(original.d.querySelectorAll('.member-journey .lifecycle-matrix').length, 2);
  }
});

test('the public URL starts at the launch page and all seven workspaces open with V2 enabled', async t => {
  const state = await app(t, { url: base });
  const { d } = state;
  assert.equal(d.getElementById('startExperience').hidden, false);
  d.getElementById('loadDemoButton').click();
  const keys = ['executive-summary', 'visual-intelligence', 'experience-intelligence', 'journey-mapping',
    'recurring-language', 'detailed-feedback', 'about'];
  for (const key of keys) {
    state.nav(key);
    assert.deepEqual([...d.querySelectorAll('[data-workspace-view]:not([hidden])')].map(view => view.dataset.workspaceView), [key]);
  }
  state.nav('journey-mapping');
  state.generate();
  assert.deepEqual(state.maps().map(map => map.dataset.journeyId), ['journey-login-failure', 'journey-card-decline']);
});

test('Top 3 preserves main-analysis rank and counts, uses stable identities, and does not substitute', async t => {
  const { d, maps, generate } = await app(t, { alter(fixture) {
    fixture.definitions.find(row => row.mainExperienceId === 'demo-login-failure').name = 'Login Failure reference';
  } });
  const rows = Array.from(d.querySelectorAll('#painPointSelection tbody tr'));
  assert.deepEqual(rows.map(row => row.dataset.experience), ['Login Failure', 'Unexpected Fee', 'Card Decline']);
  assert.deepEqual(rows.map(row => row.querySelector('.pain-point-records strong').textContent), ['43', '35', '24']);
  assert.match(rows[1].textContent, /Unavailable.*No linked journey data/);
  assert.equal(d.getElementById('journeySelectionCount').textContent, '2 of 3 ranked experiences available to map');
  assert.equal(d.querySelector('.pain-point-generate').textContent, 'Generate 2 Member Journey Maps');
  generate();
  assert.deepEqual(maps().map(row => row.dataset.journeyId), ['journey-login-failure', 'journey-card-decline']);
  assert.match(maps()[0].querySelector('h4').textContent, /Login Failure reference/);
  assert.equal(d.querySelector('.pain-point-generate').textContent, '2 Member Journey Maps Generated');
});

test('executive counts, ratios, reference stage reach, and unclassified observations reconcile exactly', async t => {
  const { generate, maps } = await app(t);
  generate();
  const [login, card] = maps();
  const values = map => Array.from(map.querySelectorAll('.journey-v2-measure strong'), node => node.textContent);
  assert.deepEqual(values(login), ['14', '53', '15.7%', '46.2%']);
  assert.deepEqual(values(card), ['15', '53', '8.2%', '41.7%']);
  assert.match(login.querySelector('.journey-v2-context').textContent, /Established.*Account Access & Identity.*Jul 3.*Sep 30, 2026/);
  assert.match(measure(login, 'effort.high.share').textContent, /8 of 51 classified interactions/);
  assert.match(measure(login, 'outcome.issueResolution.resolved.share').textContent, /6 of 13 known outcomes/);
  const expected = [[9, '64.3%', 9], [14, '100%', 15], [7, '50%', 7], [7, '50%', 10], [11, '78.6%', 11]];
  for (const [index, [episodes, reach, interactions]] of expected.entries()) {
    const node = stage(login, index);
    assert.equal(node.querySelector('.journey-v2-stage-reach').textContent, reach);
    assert.match(node.textContent, new RegExp(`${episodes} of 14 journeys`));
    assert.match(node.textContent, new RegExp(`${interactions} recorded interactions`));
  }
  assert.equal(expected.reduce((sum, row) => sum + row[2], 0), 52);
  const unclassified = login.querySelector('[data-metric="population.unclassifiedInteractions"]');
  assert.match(unclassified.textContent, /1 unclassified interaction/);
  unclassified.click();
  assert.deepEqual(recordIds(evidence(login)), ['JDEMO2-login-failure-unknown-last-event-4']);
});

test('native stage controls, investigation, and evidence focus work independently for each generated journey', async t => {
  const { generate, maps, d } = await app(t);
  generate();
  const [login, card] = maps();
  stage(login, 2).focus();
  stage(login, 2).click();
  assert.equal(d.activeElement, evidence(login).querySelector('h5'));
  assert.equal(stage(login, 2).type, 'button');
  assert.equal(stage(login, 2).getAttribute('aria-pressed'), 'true');
  assert.equal(stage(card, 0).getAttribute('aria-pressed'), 'true');
  const details = currentStage(login);
  assert.ok(d.getElementById(stage(login, 2).getAttribute('aria-controls')).contains(details));
  assert.match(evidence(login).querySelector('h5').textContent, /Retry \/ Troubleshoot/);
  assert.match(details.textContent, /7 recorded interactions.*7 of 14 selected journeys/);
  for (const name of ['Sentiment', 'Effort', 'Priority', 'Missing classification']) assert.ok(details.textContent.includes(name));
  const target = details.querySelector('[data-metric="effort.high.count"]');
  details.querySelector('.journey-v2-stage-measures summary').click();
  target.click();
  assert.equal(d.activeElement, evidence(login).querySelector('h5'));
  assert.equal(target.getAttribute('aria-expanded'), 'true');
  const openIds = recordIds(evidence(login));
  assert.equal(openIds.length, 4);
  evidence(login).querySelector('.journey-v2-evidence-back').click();
  assert.equal(d.activeElement, target);
  assert.equal(target.getAttribute('aria-expanded'), 'false');
  assert.equal(evidence(login).querySelector('.journey-v2-investigation'), details);
  evidence(login).querySelector('.journey-v2-evidence-close').click();
  assert.equal(d.activeElement, stage(login, 2));
  stage(card, 3).click();
  assert.equal(stage(card, 3).getAttribute('aria-pressed'), 'true');
  assert.equal(stage(login, 2).getAttribute('aria-pressed'), 'true');
  assert.equal(evidence(login).hidden, true);
  assert.equal(evidence(card).hidden, false);
  evidence(card).querySelector('.journey-v2-evidence-close').click();
  stage(login, 2).click();
  assert.equal(currentStage(login), details);
  target.click();
  assert.deepEqual(recordIds(evidence(login)), openIds);
  assert.equal(new Set(Array.from(d.querySelectorAll('[id]'), n => n.id)).size, d.querySelectorAll('[id]').length);
});

test('V2 counted, denominator and excluded evidence matches the approved scoped contract', async t => {
  const { generate, maps, w, d } = await app(t);
  generate();
  const [login] = maps();
  const projected = currentProjection(w);
  const highEffort = w.FEEDBACK_JOURNEY_METRICS_V2.measure(projected).journeys[0].highEffortShare;
  measure(login, 'effort.high.share').click();
  const panel = evidence(login);
  assert.deepEqual(recordIds(panel), [...highEffort.membership.numerator.evidenceRecordIds]);
  assert.match(measure(login, 'effort.high.share').getAttribute('aria-label'), /15\.7%.*8 of 51 classified interactions/);
  populationButton(panel, 'All eligible interactions').click();
  assert.deepEqual(allRecords(panel), [...highEffort.membership.denominator.evidenceRecordIds]);
  populationButton(panel, 'Excluded or unknown').click();
  assert.deepEqual(recordIds(panel), Array.from(highEffort.excluded.calculation).flatMap(item => item.evidenceRecordIds));
  assert.ok(Array.from(panel.querySelectorAll('.journey-v2-record')).every(row => row.dataset.namespace === 'journey.v2'));
  assert.equal(d.getElementById('evidencePanel').hidden, true);
  d.querySelector('#painPointSelection [data-experience="Login Failure"] .evidence-action').click();
  assert.ok(Array.from(d.querySelectorAll('#evidenceList h3')).every(row => /^DEMO-/.test(row.textContent)));
  assert.ok(recordIds(panel).every(id => id.startsWith('JDEMO2-')));
});

test('applied dates replace maps, stages, evidence, and eligibility while draft controls preserve them', async t => {
  const { generate, maps, change, apply, d, w } = await app(t);
  generate();
  const [login] = maps();
  stage(login, 4).click();
  measure(login, 'population.interactions').click();
  change('periodPreset', '30');
  assert.equal(maps()[0], login);
  assert.equal(evidence(login).hidden, false);
  apply();
  assert.equal(maps().length, 0);
  assert.equal(login.isConnected, false);
  assert.equal(d.querySelector('#painPointJourneyOutput').hidden, true);
  generate();
  const next = maps().find(row => row.dataset.journeyId === login.dataset.journeyId);
  assert.ok(next);
  assert.match(next.querySelector('.journey-v2-context').textContent, /Sep 1.*30, 2026/);
  assert.equal(stage(next, 0).getAttribute('aria-pressed'), 'true');
  assert.equal(evidence(next).hidden, true);
  measure(next, 'population.interactions').click();
  const projection = w.FEEDBACK_JOURNEY_MODEL_V2.project(w.FEEDBACK_JOURNEY_PROVENANCE_V2,
    { period: { startDate: '2026-09-01', endDate: '2026-09-30' } });
  const eligible = new Set(projection.evidenceRecords.map(row => row.recordId));
  assert.ok(allRecords(evidence(next)).every(id => eligible.has(id)));
});

test('sparse V2 qualification explains both thresholds and keeps available records inspectable', async t => {
  const { d, generate, maps, period } = await app(t);
  period('2026-08-06', '2026-08-07');
  const warning = d.querySelector('.journey-v2-orphan-coverage');
  assert.match(warning.textContent, /Service Wait Time · limited V2 evidence/);
  assert.match(warning.textContent, /1 eligible journey of 3 required/);
  assert.match(warning.textContent, /1 observed reference stage of 2 required/);
  warning.open = true;
  const limited = warning.querySelector('.journey-v2-limited');
  limited.querySelector('button').click();
  assert.equal(recordIds(limited).length, 2);
  assert.equal(d.querySelector('.pain-point-generate').disabled, true);
  assert.equal(d.querySelector('.pain-point-generate').textContent, 'Generate 0 Member Journey Maps');
  generate();
  assert.equal(maps().length, 0);
  period('2026-04-01', '2026-04-03');
  assert.equal(maps().length, 0);
  assert.equal(d.querySelector('.pain-point-generate').disabled, true);
  assert.equal(d.querySelector('.journey-v2-evidence'), null);
});

test('qualified maps expose missing metrics and stages without inserting zero classifications', async t => {
  const { generate, maps } = await app(t, { alter(fixture) {
    for (const row of fixture.episodes.filter(row => row.journeyId === 'journey-login-failure')) {
      row.outcomeAssertions = row.outcomeAssertions.filter(assertion => assertion.dimension !== 'issueResolution');
    }
    for (const row of fixture.interactions.filter(row => row.stageId === 'login-failure-s1')) delete row.stageId;
    for (const row of fixture.interactions.filter(row => row.episodeId.startsWith('JCASE2-login-failure-'))) delete row.effort;
  } });
  generate();
  const [login] = maps();
  for (const key of ['outcome.issueResolution.resolved.share', 'effort.high.share']) {
    assert.equal(measure(login, key).querySelector('strong').textContent, 'Unavailable');
    assert.doesNotMatch(measure(login, key).textContent, /0%/);
  }
  assert.match(stage(login, 0).textContent, /0 recorded interactions/);
  stage(login, 0).click();
  assert.match(currentStage(login).textContent, /No recorded observations/);
  assert.equal(login.querySelector('.journey-v2-coverage-grid'), null);
});

test('evidence text renders without interpreting fixture content as markup', async t => {
  const malicious = '<img src=x onerror="window.compromised=true">';
  const { generate, maps } = await app(t, { alter(fixture) {
    fixture.evidenceRecords.find(row => row.recordId === 'JDEMO2-login-failure-unknown-last-event-4').text += malicious;
  } });
  generate();
  const [login] = maps();
  login.querySelector('[data-metric="population.unclassifiedInteractions"]').click();
  assert.match(evidence(login).textContent, /<img src=x/);
  assert.equal(evidence(login).querySelector('img'), null);
});

test('V2 retains shared workspace navigation and exports generated journeys separately from the main analysis', async t => {
  const { d, w, nav, generate, maps } = await app(t);
  const form = d.getElementById('periodForm');
  const footer = d.querySelector('footer').textContent;
  const executive = d.querySelector('[data-workspace-view="executive-summary"]').innerHTML;
  generate();
  const [login] = maps();
  nav('executive-summary');
  assert.equal(d.querySelector('[data-workspace-view="executive-summary"]').hidden, false);
  assert.equal(d.querySelector('[data-workspace-view="executive-summary"]').innerHTML.includes('journey-v2-map'), false);
  assert.ok(executive.includes('Executive Summary'));
  nav('journey-mapping');
  assert.equal(maps()[0], login);
  assert.equal(d.getElementById('periodForm'), form);
  assert.equal(d.querySelector('footer').textContent, footer);
  assert.match(d.getElementById('journeyEligibilityNote').textContent, /Generated journeys are included in the Executive Report/);
  for (const [state, expected] of [[{ d, w }, 0], [await app(t, { url: base + '?journeyVersion=1' + fragment }), 2]]) {
    if (expected) state.generate();
    let captured;
    state.w.ExecutiveReportPdf.renderExecutiveReportPdf = model => {
      captured = model;
      return { bytes: new Uint8Array([37, 80, 68, 70]), filename: 'report.pdf' };
    };
    state.w.URL.createObjectURL = () => 'blob:report';
    state.w.URL.revokeObjectURL = () => {};
    state.w.HTMLAnchorElement.prototype.click = () => {};
    state.d.getElementById('downloadReportButton').click();
    assert.ok(captured.executiveSummary.total > 0);
    assert.equal(captured.journeys.length, expected);
    assert.equal(captured.journeysV2.length, expected ? 0 : 2);
  }
});

test('custom selection renders all five definitions with the same stage and evidence controls', async t => {
  const { d, generate, maps } = await app(t);
  d.querySelectorAll('.journey-modes button')[2].click();
  const names = ['Login Failure', 'Password Reset Failure', 'Card Decline', 'Transfer Recipient Setup Failure', 'Service Wait Time'];
  for (const name of names) {
    const candidate = Array.from(d.querySelectorAll('.pain-point-candidate')).find(row => row.dataset.experience === name);
    assert.ok(candidate, name);
    candidate.querySelector('input').click();
  }
  generate();
  assert.deepEqual(maps().map(row => row.querySelector('h4').textContent).sort(), [...names].sort());
  for (const map of maps()) {
    assert.equal(map.querySelectorAll('.journey-v2-stage').length, 5);
    assert.equal(map.querySelectorAll('.journey-v2-measure').length, 4);
    assert.equal(stage(map, 0).getAttribute('aria-pressed'), 'true');
  }
  const emerging = maps().find(row => row.dataset.journeyId === 'journey-transfer-recipient-setup-failure');
  assert.equal(emerging.querySelector('.journey-v2-classification').textContent, 'Emerging');
});

const stageColumns = map => Array.from(map.querySelectorAll('.journey-v2-stage-column'));
const sentimentCell = column => column.querySelector('.journey-v2-sentiment-cell');
const connections = map => Array.from(map.querySelectorAll('.journey-v2-trace [data-kind="connection"]'));
function chooseJourney(appState, name) {
  appState.d.querySelectorAll('.journey-modes button')[2].click();
  const choice = Array.from(appState.d.querySelectorAll('.pain-point-candidate')).find(row => row.dataset.experience === name);
  assert.ok(choice, name);
  choice.querySelector('input').click();
  appState.generate();
  return appState.maps()[0];
}

test('short executive labels retain counts, denominators, and a concise UTC reporting period', async t => {
  const state = await app(t);
  state.generate();
  const [login, card] = state.maps();
  for (const map of [login, card]) {
    assert.deepEqual(Array.from(map.querySelectorAll('.journey-v2-measure-label'), row => row.textContent),
      ['Member Journeys', 'Interactions', 'High Effort', 'Issue Resolution']);
    assert.match(map.querySelector('.journey-v2-context').textContent, /Jul 3 – Sep 30, 2026/);
    assert.match(map.querySelector('header').textContent, /Synthetic journey evidence/);
  }
  assert.match(measure(card, 'effort.high.share').textContent, /8\.2%.*4 of 49/);
  assert.match(measure(card, 'outcome.issueResolution.resolved.share').textContent, /41\.7%.*5 of 12/);
});

test('integrated columns render the exact Login Failure and Card Decline indices on one linear scale', async t => {
  const state = await app(t);
  state.generate();
  const expected = [
    [[0, -1, -2 / 7, 0, 5 / 11], [9, 15, 7, 9, 11]],
    [[0, -1, .1, 0, .1], [5, 16, 10, 8, 10]],
  ];
  state.maps().forEach((map, mapIndex) => {
    const [values, counts] = expected[mapIndex];
    const grid = map.querySelector('.journey-v2-journey-grid');
    assert.match(grid.textContent, /Member Emotional Journey.*Stage Sentiment/);
    assert.equal(grid.querySelector('.journey-v2-trace [data-kind="baseline"]').getAttribute('y1'), '50');
    assert.deepEqual(Array.from(grid.querySelectorAll('.journey-v2-axis span'), item => [item.textContent, item.style.top]),
      [['+1', '8%'], ['0', '50%'], ['−1', '92%']]);
    const columns = stageColumns(map);
    assert.equal(columns.length, 5);
    columns.forEach((column, index) => {
      const cell = sentimentCell(column);
      assert.equal(cell.dataset.plotStatus, 'plotted');
      assert.equal(column.dataset.stageId, column.querySelector('.journey-v2-stage').dataset.stageId);
      assert.equal(column.style.getPropertyValue('--stage-column'), String(index + 1));
      assert.ok(Math.abs(parseFloat(cell.querySelector('.journey-v2-point').style.top) - (50 - values[index] * 42)) < 1e-9);
      assert.match(cell.textContent, new RegExp(`n = ${counts[index]}\\b`));
      assert.ok(column.querySelector('.journey-v2-effort-cell'));
    });
    assert.deepEqual(connections(map).map(segment => +segment.getAttribute('x2')), [300, 500, 700, 900]);
    assert.ok(connections(map).every((segment, index) => segment.dataset.fromStage === columns[index].dataset.stageId
      && Math.abs(+segment.getAttribute('y2') - (50 - values[index + 1] * 42)) < 1e-9));
    assert.equal(map.querySelectorAll('.journey-v2-effort-legend').length, 1);
  });
  const [login] = state.maps();
  assert.equal(sentimentCell(stageColumns(login)[0]).querySelector('.journey-v2-sentiment-caption strong').textContent, '0');
  const assisted = sentimentCell(stageColumns(login)[3]);
  assert.match(assisted.textContent, /n = 9 · 1 missing/);
  assert.match(assisted.getAttribute('aria-label'), /0, n = 9 · 1 missing/);
  assert.doesNotMatch(assisted.getAttribute('aria-label'), /\+10−1/);
});

test('limited Password Reset zero and unavailable sentiment leave actual gaps with evidence access', async t => {
  const state = await app(t, { alter(fixture) {
    for (const row of fixture.interactions.filter(row => row.stageId === 'login-failure-s3')) delete row.sentiment;
  } });
  state.generate();
  const [login] = state.maps();
  const unavailable = sentimentCell(stageColumns(login)[2]);
  assert.equal(unavailable.dataset.plotStatus, 'unavailable');
  assert.equal(unavailable.querySelector('.journey-v2-point'), null);
  assert.match(unavailable.textContent, /Unavailable.*n = 0 · 7 missing/);
  assert.ok(connections(login).every(line => ![line.dataset.fromStage, line.dataset.toStage].includes('login-failure-s3')));
  unavailable.click();
  populationButton(evidence(login), 'Excluded or unknown').click();
  assert.equal(allRecords(evidence(login)).length, 7);
  const reset = chooseJourney(state, 'Password Reset Failure');
  const limited = sentimentCell(stageColumns(reset)[1]);
  assert.equal(limited.dataset.plotStatus, 'limited');
  assert.equal(limited.querySelector('.journey-v2-point'), null);
  assert.match(limited.textContent, /Limited evidence.*Unplotted index 0.*valid observations required/);
  assert.ok(connections(reset).every(line => ![line.dataset.fromStage, line.dataset.toStage].includes(stageColumns(reset)[1].dataset.stageId)));
  limited.click();
  populationButton(evidence(reset), 'All eligible interactions').click();
  assert.ok(allRecords(evidence(reset)).length > 0);
});

test('effort bars use exact valid shares and show missing counts separately', async t => {
  const state = await app(t);
  state.generate();
  const [login] = state.maps();
  const expected = [[9, 0, 0], [4, 11, 0], [2, 1, 4], [1, 7, 1], [4, 4, 3]];
  for (const [i, column] of stageColumns(login).entries()) {
    const cell = column.querySelector('.journey-v2-effort-cell');
    const [low, medium, high] = expected[i];
    const valid = low + medium + high;
    assert.deepEqual(Array.from(cell.querySelectorAll('.journey-v2-effort-counts span'), item => item.textContent),
      [`${low} low`, `${medium} medium`, `${high} high`]);
    assert.match(cell.textContent, new RegExp(`${high} of ${valid} classified interactions`));
    assert.deepEqual(Array.from(cell.querySelectorAll('.journey-v2-effort-segment'), item => Number(item.style.flexGrow)),
      [low / valid, medium / valid, high / valid]);
    assert.equal(Boolean(cell.querySelector('.journey-v2-effort-missing')), i === 3);
  }
  assert.match(stageColumns(login)[2].querySelector('.journey-v2-effort-cell').textContent, /57\.1% high/);
  assert.match(login.querySelector('.journey-v2-coverage-note').textContent, /52 stage-classified interactions and 1 unclassified interaction/);
  stageColumns(login)[2].querySelector('.journey-v2-effort-cell').click();
  assert.equal(recordIds(evidence(login)).length, 4);
  populationButton(evidence(login), 'All eligible interactions').click();
  assert.equal(recordIds(evidence(login)).length, 7);
});

test('sentiment evidence exposes exact signed components, denominator, and missing classifications', async t => {
  const state = await app(t);
  state.generate();
  const [login] = state.maps();
  const index = state.w.FEEDBACK_JOURNEY_METRICS_V2.measure(currentProjection(state.w)).journeys[0].stages[3].sentimentIndex;
  sentimentCell(stageColumns(login)[3]).click();
  const panel = evidence(login);
  assert.deepEqual(recordIds(panel), [...index.membership.numerator.evidenceRecordIds]);
  for (const label of ['Positive', 'Neutral', 'Negative']) {
    populationButton(panel, label).click();
    assert.deepEqual(allRecords(panel), [...index.membership.components[label.toLowerCase()].evidenceRecordIds]);
  }
  populationButton(panel, 'All eligible interactions').click();
  assert.deepEqual(allRecords(panel), [...index.membership.denominator.evidenceRecordIds]);
  populationButton(panel, 'Excluded or unknown').click();
  assert.deepEqual(recordIds(panel), [...index.excluded.calculation].flatMap(row => [...row.evidenceRecordIds]));
});

test('only explicit stage-scoped emotions open exact authored passages for the reporting period', async t => {
  const state = await app(t);
  state.generate();
  const [login, card] = state.maps();
  for (const [map, label, passage, id] of [
    [login, 'Frustration', 'I was frustrated', 'JDEMO2-login-failure-frustrated-access-3'],
    [card, 'Relief', 'I was relieved', 'JDEMO2-card-decline-relieved-at-checkout-3'],
  ]) {
    const buttons = map.querySelectorAll('.journey-v2-emotion');
    assert.equal(buttons.length, 1);
    assert.equal(buttons[0].textContent, label);
    assert.equal(buttons[0].closest('.journey-v2-stage-column'), stageColumns(map)[2]);
    buttons[0].click();
    assert.deepEqual(recordIds(evidence(map)), [id]);
    assert.equal(evidence(map).querySelector('mark.journey-v2-passage').textContent, passage);
  }
  state.period('2026-07-03', '2026-08-31');
  const earlier = chooseJourney(state, 'Login Failure');
  assert.equal(earlier.querySelector('.journey-v2-emotion'), null);
  assert.match(earlier.textContent, /No explicit emotional expressions recorded/);
  state.change('periodPreset', 'all');
  state.apply();
  const all = chooseJourney(state, 'Login Failure');
  assert.match(all.querySelector('.journey-v2-context').textContent, /All Data/);
  assert.deepEqual(Array.from(all.querySelectorAll('.journey-v2-emotion'), item => item.textContent), ['Frustration', 'Relief']);
});

test('stage drawers and detailed maps open independently and reset on reporting-period changes', async t => {
  const state = await app(t);
  state.generate();
  const [login, card] = state.maps();
  assert.ok([login, card].every(map => !detailed(map).open && evidence(map).hidden));
  stage(login, 2).click();
  assert.equal(stage(login, 2).getAttribute('aria-expanded'), 'true');
  assert.equal(detailed(login).open, false);
  evidence(login).querySelector('.journey-v2-evidence-close').click();
  assert.equal(stage(login, 2).getAttribute('aria-expanded'), 'false');
  openDetailed(state, login);
  stage(card, 1).click();
  assert.match(evidence(card).querySelector('h5').textContent, /Authorization Declined/);
  assert.equal(detailed(login).open, true);
  assert.equal(detailed(card).open, false);
  state.change('periodPreset', '30');
  state.apply();
  await Promise.resolve();
  assert.equal(evidence(card).open, false);
  state.generate();
  assert.ok(state.maps().every(map => !detailed(map).open && evidence(map).hidden));
});

const frictionPanel = (map, key) => map.querySelector(`.journey-v2-friction-panel[data-ranking="${key}"]`);
const outcome = (map, key) => map.querySelector(`.journey-v2-outcome-panel[data-outcome="${key}"]`);
const outcomeRows = panel => Object.fromEntries(Array.from(panel.querySelectorAll('.journey-v2-outcome-item'), item =>
  [item.dataset.metric.split('.').at(item.dataset.metric.endsWith('.count') ? -2 : -1), Number(item.querySelector('strong').textContent)]));

test('outlined faces, numeric bounds, and tinted zones share the linear scale without replacing markers', async t => {
  const state = await app(t);
  state.generate();
  for (const map of state.maps()) {
    const verify = ticks => assert.deepEqual(Array.from(ticks, tick => [
      tick.textContent, tick.style.top, tick.querySelector('svg').dataset.expression,
      tick.querySelector('svg').getAttribute('aria-hidden'),
    ]), [['+1', '8%', 'happy', 'true'], ['0', '50%', 'neutral', 'true'], ['−1', '92%', 'sad', 'true']]);
    verify(map.querySelectorAll('.journey-v2-axis-tick'));
    verify(stageColumns(map)[0].querySelectorAll('.journey-v2-mini-tick'));
    assert.deepEqual(Array.from(map.querySelectorAll('.journey-v2-trace rect'), rect =>
      [rect.dataset.zone, rect.getAttribute('y'), rect.getAttribute('height')]), [['positive', '8', '42'], ['negative', '50', '42']]);
    assert.equal(map.querySelectorAll('.journey-v2-point').length, 5);
    assert.equal(stageColumns(map)[1].querySelector('.journey-v2-point').style.top, '92%');
  }
});

test('the score methodology is a native collapsed disclosure with complete definitions', async t => {
  const state = await app(t);
  state.generate();
  const [map] = state.maps();
  const method = map.querySelector('.journey-v2-method');
  const summary = method.querySelector('summary');
  assert.equal(summary.textContent, 'About this measure');
  assert.equal(method.open, false);
  assert.match(method.previousElementSibling.textContent, /Summarizes recorded observations.*Individual experiences may differ/);
  summary.click();
  assert.equal(method.open, true);
  for (const detail of [/positive − negative/, /form the denominator/, /Missing classifications/, /3 valid observations across 2 distinct journeys/,
    /summarizes a stage/, /faces mark sentiment polarity/, /skip, repeat, or revisit/, /eligible member evidence/]) {
    assert.match(method.textContent, detail);
  }
});

test('leading friction uses the count-ranked stage, shows exact stage shares, and opens the correct investigation', async t => {
  const state = await app(t);
  state.generate();
  const [login, card] = state.maps();
  const checks = [
    [login, 'Retry / Troubleshoot', /57\.1% high effort · 4 of 7/, /4 of 8 high-effort/, 'Authentication Fails', /15 of 15/, /14 distinct journeys/],
    [card, 'Resolution / Continued Decline', /20% high effort · 2 of 10/, /2 of 4 high-effort/, 'Authorization Declined', /16 of 16/, /15 distinct journeys/],
  ];
  for (const [map, effortStage, share, concentration, sentimentStage, negative, distinct] of checks) {
    const high = frictionPanel(map, 'highEffortCount');
    const neg = frictionPanel(map, 'negativeSentimentCount');
    assert.equal(high.querySelector('.journey-v2-friction-leader > strong').textContent, effortStage);
    assert.match(high.textContent, share);
    assert.match(high.textContent, concentration);
    assert.equal(neg.querySelector('.journey-v2-friction-leader > strong').textContent, sentimentStage);
    assert.match(neg.textContent, negative);
    assert.match(neg.textContent, distinct);
    high.querySelector('[data-metric="effort.high.share"]').click();
    const projected = state.w.FEEDBACK_JOURNEY_METRICS_V2.measure(currentProjection(state.w));
    const metric = projected.journeys.find(journey => journey.journeyId === map.dataset.journeyId).stages
      .find(stage => stage.referenceStage.name === effortStage).highEffortShare;
    assert.deepEqual(allRecords(evidence(map)), [...metric.membership.numerator.evidenceRecordIds]);
    high.querySelector('button[aria-label^="Inspect stage"]').click();
    assert.match(evidence(map).querySelector('h5').textContent, new RegExp(effortStage));
    assert.equal(state.d.activeElement, evidence(map).querySelector('h5'));
    assert.equal(detailed(map).open, false);
    assert.equal(evidence(map).open, true);
  }
});

test('friction discloses tied count leaders, observed zero and unavailable separately', async t => {
  const state = await app(t, { alter(fixture) {
    for (const row of fixture.interactions.filter(row => row.episodeId.startsWith('JCASE2-login-failure-'))) {
      if (row.effort) row.effort = 'low';
      delete row.sentiment;
    }
    const card = fixture.interactions.filter(row => row.episodeId.startsWith('JCASE2-card-decline-'));
    for (const row of card) if (row.effort) row.effort = 'low';
    card.find(row => row.stageId === 'card-decline-s2' && row.effort && row.occurredAt >= '2026-07-03').effort = 'high';
    card.find(row => row.stageId === 'card-decline-s3' && row.effort && row.occurredAt >= '2026-07-03').effort = 'high';
  } });
  state.generate();
  const [login, card] = state.maps();
  assert.match(frictionPanel(login, 'highEffortCount').textContent, /No high effort observations/);
  assert.match(frictionPanel(login, 'negativeSentimentCount').textContent, /Unavailable/);
  const high = frictionPanel(card, 'highEffortCount');
  assert.match(high.textContent, /Tie for highest recorded count/);
  assert.deepEqual(Array.from(high.querySelectorAll('.journey-v2-friction-leader'), item => item.dataset.stageId), ['card-decline-s2', 'card-decline-s3']);
  assert.match(high.textContent, /6\.3% high effort.*10% high effort/);
});

test('outcomes distinguish known-only rates from full episode distributions and sparse context', async t => {
  const state = await app(t);
  state.generate();
  const [login, card] = state.maps();
  const counts = (base, unknown = 0, unrecorded = 0) =>
    ({ ...base, unknown, unrecorded, unavailableAtCutoff: 0, conflicting: 0 });
  for (const [map, population, objective, expectedIssue, objectiveShare, issueShare, open, abandoned, workarounds] of [
    [login, 14, counts({ achieved: 7, partiallyAchieved: 1, notAchieved: 3 }, 0, 3), counts({ resolved: 6, unresolved: 7 }, 1),
      /63\.6%7 of 11 known/, /46\.2%6 of 13 known/, 3, 1, [2, 12]],
    [card, 15, counts({ achieved: 9, partiallyAchieved: 1, notAchieved: 3 }, 1, 1), counts({ resolved: 5, unresolved: 7 }, 2, 1),
      /69\.2%9 of 13 known/, /41\.7%5 of 12 known/, 4, 0, [5, 10]],
  ]) {
    for (const [panel, buckets, share] of [[outcome(map, 'achieved'), objective, objectiveShare], [outcome(map, 'resolved'), expectedIssue, issueShare]]) {
      assert.deepEqual(outcomeRows(panel), buckets);
      assert.match(panel.querySelector('.journey-v2-outcome-share').textContent, share);
      assert.match(panel.textContent, new RegExp(`Distribution across all ${population} selected journeys`));
      assert.equal(Array.from(panel.querySelectorAll('.journey-v2-outcome-bar span')).reduce((sum, row) => sum + Number(row.style.flexGrow), 0), population);
    }
    const context = map.querySelector('.journey-v2-outcome-context');
    assert.equal(context.closest('details').open, false);
    const groups = [...context.querySelectorAll('section')];
    const [closure, exit, workaround] = groups.map(outcomeRows);
    assert.equal(closure.closed, 10);
    assert.equal(closure.unrecorded, 1);
    assert.equal(closure.open, open);
    assert.match(groups[0].textContent, new RegExp(`Observed open through reporting cutoff${map === login ? 1 : 0}`));
    assert.equal(exit.abandoned, abandoned);
    assert.deepEqual(Object.keys(exit), ['completed', 'abandoned', 'endedUnresolved', 'referredOut', 'other', 'unknown', 'unrecorded', 'unavailableAtCutoff', 'conflicting']);
    assert.equal(workaround.used, workarounds[0]);
    assert.equal(workaround.unrecorded, workarounds[1]);
    assert.doesNotMatch(context.textContent, /%/);
  }
});

test('intersection evidence exposes exact episodes, both assertions and the original comment independently', async t => {
  const state = await app(t);
  state.generate();
  const projected = state.w.FEEDBACK_JOURNEY_METRICS_V2.measure(currentProjection(state.w));
  const [login, card] = state.maps();
  for (const [map, expected] of [[login, 2], [card, 3]]) {
    const highlight = map.querySelector('.journey-v2-outcome-highlight');
    assert.match(highlight.textContent, new RegExp(`${expected} journeys.*Objective achieved while the issue remained unresolved`));
    assert.equal(map.querySelector('.journey-v2-outcome-detail').open, false);
    assert.equal(map.querySelectorAll('.journey-v2-outcome-intersections button').length, 6);
    highlight.click();
    const display = evidence(map);
    const membership = projected.journeys.find(journey => journey.journeyId === map.dataset.journeyId)
      .outcomeIntersections.objectiveAchievedIssueUnresolved.membership.numerator;
    assert.deepEqual(allRecords(display), [...membership.evidenceRecordIds]);
    const assertions = display.querySelector('.journey-v2-assertions');
    assertions.open = true;
    assertions.dispatchEvent(new state.w.Event('toggle'));
    assert.deepEqual(Array.from(assertions.querySelectorAll('[data-assertion-id]'), row => row.dataset.assertionId), [...membership.assertionIds]);
    assert.match(assertions.textContent, /Objective achievement · Achieved/);
    assert.match(assertions.textContent, /Issue resolution · Unresolved/);
  }
  assert.equal(evidence(login).hidden, true);
  assert.equal(evidence(card).open, true);
  login.querySelector('.journey-v2-outcome-highlight').click();
  const balance = evidence(login).querySelector('[data-record-id="JDEMO2-login-failure-fall-back-balance-3"]');
  assert.equal(balance.querySelector('p').textContent, 'The agent read the balance and ended the call. The website still rejected me.');
});

test('historical outcome evidence and assertion detail omit later observations', async t => {
  const state = await app(t);
  state.period('2026-04-01', '2026-06-30');
  const login = chooseJourney(state, 'Login Failure');
  const projection = state.w.FEEDBACK_JOURNEY_MODEL_V2.project(state.w.FEEDBACK_JOURNEY_PROVENANCE_V2,
    { period: { startDate: '2026-04-01', endDate: '2026-06-30' } });
  const allowedRecords = new Set(projection.evidenceRecords.map(row => row.recordId));
  const allowedAssertions = new Set(projection.journeys.flatMap(journey => journey.episodes.flatMap(episode =>
    episode.outcomeAssertions.map(row => row.assertionId))));
  for (const column of ['achieved', 'resolved']) {
    outcome(login, column).querySelector('.journey-v2-outcome-share').click();
    const panel = evidence(login);
    populationButton(panel, 'All eligible journeys').click();
    const scopedRecords = allRecords(panel);
    assert.ok(scopedRecords.length && scopedRecords.every(id => allowedRecords.has(id)));
    const details = panel.querySelector('.journey-v2-assertions');
    details.open = true;
    details.dispatchEvent(new state.w.Event('toggle'));
    assert.ok(Array.from(details.querySelectorAll('[data-assertion-id]')).every(row => allowedAssertions.has(row.dataset.assertionId)));
    assert.doesNotMatch(panel.textContent, /fall-back-balance|frustrated-access/);
  }
});

const detailed = map => map.querySelector('.journey-v2-detailed');
const currentStage = map => map.querySelector('.journey-v2-investigation:not([hidden])');
const matrixCells = (map, key) => Array.from(detailed(map).querySelectorAll(`[data-dimension="${key}"] td`));
const openDetailed = (state, map) => {
  detailed(map).querySelector('summary').click();
  detailed(map).dispatchEvent(new state.w.Event('toggle'));
};

test('executive refinements place methodology below the chart and fold only zero-count distribution buckets', async t => {
  const state = await app(t);
  state.generate();
  const [login, card] = state.maps();
  for (const map of [login, card]) {
    const method = map.querySelector('.journey-v2-method');
    for (const preceding of map.querySelectorAll('.journey-v2-trace, .journey-v2-expressions')) {
      assert.ok(preceding.compareDocumentPosition(method) & state.w.Node.DOCUMENT_POSITION_FOLLOWING);
    }
    assert.equal(method.open, false);
    for (const panel of map.querySelectorAll('.journey-v2-outcome-panel')) {
      const collapsed = panel.querySelector('.journey-v2-outcome-zeros');
      assert.equal(collapsed.open, false);
      for (const metric of panel.querySelectorAll('.journey-v2-outcome-item')) {
        assert.equal(collapsed.contains(metric), metric.querySelector('strong').textContent === '0');
      }
      collapsed.querySelector('summary').click();
      assert.equal(collapsed.open, true);
    }
  }
  assert.equal(frictionPanel(login, 'highEffortCount').querySelector('.journey-v2-friction-share strong').textContent, '57.1%');
  assert.equal(frictionPanel(login, 'negativeSentimentCount').querySelector('.journey-v2-friction-share strong').textContent, '100%');
  assert.match(card.querySelector('.journey-v2-outcome-context').textContent, /Recorded abandonment0/);
});

test('the contained native matrix is independently expandable and reconciles Login Failure and Card Decline in reference order', async t => {
  const state = await app(t);
  state.generate();
  const [login, card] = state.maps();
  assert.ok([login, card].every(map => !detailed(map).open && !detailed(map).querySelector('table')));
  openDetailed(state, login);
  assert.equal(detailed(card).open, false);
  openDetailed(state, card);
  for (const [map, prefix, counts, episodes, selected, indices, high] of [
    [login, 'login-failure', [9, 15, 7, 10, 11], [9, 14, 7, 7, 11], 14, ['0', '−1.00', '−0.29', '0', '+0.45'], [0, 0, 4, 1, 3]],
    [card, 'card-decline', [5, 16, 10, 10, 11], [5, 15, 10, 8, 11], 15, ['0', '−1.00', '+0.10', '0', '+0.10'], [0, 1, 1, 0, 2]],
  ]) {
    const detail = detailed(map);
    const region = detail.querySelector('[role="region"]');
    assert.equal(region.tabIndex, 0);
    assert.match(region.getAttribute('aria-label'), /detailed journey matrix/);
    assert.deepEqual(Array.from(detail.querySelectorAll('thead [data-stage-id]'), row => row.dataset.stageId),
      [1, 2, 3, 4, 5].map(order => `${prefix}-s${order}`));
    assert.deepEqual(matrixCells(map, 'observations').map(cell => Number(cell.textContent)), counts);
    assert.deepEqual(matrixCells(map, 'reach').map(cell => cell.textContent.split(' journeys')[0]), episodes.map(count => `${count} of ${selected}`));
    assert.deepEqual(matrixCells(map, 'sentimentIndex').map(cell => cell.textContent.split(' ·')[0]), indices);
    assert.deepEqual(matrixCells(map, 'highEffort').map(cell => Number(cell.textContent.match(/· (\d+) of/)[1])), high);
    assert.equal(detail.querySelectorAll('th[scope="rowgroup"]').length, 5);
    assert.equal(matrixCells(map, 'completion').length, 0);
    assert.match(detail.textContent, /Stage completion rates are unavailable/);
    assert.match(map.querySelector('.journey-v2-coverage-note').textContent, /1 unclassified interaction/);
  }
  assert.equal(matrixCells(login, 'missing')[3].textContent, 'Sentiment · 1Effort · 1Priority · 1');
  matrixCells(login, 'evidence')[3].querySelector('button').click();
  const projected = currentProjection(state.w).journeys.find(row => row.definition.name === 'Login Failure');
  const expected = projected.episodes.flatMap(row => row.interactions).filter(row => row.stageId === 'login-failure-s4')
    .flatMap(row => row.evidenceRefs).map(ref => ref.recordId);
  assert.deepEqual(allRecords(evidence(login)), [...expected]);
  detailed(login).querySelector('summary').click();
  detailed(login).dispatchEvent(new state.w.Event('toggle'));
  assert.equal(evidence(login).hidden, true);
  assert.equal(detailed(card).open, true);
});

test('matrix qualitative rows separate linked episode context from observed actions and expose exact stage expression passages', async t => {
  const state = await app(t);
  state.generate();
  const [login, card] = state.maps();
  openDetailed(state, login);
  openDetailed(state, card);
  assert.equal(matrixCells(login, 'action').length, 5);
  assert.ok(matrixCells(login, 'reference').every(cell => cell.textContent && !cell.querySelector('button')));
  const objectives = detailed(login).querySelector('[data-qualitative-context="objectives"]');
  assert.ok(matrixCells(login, 'emotion').some(cell => cell.textContent === 'Not recorded'));
  const objective = [...objectives.querySelectorAll('button')].find(row => row.textContent === 'Get the available balance.');
  assert.doesNotMatch(detailed(login).querySelector('table').textContent, /JCASE2-/);
  objective.click();
  assert.deepEqual(recordIds(evidence(login)), ['JDEMO2-login-failure-fall-back-balance-2']);
  assert.match(evidence(login).textContent, /Journey instance ID · JCASE2-login-failure-fall-back-balance/);
  for (const [map, label, phrase, id] of [
    [login, 'Frustration', 'I was frustrated', 'JDEMO2-login-failure-frustrated-access-3'],
    [card, 'Relief', 'I was relieved', 'JDEMO2-card-decline-relieved-at-checkout-3'],
  ]) {
    const control = matrixCells(map, 'emotion')[2].querySelector('button');
    assert.equal(control.textContent, label);
    control.click();
    assert.deepEqual(recordIds(evidence(map)), [id]);
    assert.equal(evidence(map).querySelector('mark.journey-v2-passage').textContent, phrase);
  }
  const cardExpectation = matrixCells(card, 'expectation')[0].querySelector('button');
  assert.equal(cardExpectation.textContent, 'Expected the amount to be approved.');
  cardExpectation.click();
  assert.deepEqual(recordIds(evidence(card)), ['JDEMO2-card-decline-no-diagnostic-cause-1']);
  assert.ok(evidence(card).querySelector('mark.journey-v2-passage'));
  assert.ok(matrixCells(login, 'concern').some(cell => cell.textContent.includes('Worried the lockout would continue')));
});

test('matrix coverage adapts to all five definitions without deriving completion, touchpoint events, or missing sentiment', async t => {
  const state = await app(t);
  for (const [name, counts] of [
    ['Password Reset Failure', [9, 2, 14, 16, 12]],
    ['Transfer Recipient Setup Failure', [3, 9, 17, 11, 12]],
    ['Service Wait Time', [6, 13, 7, 13, 8]],
  ]) {
    chooseJourney(state, name);
    const map = state.maps().find(row => row.querySelector('h4').textContent === name);
    openDetailed(state, map);
    assert.deepEqual(matrixCells(map, 'observations').map(cell => Number(cell.textContent)), counts);
    if (name === 'Password Reset Failure') {
      assert.match(matrixCells(map, 'sentimentIndex')[1].textContent, /^0 · n = 2 · Limited evidence, not plotted$/);
    }
    if (name === 'Transfer Recipient Setup Failure') {
      const milestone = matrixCells(map, 'completion').flatMap(cell => [...cell.querySelectorAll('button')]);
      assert.equal(milestone.length, 1);
      assert.equal(milestone[0].textContent, '1 evidenced');
      milestone[0].click();
      assert.equal(recordIds(evidence(map)).length, 1);
    }
    if (name === 'Service Wait Time') {
      assert.match(matrixCells(map, 'action')[0].textContent, /Call to ask about the deposit hold/);
      assert.equal(matrixCells(map, 'reference')[0].textContent, 'Initiate a support request.');
      const first = matrixCells(map, 'touchpoint')[0].querySelector('button');
      assert.equal(first.textContent, 'Contact Center / Phone · 5');
      first.click();
      const expected = currentProjection(state.w).journeys.find(row => row.definition.name === name).episodes
        .flatMap(row => row.interactions).filter(row => row.stageId === 'service-wait-time-s1' && row.touchpoint === 'Contact Center / Phone');
      assert.equal(expected.length, 5);
      assert.deepEqual(allRecords(evidence(map)), Array.from(expected, row => row.evidenceRefs[0].recordId));
    }
  }
});

test('historical and September matrices replace state and omit post-cutoff outcomes, expressions, and source text', async t => {
  const state = await app(t);
  state.generate();
  const [before] = state.maps();
  openDetailed(state, before);
  matrixCells(before, 'emotion')[2].querySelector('button').click();
  state.period('2026-04-04', '2026-07-02');
  chooseJourney(state, 'Login Failure');
  const [login] = state.maps();
  assert.equal(detailed(login).open, false);
  assert.equal(evidence(login).hidden, true);
  openDetailed(state, login);
  assert.doesNotMatch(detailed(login).textContent, /Frustration|Get the available balance/);
  assert.match(detailed(login).querySelector('.journey-v2-matrix-coverage').textContent, /unavailable at the reporting cutoff/);
  const panel = evidence(login);
  const historicalIds = matrixCells(login, 'evidence').flatMap(cell => {
    cell.querySelector('button').click();
    return allRecords(panel);
  });
  assert.ok(historicalIds.includes('JDEMO2-login-failure-july-boundary-3'));
  assert.ok(!historicalIds.includes('JDEMO2-login-failure-july-boundary-4'));
  assert.ok(historicalIds.every(id => !id.includes('frustrated-access')));
  state.period('2026-09-01', '2026-09-30');
  chooseJourney(state, 'Login Failure');
  assert.equal(detailed(state.maps()[0]).open, false);
  assert.ok(evidence(state.maps()[0]).hidden);
});

test('detailed qualitative summaries and exact source records render as text', async t => {
  const tag = '<img src=x onerror=alert(1)>';
  const state = await app(t, { alter(fixture) {
    const episode = fixture.episodes.find(row => row.episodeId === 'JCASE2-login-failure-fall-back-balance');
    episode.objective.summary = tag;
    fixture.evidenceRecords.find(row => row.recordId === episode.objective.evidenceRefs[0].recordId).text += ` ${tag}`;
  } });
  state.generate();
  const [login] = state.maps();
  openDetailed(state, login);
  const source = [...detailed(login).querySelectorAll('[data-qualitative-context="objectives"] button')]
    .find(control => control.textContent === tag);
  assert.ok(source);
  assert.equal(source.textContent, tag);
  source.click();
  assert.match(evidence(login).querySelector('.journey-v2-record p').textContent, /<img src=x onerror=alert\(1\)>/);
  assert.equal(login.querySelector('img'), null);
});

test('member journey copy leaves the population contract intact and outcome evidence identifies the counted interactions', async t => {
  const state = await app(t);
  state.generate();
  const [login] = state.maps();
  const methodology = Array.from(state.d.querySelectorAll('summary')).find(row => row.textContent === 'What counts as a member journey?');
  assert.ok(methodology);
  assert.equal(methodology.parentElement.open, false);
  assert.match(methodology.parentElement.textContent, /One member may have multiple journeys.*do not represent verified unique-member counts/);
  assert.match(measure(login, 'population.episodes').textContent, /Member Journeys14Linked synthetic journeys/);
  assert.equal(currentProjection(state.w).journeys[0].episodes[0].episodeId, 'JCASE2-login-failure-support-return');
  openDetailed(state, login);
  const row = matrixCells(login, 'interactionOutcome')[4];
  const success = [...row.querySelectorAll('button')].find(control => /^Succeeded/.test(control.textContent));
  assert.equal(success.textContent, 'Succeeded · 6 interactions');
  success.click();
  const exactIds = currentProjection(state.w).journeys[0].episodes.flatMap(row => row.interactions)
    .filter(row => row.stageId === 'login-failure-s5' && row.interactionOutcome?.value === 'succeeded')
    .flatMap(row => row.interactionOutcome.evidenceRefs.map(ref => ref.recordId));
  assert.deepEqual(allRecords(evidence(login)), [...exactIds]);
  assert.ok(!detailed(login).querySelector('table').textContent.includes('JCASE2-'));
  assert.match(evidence(login).textContent, /Journey instance ID · JCASE2-/);
});

test('journey objectives group only exact summaries with distinct journey records and stage expectations remain local', async t => {
  const state = await app(t, { alter(fixture) {
    for (const key of ['support-return', 'brief-block']) {
      const journey = fixture.episodes.find(row => row.episodeId === `JCASE2-login-failure-${key}`);
      journey.objective.summary = 'Check a deposit.';
    }
  } });
  state.generate();
  const [login, card] = state.maps();
  openDetailed(state, login);
  openDetailed(state, card);
  assert.equal(matrixCells(login, 'objective').length, 0);
  assert.equal(matrixCells(card, 'episodeExpectation').length, 0);
  const summary = detailed(login).querySelector('[data-qualitative-context="objectives"]');
  assert.match(summary.textContent, /11 of 14 member journeys with recorded objectives/);
  assert.equal(summary.querySelector(':scope > div > ul').children.length, 2);
  assert.equal(summary.querySelector('details summary').textContent, 'Show 8 more findings');
  const grouped = [...summary.querySelectorAll('button')].find(row => row.textContent === 'Check a deposit.');
  assert.match(grouped.parentElement.textContent, /2 journeys with this finding/);
  grouped.click();
  assert.deepEqual(recordIds(evidence(login)), ['JDEMO2-login-failure-support-return-1', 'JDEMO2-login-failure-brief-block-1']);
  assert.ok(evidence(card).hidden);
  assert.match(detailed(card).querySelector('[data-qualitative-context="expectations"]').textContent,
    /1 of 15 member journeys with recorded expectations/);
  assert.match(matrixCells(card, 'expectation')[0].textContent, /Expected the amount to be approved/);
});

test('matrix previews show real actions, exact remaining counts, and each classified outcome', async t => {
  const state = await app(t);
  state.generate();
  const [login] = state.maps();
  openDetailed(state, login);
  const cell = matrixCells(login, 'action')[0];
  const preview = cell.querySelector('ul button');
  assert.equal(preview.textContent, 'Tried to look up a prior deposit.');
  const more = cell.querySelector('details');
  assert.equal(more.open, false);
  const summary = more.querySelector('summary');
  assert.equal(summary.textContent, `Show ${more.querySelectorAll('button').length} more findings`);
  summary.click();
  more.dispatchEvent(new state.w.Event('toggle'));
  assert.equal(summary.textContent, 'Show fewer findings');
  more.querySelector('button').click();
  assert.equal(evidence(login).hidden, false);
  summary.click();
  more.dispatchEvent(new state.w.Event('toggle'));
  assert.equal(evidence(login).hidden, true);

  const outcomes = matrixCells(login, 'interactionOutcome')[4];
  assert.deepEqual([...outcomes.querySelectorAll('button')].map(row => row.textContent),
    ['Succeeded · 6 interactions', 'Failed · 2 interactions']);
  assert.match(outcomes.textContent, /3 without a recorded outcome/);
  assert.equal(outcomes.querySelector('details'), null);
});

test('negative sentiment matrix gives exact stage counts and calls out tied leaders', async t => {
  const state = await app(t);
  state.generate();
  for (const [map, counts] of [[state.maps()[0], [0, 15, 3, 1, 2]], [state.maps()[1], [0, 16, 2, 0, 2]]]) {
    openDetailed(state, map);
    const cells = matrixCells(map, 'negativeLeader');
    assert.deepEqual(cells.map(cell => Number(cell.querySelector('button').textContent)), counts);
    assert.equal(cells[1].querySelector('small').textContent, 'Highest count');
    cells[2].querySelector('button').click();
    assert.equal(allRecords(evidence(map)).length, counts[2]);
  }
  const tie = await app(t, { alter(fixture) {
    const anchors = new Set(['support-return', 'brief-block', 'phone-transfer']);
    for (const row of fixture.interactions.filter(interaction => interaction.stageId === 'login-failure-s2')) {
      if (!anchors.has(row.episodeId.replace('JCASE2-login-failure-', ''))) row.sentiment = 'neutral';
    }
  } });
  tie.generate();
  const [map] = tie.maps();
  openDetailed(tie, map);
  const cells = matrixCells(map, 'negativeLeader');
  for (const index of [1, 2]) assert.equal(cells[index].querySelector('small').textContent, 'Tied for highest count');
});

test('the evidence drawer highlights exact copy, preserves both scroll positions, and restores focus', async t => {
  const state = await app(t);
  const scrolls = [];
  state.w.HTMLElement.prototype.scrollIntoView = function (options) { scrolls.push({ target: this, ...options }); };
  state.w.matchMedia = () => ({ matches: true });
  state.generate();
  const [login] = state.maps();
  openDetailed(state, login);
  const origin = matrixCells(login, 'concern')[3].querySelector('button');
  origin.focus();
  origin.click();
  const panel = evidence(login);
  assert.match(panel.querySelector('.journey-v2-evidence-context').textContent, /Supporting evidence · Login Failure/);
  assert.match(panel.querySelector('h5').textContent, /Seek Assistance · Member concerns/);
  assert.match(panel.querySelector('.journey-v2-evidence-finding').textContent, /Worried the lockout/);
  assert.equal(state.d.activeElement, panel.querySelector('h5'));
  assert.equal(panel.tagName, 'DIALOG');
  assert.equal(panel.open, true);
  assert.equal(panel.getAttribute('aria-modal'), 'true');
  assert.equal(origin.getAttribute('aria-haspopup'), 'dialog');
  assert.deepEqual(scrolls, []);
  assert.equal(panel.querySelector('.journey-v2-evidence-tabs').hidden, true);
  const record = panel.querySelector('.journey-v2-record');
  assert.equal(record.querySelector('strong').textContent, 'Supplemental member feedback · Synthetic');
  assert.equal(record.querySelector('.journey-v2-source-tags'), null);
  assert.equal(record.querySelector('[data-explore-journey]').dataset.exploreJourney, 'JCASE2-login-failure-last-day-follow-up');
  const raw = 'I was worried I would stay locked out while the chat case was open.';
  assert.equal(record.querySelector('mark').textContent, raw);
  assert.equal(record.querySelector('p').textContent, raw);
  assert.match(panel.querySelector('[role="status"]').textContent, /^1 supporting record$/);
  const details = record.querySelector('details');
  assert.equal(details.open, false);
  details.querySelector('summary').click();
  assert.match(details.textContent, /Evidence record ID · JDEMO2-supplemental-login-failure-last-day-follow-up-3-concern/);
  assert.match(details.textContent, /Journey instance ID · JCASE2-login-failure-last-day-follow-up/);
  panel.querySelector('h5').dispatchEvent(new state.w.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  assert.equal(panel.hidden, true);
  assert.equal(state.d.activeElement, origin);
  assert.deepEqual(scrolls, []);
  assert.equal(detailed(login).open, true);
});

test('the navy entry and header shortcut open the same full matrix directly', async t => {
  const state = await app(t);
  const { generate, maps, d, w } = state;
  generate();
  const [login, card] = maps();
  const shortcut = login.querySelector('.journey-v2-detail-shortcut');
  const detail = detailed(login);
  const entry = detail.querySelector('.journey-v2-detail-entry');
  const scrolls = [];
  w.HTMLElement.prototype.scrollIntoView = function (options) { scrolls.push([this, options.behavior]); };
  w.matchMedia = () => ({ matches: true });
  assert.equal(d.getElementById(shortcut.getAttribute('aria-controls')), detail);
  assert.match(entry.textContent, /5 reference stages · 14 member journeys · 53 recorded interactions/);
  assert.equal(shortcut.getAttribute('aria-expanded'), 'false');
  shortcut.click();
  const table = detail.querySelector('table');
  assert.equal(table.tHead.rows[0].cells.length, 6);
  assert.equal(shortcut.getAttribute('aria-expanded'), 'true');
  assert.equal(d.activeElement, entry);
  assert.deepEqual(scrolls.at(-1), [entry, 'instant']);
  assert.match(entry.textContent, /Collapse Detailed Journey Map/);
  assert.equal(detail.querySelector('.journey-v2-detail-modes, .journey-v2-investigation, select'), null);
  detail.querySelector('.journey-v2-detail-back').click();
  assert.equal(detail.open, false);
  assert.equal(d.activeElement, shortcut);
  openDetailed(state, login);
  assert.equal(detail.querySelector('table'), table);
  assert.equal(detailed(card).open, false);
});

test('stage investigations use exact stage metrics, eligible expressions and stage evidence', async t => {
  const state = await app(t);
  state.generate();
  const [login, card] = state.maps();
  for (const [map, title, text, emotion, ref] of [
    [login, 'Retry / Troubleshoot', /7 recorded interactions.*7 of 14 selected journeys · 50% recorded reach.*Sentiment index −0\.29 · 7 classified.*57\.1% high effort · 4 of 7 classified interactions/,
      /frustrat/i, 'JDEMO2-login-failure-frustrated-access-3'],
    [card, 'Retry / Alternate Payment', /10 recorded interactions.*10 of 15 selected journeys · 66\.7% recorded reach.*Sentiment index \+0\.10 · 10 classified/,
      /relie/i, 'JDEMO2-card-decline-relieved-at-checkout-3'],
  ]) {
    stage(map, 2).click();
    const panel = currentStage(map);
    assert.equal(evidence(map).querySelector('h5').textContent, title);
    assert.match(panel.querySelector('.journey-v2-stage-facts').textContent, text);
    if (map === login) assert.match(panel.textContent, /4 of 8 journey high-effort interactions.*Highest high-effort count/);
    const origin = [...panel.querySelectorAll('button')].find(control => emotion.test(control.textContent));
    origin.click();
    assert.ok(recordIds(evidence(map)).includes(ref));
    assert.equal(state.d.activeElement, evidence(map).querySelector('h5'));
    evidence(map).querySelector('.journey-v2-evidence-back').click();
    assert.equal(state.d.activeElement, origin);
    evidence(map).dispatchEvent(new state.w.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    assert.equal(state.d.activeElement, stage(map, 2));
    assert.equal(evidence(map).hidden, true);
  }
  openDetailed(state, login);
  assert.match(detailed(login).querySelector('[data-qualitative-context="objectives"]').textContent, /11 of 14/);
  const expectations = detailed(login).querySelector('[data-qualitative-context="expectations"]');
  assert.equal(expectations.querySelectorAll('button').length, 1);
  assert.equal(expectations.querySelector('button').textContent, 'No journey-level expectations recorded in this period.');
  expectations.querySelector('button').click();
  populationButton(evidence(login), 'All eligible journeys').click();
  assert.match(evidence(login).textContent, /14 journeys/);
  state.period('2026-04-04', '2026-07-02');
  chooseJourney(state, 'Login Failure');
  const [historical] = state.maps();
  assert.equal(detailed(historical).open, false);
  assert.equal(evidence(historical).hidden, true);
  stage(historical, 2).click();
  assert.doesNotMatch(currentStage(historical).textContent, /I was frustrated|Frustration/);
});

test('stage investigations work with the reference labels and permitted observations of all five journeys', async t => {
  const state = await app(t);
  for (const name of ['Login Failure', 'Password Reset Failure', 'Card Decline', 'Transfer Recipient Setup Failure', 'Service Wait Time']) {
    chooseJourney(state, name);
    const [map] = state.maps();
    const projected = currentProjection(state.w).journeys.find(row => row.definition.name === name);
    const options = [...map.querySelectorAll('.journey-v2-stage-name')];
    assert.deepEqual(options.map(option => option.textContent),
      Array.from(projected.definition.referenceStages, row => row.name));
    stage(map, 1).click();
    assert.equal(evidence(map).querySelector('h5').textContent, projected.definition.referenceStages[1].name);
    if (name === 'Password Reset Failure') {
      assert.match(currentStage(map).textContent, /Sentiment index Limited evidence · 2 classified · recorded index 0/);
    }
  }
});

const timeline = panel => [...panel.querySelectorAll('.journey-v2-timeline-item')];
const currentOutcome = (panel, dimension) => panel.querySelector(`.journey-v2-case-outcome[data-dimension="${dimension}"] strong`).textContent;
const openRecordJourney = (map, recordId) => {
  const panel = evidence(map);
  allRecords(panel);
  const record = [...panel.querySelectorAll('[data-record-id]')].find(row => row.dataset.recordId === recordId);
  const explore = record.querySelector('[data-explore-journey]');
  const episodeId = explore.dataset.exploreJourney;
  explore.click();
  return { panel, explore, episodeId };
};

test('the modal retains evidence view, exact ownership, matrix offset and origin focus through the full navigation loop', async t => {
  const state = await app(t);
  state.generate();
  const [login, card] = state.maps();
  stage(card, 2).click();
  openDetailed(state, login);
  const region = login.querySelector('.journey-v2-matrix-scroll');
  region.scrollLeft = 240;
  state.d.documentElement.scrollTop = 375;
  const origin = matrixCells(login, 'highEffort')[2].querySelector('button');
  origin.focus();
  origin.click();
  const panel = evidence(login);
  assert.match(panel.querySelector('.journey-v2-evidence-period').textContent, /Jul 3.*Sep 30, 2026/);
  assert.match(panel.querySelector('.journey-v2-evidence-finding').textContent, /57\.1%.*4 of 7/);
  const denominator = populationButton(panel, 'All eligible interactions');
  denominator.click();
  const ids = allRecords(panel);
  assert.equal(ids.length, 7);
  const scroller = panel.querySelector('.journey-v2-evidence-scroll');
  scroller.scrollTop = 170;
  const { explore, episodeId } = openRecordJourney(login, 'JDEMO2-login-failure-frustrated-access-3');
  assert.equal(episodeId, 'JCASE2-login-failure-frustrated-access');
  assert.equal(scroller.scrollTop, 0);
  const row = timeline(panel).find(row => row.dataset.sequence === '3');
  const source = row.querySelector('.journey-v2-timeline-source');
  source.click();
  assert.deepEqual(recordIds(panel), ['JDEMO2-login-failure-frustrated-access-3']);
  const back = panel.querySelector('.journey-v2-evidence-back');
  assert.match(back.textContent, /Back to individual journey/);
  back.click();
  assert.equal(state.d.activeElement, source);
  back.click();
  assert.equal(state.d.activeElement, explore);
  assert.equal(scroller.scrollTop, 170);
  assert.equal(denominator.getAttribute('aria-pressed'), 'true');
  assert.deepEqual(recordIds(panel), ids);
  assert.equal(panel.open, true);
  panel.querySelector('.journey-v2-evidence-close').click();
  assert.equal(panel.open, false);
  assert.equal(state.d.activeElement, origin);
  assert.equal(region.scrollLeft, 240);
  assert.equal(state.d.documentElement.scrollTop, 375);
  assert.equal(detailed(login).open, true);
  assert.equal(stage(card, 2).getAttribute('aria-pressed'), 'true');
  stage(card, 2).click();
  assert.equal(evidence(card).querySelector('h5').textContent, 'Retry / Alternate Payment');
});

test('intersection records and outcome assertions open the exact Login Failure and Card Decline journeys', async t => {
  const state = await app(t);
  state.generate();
  const [login, card] = state.maps();
  for (const [map, recordId, episodeId, copy] of [
    [login, 'JDEMO2-login-failure-fall-back-balance-3', 'JCASE2-login-failure-fall-back-balance',
      'The agent read the balance and ended the call. The website still rejected me.'],
    [card, 'JDEMO2-card-decline-cash-and-retired-card-2', 'JCASE2-card-decline-cash-and-retired-card',
      'I paid cash and walked out with the order.'],
  ]) {
    map.querySelector('.journey-v2-outcome-highlight').click();
    const panel = evidence(map);
    allRecords(panel);
    assert.equal(panel.querySelector(`[data-record-id="${recordId}"] p`).textContent, copy);
    assert.equal(openRecordJourney(map, recordId).episodeId, episodeId);
    assert.equal(panel.querySelector('h5').textContent, 'Individual Member Journey');
    assert.equal(currentOutcome(panel, 'objectiveCompletion'), 'Achieved');
    assert.equal(currentOutcome(panel, 'issueResolution'), 'Unresolved');
    assert.equal(currentOutcome(panel, 'workaroundUse'), 'Used');
    assert.equal(panel.querySelectorAll('.journey-v2-case-outcome').length, 5);
    assert.equal(panel.querySelector('.journey-v2-individual > details').open, false);
    assert.deepEqual(timeline(panel).map(row => Number(row.dataset.sequence)), [1, 2, 3]);
    panel.querySelector('.journey-v2-evidence-back').click();
    const assertionList = panel.querySelector('.journey-v2-assertions');
    assertionList.open = true;
    assertionList.dispatchEvent(new state.w.Event('toggle'));
    assertionList.querySelector(`[data-explore-journey="${episodeId}"]`).click();
    assert.equal(currentOutcome(panel, 'issueResolution'), 'Unresolved');
    panel.querySelector('.journey-v2-evidence-close').click();
  }
});

test('individual timelines preserve gaps, untimed unclassified observations and reopened outcome history', async t => {
  const state = await app(t);
  state.generate();
  const [login] = state.maps();
  login.querySelector('.journey-v2-coverage-link').click();
  const { panel } = openRecordJourney(login, 'JDEMO2-login-failure-unknown-last-event-4');
  assert.deepEqual(timeline(panel).map(row => Number(row.dataset.sequence)), [1, 2, 4]);
  assert.match(panel.textContent, /Partial recorded path/);
  assert.match(timeline(panel).at(-1).textContent, /No eligible record at position 3.*Unclassified stage.*Occurrence time unavailable/);
  assert.equal(currentOutcome(panel, 'issueResolution'), 'Explicitly unknown');
  assert.equal(currentOutcome(panel, 'closureState'), 'Unrecorded');
  panel.querySelector('.journey-v2-evidence-close').click();
  login.querySelector('.journey-v2-outcome-highlight').click();
  openRecordJourney(login, 'JDEMO2-login-failure-reopened-access-5');
  assert.deepEqual(timeline(panel).map(row => row.querySelector(':scope > strong').textContent.split(' · ')[1]),
    ['Authentication Fails', 'Seek Assistance', 'Access Restored / Remains Blocked', 'Authentication Fails', 'Seek Assistance']);
  assert.match(timeline(panel).at(-1).textContent, /Journey reopened/);
  assert.equal(currentOutcome(panel, 'closureState'), 'Open');
  assert.equal(currentOutcome(panel, 'issueResolution'), 'Unresolved');
  const history = panel.querySelector('.journey-v2-case-history');
  assert.equal(history.open, false);
  const closures = [...history.querySelectorAll('li strong')].map(row => row.textContent).filter(row => row.startsWith('Closure'));
  assert.deepEqual(closures, ['Closure · Closed', 'Closure · Open']);
});

test('historical individual journeys withhold July 3 evidence and expose it only in the extended projection', async t => {
  const state = await app(t);
  for (const end of ['2026-07-02', '2026-07-03']) {
    state.period('2026-04-04', end);
    for (const [name, anchor, phrase] of [
      ['Login Failure', 'login-failure-july-boundary', 'The next verification got me into the account.'],
      ['Password Reset Failure', 'password-reset-failure-follow-up-next-day', 'On the callback I completed verified recovery'],
    ]) {
      chooseJourney(state, name);
      const [map] = state.maps();
      assert.equal(evidence(map).open, false);
      measure(map, 'population.interactions').click();
      const { panel } = openRecordJourney(map, `JDEMO2-${anchor}-3`);
      const later = end === '2026-07-03';
      assert.deepEqual(timeline(panel).map(row => Number(row.dataset.sequence)), later ? [1, 2, 3, 4] : [1, 2, 3]);
      assert.equal(currentOutcome(panel, 'issueResolution'), later ? 'Resolved' : 'Unresolved');
      assert.equal(currentOutcome(panel, 'objectiveCompletion'), later ? 'Achieved' : 'Unavailable at cutoff');
      if (later) {
        const last = timeline(panel).at(-1);
        assert.match(last.textContent, /Expressed emotion.*Relief/);
        last.querySelector('.journey-v2-timeline-source').click();
        assert.ok(panel.textContent.includes(phrase));
      } else {
        assert.doesNotMatch(panel.textContent, /Relief|JINT2-.*-4/);
        assert.ok(!panel.textContent.includes(phrase));
      }
      panel.querySelector('.journey-v2-evidence-close').click();
    }
  }
});

test('cutoff-scoped handoff preserves its explicit evidence and withholds the future receiving interaction', async t => {
  const state = await app(t);
  const model = state.w.FEEDBACK_JOURNEY_MODEL_V2;
  const project = model.project;
  model.project = (fixture, options) => project(fixture, { ...options, reportingCutoff: '2026-09-02T14:43:00Z' });
  state.period('2026-07-03', '2026-09-02');
  chooseJourney(state, 'Service Wait Time');
  const [map] = state.maps();
  measure(map, 'population.interactions').click();
  const { panel } = openRecordJourney(map, 'JDEMO2-service-wait-time-same-channel-routing-2');
  assert.deepEqual(timeline(panel).map(row => Number(row.dataset.sequence)), [1, 2]);
  assert.match(timeline(panel)[1].textContent, /Explicit handoff.*receiving interaction unavailable at cutoff/);
  assert.doesNotMatch(panel.textContent, /JINT2-service-wait-time-same-channel-routing-3/);
  const event = [...timeline(panel)[1].querySelectorAll('button')].find(row => row.textContent.startsWith('Explicit handoff'));
  event.click();
  assert.deepEqual(recordIds(panel), ['JDEMO2-service-wait-time-same-channel-routing-2']);
  state.period('2026-07-04', '2026-09-02');
  await Promise.resolve();
  assert.equal(panel.isConnected, false);
  assert.equal(panel.open, false);
});

test('the dialog cycles keyboard focus and service events retain their exact eligible sources', async t => {
  const state = await app(t);
  chooseJourney(state, 'Service Wait Time');
  const [map] = state.maps();
  const origin = measure(map, 'population.interactions');
  origin.click();
  const { panel } = openRecordJourney(map, 'JDEMO2-service-wait-time-callback-only-partial-2');
  const close = panel.querySelector('.journey-v2-evidence-close');
  const last = timeline(panel).at(-1).querySelector('.journey-v2-record-details summary');
  const tab = shiftKey => new state.w.KeyboardEvent('keydown', { key: 'Tab', shiftKey, bubbles: true, cancelable: true });
  close.focus();
  close.dispatchEvent(tab(true));
  assert.equal(state.d.activeElement, last);
  last.dispatchEvent(tab(false));
  assert.equal(state.d.activeElement, close);
  assert.match(timeline(panel)[0].textContent, /Entered queue/);
  assert.match(timeline(panel)[1].textContent, /Callback requested/);
  const event = [...timeline(panel)[2].querySelectorAll('button')].find(row => row.textContent === 'Callback completed');
  event.click();
  assert.deepEqual(recordIds(panel), ['JDEMO2-service-wait-time-callback-only-partial-3']);
  panel.dispatchEvent(new state.w.KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
  assert.equal(panel.hidden, true);
  assert.equal(state.d.activeElement, origin);
});

test('a reference stage, its evidence, and an individual interaction share one modal and one back history', async t => {
  const state = await app(t);
  state.generate();
  const [login] = state.maps();
  const root = stage(login, 2);
  state.d.documentElement.scrollTop = 430;
  root.click();
  assert.equal(detailed(login).open, false);
  const panel = evidence(login);
  assert.match(panel.querySelector('.journey-v2-evidence-context').textContent, /Stage investigation · Login Failure/);
  const overview = currentStage(login);
  const action = overview.querySelector('.journey-v2-stage-observations section details summary');
  action.click();
  const scroller = panel.querySelector('.journey-v2-evidence-scroll');
  scroller.scrollTop = 80;
  const origin = overview.querySelector('[data-metric="effort.high.share"]');
  origin.click();
  assert.equal(state.d.querySelectorAll('dialog[open]').length, 1);
  assert.equal(panel.querySelector('h5').textContent, 'Retry / Troubleshoot · High-effort share');
  const metric = state.w.FEEDBACK_JOURNEY_METRICS_V2.measure(currentProjection(state.w)).journeys[0].stages[2].highEffortShare;
  assert.deepEqual(allRecords(panel), [...metric.membership.numerator.evidenceRecordIds]);
  assert.equal(populationButton(panel, 'Supporting interactions').getAttribute('aria-pressed'), 'true');
  populationButton(panel, 'All eligible interactions').click();
  assert.deepEqual(allRecords(panel), [...metric.membership.denominator.evidenceRecordIds]);
  const record = panel.querySelector('[data-record-id="JDEMO2-login-failure-frustrated-access-3"]');
  assert.match(record.textContent, /Occurred /);
  assert.doesNotMatch(record.textContent, /Available /);
  openRecordJourney(login, 'JDEMO2-login-failure-frustrated-access-3');
  timeline(panel)[0].querySelector('.journey-v2-timeline-source').click();
  const back = panel.querySelector('.journey-v2-evidence-back');
  back.click();
  assert.match(panel.querySelector('h5').textContent, /Individual Member Journey/);
  back.click();
  assert.equal(populationButton(panel, 'All eligible interactions').getAttribute('aria-pressed'), 'true');
  assert.match(back.textContent, /Back to stage investigation/);
  back.click();
  assert.equal(currentStage(login), overview);
  assert.equal(action.parentElement.open, true);
  assert.equal(state.d.activeElement, origin);
  assert.equal(scroller.scrollTop, 80);
  panel.querySelector('.journey-v2-evidence-close').click();
  assert.equal(state.d.activeElement, root);
  assert.equal(state.d.documentElement.scrollTop, 430);
});

test('evidence preserves separate occurrence and availability labels when the original source arrived later', async t => {
  const state = await app(t);
  state.period('2026-04-04', '2026-07-03');
  const reset = chooseJourney(state, 'Password Reset Failure');
  measure(reset, 'population.interactions').click();
  const panel = evidence(reset);
  allRecords(panel);
  const record = panel.querySelector('[data-record-id="JDEMO2-password-reset-failure-follow-up-next-day-4"]');
  assert.match(record.textContent, /Occurred Jul 1, 2026/);
  assert.match(record.textContent, /Available Jul 3, 2026/);
  assert.match(record.querySelector('p').textContent, /^On the callback I completed verified recovery/);
});

const opportunitiesSection = map => map.querySelector('.journey-v2-opportunities');
const opportunityRows = map => [...opportunitiesSection(map).querySelectorAll('[data-opportunity-id]')];
const opportunityEvidence = row => row.querySelector('.journey-v2-opportunity-evidence');
const noOpportunityText = /Additional evidence is needed to identify a supported improvement opportunity/;

test('each journey presents one primary qualified opportunity and collapses secondary details in engine order', async t => {
  const state = await app(t);
  const expected = {
    'Login Failure': ['login.authentication-recovery-guidance'],
    'Password Reset Failure': ['password-reset.unusable-link-guidance', 'password-reset.assisted-recovery-continuity'],
    'Card Decline': ['card.original-card-confirmation', 'card.decline-explanation'],
    'Transfer Recipient Setup Failure': ['transfer.field-level-correction'],
    'Service Wait Time': ['service.callback-status', 'service.wait-expectations'],
  };
  for (const [name, ids] of Object.entries(expected)) {
    const map = chooseJourney(state, name);
    const section = opportunitiesSection(map);
    const [primary] = opportunityRows(map);
    assert.equal(section.previousElementSibling.classList.contains('journey-v2-outcomes'), true);
    assert.equal(section.nextElementSibling, detailed(map));
    assert.equal(section.querySelectorAll(':scope > [data-opportunity-id]').length, 1);
    assert.deepEqual(opportunityRows(map).map(row => row.dataset.opportunityId), ids);
    assert.match(primary.textContent, /Proposed improvement.*supporting journeys?.*supporting observations?.*Suggested owner.*Root cause requires validation/);
    assert.ok(primary.querySelector('.journey-v2-opportunity-title').textContent.length
      < primary.querySelector('.journey-v2-opportunity-intervention').textContent.length);
    assert.equal(primary.querySelectorAll('blockquote').length, 1);
    assert.match(primary.textContent, ids[0] === 'login.authentication-recovery-guidance' || name.startsWith('Transfer')
      ? /Limited evidence from one member journey/ : /Recurring evidence supports a hypothesis/);
    const details = primary.querySelector('details');
    assert.equal(details.open, false);
    assert.equal(opportunityEvidence(primary).textContent, 'View Supporting Evidence');
    assert.equal(details.querySelector('summary').textContent, 'Recommendation Details');
    assert.equal(details.parentNode, opportunityEvidence(primary).parentNode);
    details.querySelector('summary').click();
    assert.equal(details.open, true);
    assert.match(details.textContent, /Potential contributing factor.*Suggested stakeholders.*Suggested validation.*Suggested success measures/);
    const additional = section.querySelector('.journey-v2-opportunities-more');
    if (ids.length === 1) assert.equal(additional, null);
    else {
      assert.equal(additional.open, false);
      assert.equal(additional.querySelector('summary').textContent, 'View additional opportunities');
      additional.querySelector('summary').click();
      assert.equal(additional.open, true);
    }
  }
});

test('opportunity evidence preserves exact membership, source ownership and return focus in the existing drawer', async t => {
  const state = await app(t);
  state.generate();
  const [login, card] = state.maps();
  const projected = currentProjection(state.w);
  const { opportunities } = state.w.FEEDBACK_JOURNEY_IMPROVEMENT_V2.evaluate(projected,
    state.w.FEEDBACK_JOURNEY_METRICS_V2.measure(projected));
  const additional = opportunitiesSection(card).querySelector('.journey-v2-opportunities-more');
  additional.querySelector('summary').click();
  for (const [map, id, fullText, excerpt] of [
    [login, 'JDEMO2-login-failure-frustrated-access-3', 'I was frustrated when the second try gave me no hint about what to fix.',
      'the second try gave me no hint about what to fix'],
    [card, 'JDEMO2-supplemental-card-decline-card-test-needed-2-expectation',
      'I expected the next test to show whether the card would go through after the verification.',
      'I expected the next test to show whether the card would go through after the verification'],
  ]) {
    const [primary] = opportunityRows(map);
    const selected = opportunities.find(row => row.id === primary.dataset.opportunityId);
    const sources = selected.observations.flatMap(row => row.sources);
    const control = opportunityEvidence(primary);
    const scroll = state.d.documentElement.scrollTop = 400;
    control.click();
    const drawer = evidence(map);
    assert.equal(state.d.querySelectorAll('dialog[open]').length, 1);
    assert.deepEqual(allRecords(drawer), [...new Set(Array.from(sources, row => row.recordId))]);
    const record = drawer.querySelector(`[data-record-id="${id}"]`);
    assert.equal(record.querySelector('p').textContent, fullText);
    assert.equal(record.querySelector('mark').textContent, excerpt);
    const owner = selected.observations.find(row => row.sources.some(ref => ref.recordId === id));
    assert.match(record.textContent, new RegExp(owner.interactionId));
    const explore = record.querySelector('[data-explore-journey]');
    assert.equal(explore.dataset.exploreJourney, owner.episodeId);
    explore.click();
    assert.equal(drawer.querySelector('h5').textContent, 'Individual Member Journey');
    drawer.querySelector('.journey-v2-evidence-back').click();
    assert.equal(state.d.activeElement, explore);
    drawer.dispatchEvent(new state.w.KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
    assert.equal(state.d.activeElement, control);
    assert.equal(state.d.documentElement.scrollTop, scroll);
    assert.equal(additional.open, true);
  }
  const diagnosis = opportunityRows(card)[1];
  assert.match(diagnosis.querySelector('figcaption').textContent, /Inconclusive/);
  assert.equal(opportunitiesSection(login).querySelector('details').open, false);
});

test('applying reporting dates replaces opportunity eligibility and closes stale investigations', async t => {
  const state = await app(t);
  state.generate();
  const [before] = state.maps();
  opportunityEvidence(opportunityRows(before)[0]).click();
  const stale = evidence(before);
  assert.equal(stale.open, true);
  for (const [start, end, expected] of [
    ['2026-04-04', '2026-07-02', ['password-reset.unusable-link-guidance']],
    ['2026-04-04', '2026-07-03', ['password-reset.unusable-link-guidance', 'password-reset.assisted-recovery-continuity']],
    ['2026-09-01', '2026-09-30', ['password-reset.unusable-link-guidance']],
  ]) {
    state.period(start, end);
    await Promise.resolve();
    assert.equal(stale.isConnected, false);
    assert.equal(stale.open, false);
    const reset = chooseJourney(state, 'Password Reset Failure');
    assert.deepEqual(opportunityRows(reset).map(row => row.dataset.opportunityId), expected);
    assert.equal(evidence(reset).hidden, true);
    if (end === '2026-07-03') {
      opportunitiesSection(reset).querySelector('.journey-v2-opportunities-more summary').click();
      opportunityEvidence(opportunityRows(reset)[1]).click();
      assert.deepEqual(allRecords(evidence(reset)), ['JDEMO2-password-reset-failure-follow-up-next-day-4']);
    }
  }
  state.change('periodPreset', 'all');
  state.apply();
  const all = chooseJourney(state, 'Login Failure');
  assert.match(all.querySelector('.journey-v2-context').textContent, /All Data/);
  assert.match(opportunityRows(all)[0].textContent, /2 supporting journeys · 2 supporting observations.*Recurring evidence/);
});

test('qualified maps, sparse evidence and empty periods show neutral copy without fallback actions', async t => {
  const state = await app(t);
  state.period('2026-08-01', '2026-08-31');
  const login = chooseJourney(state, 'Login Failure');
  const section = opportunitiesSection(login);
  assert.match(section.textContent, noOpportunityText);
  assert.equal(section.querySelector('[data-opportunity-id], .journey-v2-opportunities-more, blockquote'), null);
  assert.equal(section.querySelector('.journey-v2-operations').open, false);
  state.period('2026-08-06', '2026-08-07');
  assert.equal(state.maps().length, 0);
  const sparse = state.d.querySelector('.journey-v2-orphan-coverage');
  assert.match(sparse.textContent, noOpportunityText);
  assert.equal(sparse.querySelector('.journey-v2-opportunity-evidence'), null);
  state.period('2026-04-01', '2026-04-03');
  assert.equal(state.maps().length, 0);
  assert.match(state.d.querySelector('.journey-workspace').textContent, noOpportunityText);
  assert.equal(state.d.querySelector('[data-opportunity-id]'), null);
});

const operations = map => map.querySelector('.journey-v2-operations');
const operation = (map, metricId) => operations(map).querySelector(`[data-metric="${metricId}"]`);

test('operational implications are collapsed and show reconciled measures for all five journeys', async t => {
  const state = await app(t);
  const keys = ['assistance.episodes', 'assistance.contacts', 'assistance.interactions', 'assistance.additionalRecordedContacts',
    'attempt.recorded', 'attempt.repeated', 'channel.recordedChanges', 'handoff.sameChannel', 'handoff.crossChannel',
    'resolution.medianElapsed'];
  for (const [name, values, timed] of [
    ['Login Failure', [7, 9, 13, 2, 19, 9, 12, 1, 0, '8 min'], '5 of 6'],
    ['Card Decline', [8, 10, 11, 2, 16, 6, 16, 0, 1, '3 min'], '3 of 5'],
    ['Password Reset Failure', [8, 10, 15, 2, 13, 4, 13, 0, 1, '23.5 min'], '4 of 6'],
    ['Transfer Recipient Setup Failure', [6, 8, 8, 2, 21, 9, 11, 0, 1, '800.5 min'], '2 of 6'],
    ['Service Wait Time', [9, 12, 21, 3, 'Unavailable', 'Unavailable', 2, 1, 1, '52 min'], '1 of 2'],
  ]) {
    const map = chooseJourney(state, name);
    assert.equal(operations(map).parentNode, opportunitiesSection(map));
    assert.equal(operations(map).open, false);
    assert.equal(operations(map).querySelector('summary strong').textContent, 'Member Service Impact');
    assert.equal(operations(map).querySelector('.journey-v2-impact-description').textContent,
      'Explore member contacts, repeat attempts and service resolution.');
    operations(map).querySelector('summary').click();
    assert.equal(operations(map).open, true);
    assert.deepEqual(keys.map(key => operation(map, key).querySelector('strong').textContent), values.map(String));
    assert.match(operation(map, 'resolution.medianElapsed').textContent, new RegExp(`${timed} resolved journeys had usable timestamps`));
    if (name === 'Service Wait Time') assert.match(operation(map, 'attempt.repeated').textContent, /does not apply/);
  }
});

test('operational evidence preserves exact memberships, population units, and drawer return behavior', async t => {
  const state = await app(t);
  state.generate();
  const [login, card] = state.maps();
  const loginMetrics = state.w.FEEDBACK_JOURNEY_METRICS_V2.measure(currentProjection(state.w)).journeys
    .find(row => row.name === 'Login Failure');
  operations(login).querySelector('summary').click();
  assert.equal(operations(card).open, false);
  const control = operation(login, 'channel.recordedChanges');
  assert.match(control.textContent, /12 of 38 eligible adjacent interaction pairs/);
  control.click();
  const drawer = evidence(login);
  assert.match(drawer.textContent, /Recorded channel changes/);
  const channel = loginMetrics.channelChanges.count;
  const exactRecords = membership => Array.from(membership.evidenceRecordIds).sort();
  assert.deepEqual(allRecords(drawer).sort(), exactRecords(channel.membership.numerator));
  populationButton(drawer, 'All eligible adjacent interaction pairs').click();
  assert.deepEqual(allRecords(drawer).sort(), exactRecords(channel.membership.denominator));
  drawer.dispatchEvent(new state.w.KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
  assert.equal(state.d.activeElement, control);
  assert.equal(operations(login).open, true);
  assert.equal(evidence(card).open, false);

  operation(login, 'resolution.medianElapsed').click();
  const median = loginMetrics.timeToResolution.median;
  assert.deepEqual(allRecords(drawer).sort(), exactRecords(median.membership.numerator));
  assert.deepEqual(allRecords(drawer).sort(), exactRecords(median.membership.denominator));
  assert.match(drawer.textContent, /8 min.*5 of 6 resolved journeys/);
});

test('operational disclosure remains available without a recommendation and refreshes with reporting dates', async t => {
  const state = await app(t);
  state.period('2026-08-01', '2026-08-31');
  const login = chooseJourney(state, 'Login Failure');
  assert.equal(opportunityRows(login).length, 0);
  operations(login).querySelector('summary').click();
  operation(login, 'assistance.contacts').click();
  const stale = evidence(login);
  assert.equal(stale.open, true);

  state.period('2026-04-04', '2026-07-02');
  await Promise.resolve();
  assert.equal(stale.open, false);
  assert.equal(stale.isConnected, false);
  const boundaries = [
    ['Login Failure', 'JDEMO2-login-failure-july-boundary-4'],
    ['Password Reset Failure', 'JDEMO2-password-reset-failure-follow-up-next-day-4'],
  ];
  for (const end of ['2026-07-02', '2026-07-03']) {
    state.period('2026-04-04', end);
    for (const [name, id] of boundaries) {
      const map = chooseJourney(state, name);
      assert.equal(operations(map).open, false);
      operations(map).querySelector('summary').click();
      operation(map, 'resolution.knownResolvedEpisodes').click();
      assert.equal(allRecords(evidence(map)).includes(id), end === '2026-07-03');
    }
  }

  state.period('2026-08-06', '2026-08-07');
  const sparse = state.d.querySelector('.journey-v2-orphan-coverage');
  assert.equal(operation(sparse, 'resolution.medianElapsed').querySelector('strong').textContent, 'Unavailable');
  state.period('2026-04-01', '2026-04-03');
  assert.equal(state.d.querySelector('.journey-v2-operations'), null);
});

const assumptions = { monthlyVolume: '500', costPerContact: '8', reductionPercent: '25' };
const calculate = overrides => calculateFinancialScenario({ ...assumptions, ...overrides });

test('financial scenario calculates monthly and annual contacts and gross avoidance without intermediate rounding', () => {
  assert.deepEqual(calculate(), {
    errors: {}, results: { monthlyContacts: 125, annualContacts: 1500, monthlyGross: 1000, annualGross: 12000 },
  });
  const fractional = calculate({ monthlyVolume: '1', costPerContact: '.2', reductionPercent: '33.3' }).results;
  assert.ok(Math.abs(fractional.annualContacts - 3.996) < 1e-12);
  assert.ok(Math.abs(fractional.annualGross - 0.7992) < 1e-12);
  for (const key of Object.keys(assumptions)) {
    const { errors, results } = calculate({ [key]: '  ' });
    assert.match(errors[key], /assumption/);
    assert.equal(results, null);
  }
  assert.deepEqual(calculate({ reductionPercent: '0' }).results,
    { monthlyContacts: 0, annualContacts: 0, monthlyGross: 0, annualGross: 0 });
  assert.equal(calculate({ monthlyVolume: 0 }).results.annualContacts, 0);
  assert.equal(calculate({ costPerContact: '0' }).results.annualGross, 0);
  assert.equal(calculate({ reductionPercent: '100' }).results.annualContacts, 6000);
});

test('financial scenario rejects malformed, negative, out-of-range and unsafe results', () => {
  for (const value of ['12x', '1,000', '0x12', '1e9', 'Infinity', Infinity, NaN, false, [], '9'.repeat(400)]) {
    const { errors, results } = calculate({ monthlyVolume: value });
    assert.match(errors.monthlyVolume, /finite number/);
    assert.equal(results, null);
  }
  assert.match(calculate({ monthlyVolume: -1 }).errors.monthlyVolume, /positive/);
  assert.match(calculate({ costPerContact: '-.01' }).errors.costPerContact, /positive/);
  for (const reductionPercent of [-1, '100.01']) {
    assert.match(calculate({ reductionPercent }).errors.reductionPercent, /0 to 100/);
  }
  assert.match(calculate({ monthlyVolume: '9007199254740992' }).errors.monthlyVolume, /supported calculation range/);
  assert.match(calculate({ costPerContact: 1e300 }).errors.costPerContact, /supported calculation range/);
  assert.match(calculate({ monthlyVolume: Number.MAX_SAFE_INTEGER, reductionPercent: 100 }).errors.calculation, /outside/);
  assert.match(calculate({ monthlyVolume: '1', costPerContact: '10000000000000', reductionPercent: '100' }).errors.calculation, /outside/);
  assert.equal(calculate({ monthlyVolume: Number.MIN_VALUE }).results, null);
});

const scenario = map => map.querySelector('.journey-v2-scenario');
const scenarioInputs = map => Array.from(scenario(map).querySelectorAll('input'));
const scenarioResults = map => scenario(map).querySelector('dl');
function enterScenario(state, map, values) {
  scenarioInputs(map).forEach((input, index) => {
    if (values[index] === undefined) return;
    input.value = values[index];
    input.dispatchEvent(new state.w.Event('input', { bubbles: true }));
  });
}

test('financial scenario is optional, blank by default, scoped per journey and resettable without persistence', async t => {
  const state = await app(t);
  state.generate();
  const [login, card] = state.maps();
  for (const method of ['setItem', 'removeItem', 'clear']) {
    state.w.Storage.prototype[method] = () => assert.fail('Scenario must not write browser storage');
  }
  state.w.fetch = () => assert.fail('Scenario must not send network requests');
  const metrics = login.querySelector('.journey-v2-measure').textContent;
  const recommendation = opportunityRows(login)[0].textContent;
  assert.equal(scenario(login).parentNode, opportunitiesSection(login));
  assert.equal(scenario(login).open, false);
  assert.equal(scenario(login).querySelector('summary strong').textContent, 'Financial Impact Scenario');
  assert.equal(scenario(login).querySelector('.journey-v2-impact-description').textContent,
    'Explore potential cost avoidance using your own assumptions.');
  scenario(login).querySelector('summary').click();
  assert.equal(scenario(login).open, true);
  assert.equal(scenario(card).open, false);
  assert.deepEqual(scenarioInputs(login).map(input => input.value), ['', '', '']);
  assert.ok(scenarioInputs(login).every(input => input.labels.length === 1 && input.required && input.autocomplete === 'off'));
  assert.equal(scenarioResults(login).hidden, true);
  enterScenario(state, login, ['500', '8']);
  assert.equal(scenarioResults(login).hidden, true);
  enterScenario(state, login, [undefined, undefined, '25']);
  assert.equal(scenarioResults(login).hidden, false);
  assert.deepEqual(Array.from(scenarioResults(login).querySelectorAll('dd'), node => node.textContent),
    ['125', '1,500', '$1,000.00', '$12,000.00']);
  assert.deepEqual(scenarioInputs(card).map(input => input.value), ['', '', '']);
  enterScenario(state, login, [undefined, undefined, '101']);
  assert.equal(scenarioResults(login).hidden, true);
  const reduction = scenarioInputs(login)[2];
  assert.equal(reduction.getAttribute('aria-invalid'), 'true');
  assert.match(state.d.getElementById(reduction.getAttribute('aria-describedby')).textContent, /0 to 100/);
  enterScenario(state, login, [undefined, undefined, '0']);
  assert.equal(scenarioResults(login).hidden, false);
  assert.equal(scenarioResults(login).querySelector('dd').textContent, '0');
  scenario(login).querySelector('button').click();
  assert.deepEqual(scenarioInputs(login).map(input => input.value), ['', '', '']);
  assert.equal(scenarioResults(login).hidden, true);
  assert.equal(state.d.activeElement, scenarioInputs(login)[0]);
  assert.equal(login.querySelector('.journey-v2-measure').textContent, metrics);
  assert.equal(opportunityRows(login)[0].textContent, recommendation);
  assert.equal(state.w.localStorage.length, 0);
  assert.equal(state.w.sessionStorage.length, 0);
  assert.equal(state.d.cookie, '');
});

test('financial assumptions are discarded on regeneration and reporting-date changes', async t => {
  const state = await app(t);
  state.generate();
  const [before] = state.maps();
  enterScenario(state, before, ['500', '8', '25']);
  state.d.querySelectorAll('.journey-modes button')[1].click();
  state.generate();
  const [regenerated] = state.maps();
  assert.equal(before.isConnected, false);
  assert.deepEqual(scenarioInputs(regenerated).map(input => input.value), ['', '', '']);
  enterScenario(state, regenerated, ['1', '4', '50']);
  state.period('2026-08-01', '2026-08-31');
  assert.equal(regenerated.isConnected, false);
  const login = chooseJourney(state, 'Login Failure');
  assert.equal(opportunityRows(login).length, 0);
  assert.equal(scenario(login).open, false);
  assert.deepEqual(scenarioInputs(login).map(input => input.value), ['', '', '']);
  assert.equal(scenarioResults(login).hidden, true);
});

test('V2 report reconciles eligible intelligence and exports only valid scenarios from the applied period', async t => {
  const state = await app(t);
  const { d, w } = state;
  const render = w.ExecutiveReportPdf.renderExecutiveReportPdf;
  let model, pdf;
  w.ExecutiveReportPdf.renderExecutiveReportPdf = value => {
    model = value;
    pdf = render(value);
    return pdf;
  };
  w.URL.createObjectURL = () => 'blob:report';
  w.URL.revokeObjectURL = () => {};
  w.HTMLAnchorElement.prototype.click = () => {};
  const exportReport = () => d.getElementById('downloadReportButton').click();
  exportReport();
  assert.equal(model.journeysV2.length, 0);
  const baselineTotal = model.executiveSummary.total;
  state.generate();
  const [login, card] = state.maps();
  enterScenario(state, login, ['500', '8', '25']);
  enterScenario(state, card, ['500', '8', '101']);
  state.nav('executive-summary');
  exportReport();
  assert.equal(model.executiveSummary.total, baselineTotal);
  assert.equal(model.journeys.length, 0);
  assert.match(model.methodology, /separately authored synthetic evidence/);
  const [loginReport, cardReport] = model.journeysV2;
  assert.equal(loginReport.period, 'Jul 3 – Sep 30, 2026');
  assert.deepEqual(Array.from(loginReport.overview), [
    '14 member journeys; 53 recorded interactions.',
    'High effort: 15.7% (8 of 51 classified interactions).',
    'Objective achievement: 63.6% (7 of 11 known outcomes). Issue resolution: 46.2% (6 of 13 known outcomes).',
  ]);
  assert.match(loginReport.stages[2], /Retry \/ Troubleshoot: -0.29 \(n = 7; 0 missing\)/);
  assert.match(loginReport.friction[0], /57.1% \(4 of 7 classified interactions\)/);
  assert.match(loginReport.friction[2], /2 of 14 journeys/);
  assert.match(loginReport.operations[3], /8 min \(5 of 6 resolved journeys/);
  assert.match(loginReport.improvement.qualification, /Limited evidence.*Root cause requires validation.*Digital Banking/);
  assert.equal(loginReport.improvement.recordId, 'JDEMO2-login-failure-frustrated-access-3');
  assert.match(cardReport.improvement.qualification, /Recurring evidence supports a hypothesis/);
  assert.match(loginReport.financial[1], /\$1,000\.00 monthly; \$12,000\.00 annual/);
  assert.equal(cardReport.financial, null);
  const bytes = Buffer.from(pdf.bytes).toString();
  assert.match(bytes, /Authored synthetic V2 journey evidence/);
  assert.match(bytes, /Primary Improvement Opportunity/);
  assert.equal((bytes.match(/Hypothetical Financial Scenario/g) || []).length, 1);
  state.period('2026-09-01', '2026-09-30');
  exportReport();
  assert.equal(model.journeysV2.length, 0);
  state.generate();
  exportReport();
  assert.ok(model.journeysV2.length > 0);
  assert.ok(model.journeysV2.every(row => row.period === 'Sep 1 – 30, 2026' && row.financial === null));
});

test('Top 5 keeps ranking gaps and manual selection clears prior maps and report assumptions', async t => {
  const state = await app(t);
  const { d, w } = state;
  assert.match(d.querySelector('.journey-friction-library > summary').textContent, /Experience Friction Maps/);
  const modes = d.querySelectorAll('.journey-modes button');
  modes[1].click();
  const rows = [...d.querySelectorAll('#painPointSelection tbody tr')];
  const main = w.FEEDBACK_DEMO_PRESENTATION.project(w.FEEDBACK_DEMO_DATA, w.FEEDBACK_RECURRING_LANGUAGE,
    {current: ['2026-07-03', '2026-09-30']});
  const topFive = [...main.established, ...main.emerging.filter(row => row.count >= 2)]
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name)).slice(0, 5);
  assert.deepEqual(rows.map(row => row.dataset.experience), Array.from(topFive, row => row.name));
  const available = ['Login Failure', 'Card Decline', 'Password Reset Failure', 'Transfer Recipient Setup Failure', 'Service Wait Time'];
  const expected = Array.from(topFive, row => row.name).filter(name => available.includes(name));
  assert.equal(d.querySelector('.pain-point-generate').textContent, `Generate ${expected.length} Member Journey Maps`);
  state.generate();
  assert.deepEqual(state.maps().map(map => map.querySelector('h4').textContent), expected);
  const oldMap = state.maps()[0];
  enterScenario(state, oldMap, ['500', '8', '25']);

  modes[2].click();
  assert.equal(oldMap.isConnected, false);
  const checkbox = name => [...d.querySelectorAll('.pain-point-candidate')]
    .find(row => row.dataset.experience === name).querySelector('input');
  const generate = d.querySelector('.pain-point-generate');
  assert.equal(generate.disabled, true);
  assert.equal(checkbox('Unexpected Fee').disabled, true);
  checkbox('Unexpected Fee').click();
  assert.equal(generate.disabled, true);
  checkbox('Card Decline').click();
  assert.equal(generate.disabled, false);
  assert.equal(generate.textContent, 'Generate 1 Member Journey Map');
  assert.equal(checkbox('Unexpected Fee').disabled, true);
  state.generate();
  assert.equal(generate.textContent, '1 Member Journey Map Generated');
  const [report] = w.DemoJourneyPreview.reportJourneys(d.getElementById('painPointJourneyOutput'));
  assert.equal(report.journey.name, 'Card Decline');
  assert.equal(report.scenario.results, null);
  checkbox('Card Decline').click();
  assert.equal(generate.disabled, true);
  assert.equal(w.DemoJourneyPreview.reportJourneys(d.getElementById('painPointJourneyOutput')).length, 0);
});
