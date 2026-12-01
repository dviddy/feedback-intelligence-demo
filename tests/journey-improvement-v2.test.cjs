const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const context = vm.createContext({ window: {} });
for (const file of ['data/journey-provenance-v2.js', 'journey-model-v2.js', 'journey-metrics-v2.js', 'journey-improvement-v2.js']) {
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', file), 'utf8'), context, { filename: file });
}
const {
  FEEDBACK_JOURNEY_PROVENANCE_V2: fixture,
  FEEDBACK_JOURNEY_MODEL_V2: { project },
  FEEDBACK_JOURNEY_METRICS_V2: { measure },
  FEEDBACK_JOURNEY_IMPROVEMENT_V2: { rules, evaluate },
} = context.window;
const dates = (startDate, endDate) => ({ period: { startDate, endDate } });
const current = dates('2026-07-03', '2026-09-30');
const prior = dates('2026-04-04', '2026-07-02');
const run = (options, source = fixture) => {
  const projection = project(source, options);
  const metrics = measure(projection);
  return { projection, metrics, result: evaluate(projection, metrics) };
};
const all = run();
const latest = run(current);
const comparison = run(prior);
const find = (rows, id) => rows.find(item => item.id === id);
const support = (rows, id) => find(rows, id).observations.flatMap(row => row.sources);
const loginGuidance = 'login.authentication-recovery-guidance';
const browserCause = 'login.browser-specific-rejection';
const resetContinuity = 'password-reset.assisted-recovery-continuity';
const resetDispatch = 'password-reset.message-not-sent';
const callback = 'service.callback-status';

test('controlled catalog defines explicit, stable rule criteria, owners and validation for all five journeys', () => {
  const catalog = rules();
  assert.equal(catalog.length, 10);
  assert.equal(new Set(catalog.map(row => row.id)).size, catalog.length);
  const stages = new Map(fixture.definitions.map(row => [row.journeyId, new Set(row.referenceStages.map(item => item.stageId))]));
  for (const row of catalog) {
    assert.ok(row.stageIds.length && row.stageIds.every(id => stages.get(row.journeyId).has(id)));
    assert.ok(row.evidenceCriteria.every(criteria => stages.get(row.journeyId).has(criteria.stageId) && criteria.passagePattern));
    assert.equal(row.minimumEvidence.recurringDistinctJourneys, 2);
    assert.equal(row.potentialContributingFactor.classification, 'hypothesis');
    const proposal = row.recommendation;
    assert.equal(proposal.classification, 'proposedRecommendation');
    for (const field of ['proposedImprovement', 'suggestedBusinessOwner', 'suggestedStakeholders', 'suggestedValidationActivities', 'suggestedSuccessMeasures']) {
      assert.ok(proposal[field].length);
    }
  }
  assert.equal(latest.result.journeys.length, 5);
  assert.ok(latest.result.journeys.every(row => row.opportunityIds.length > 0));
});

test('the Login Failure example is limited to one observed journey in the default period', () => {
  const row = find(latest.result.opportunities, loginGuidance);
  assert.equal(row.evidenceScope, 'individualObservation');
  assert.equal(row.evidenceStrength.supportingJourneyCount, 1);
  assert.equal(row.evidenceStrength.supportingObservationCount, 1);
  assert.equal(row.observations[0].interactionId, 'JINT2-login-failure-frustrated-access-3');
  assert.equal(row.observations[0].stageId, 'login-failure-s3');
  const [source] = row.observations[0].sources;
  assert.equal(source.recordId, 'JDEMO2-login-failure-frustrated-access-3');
  assert.equal(source.text, 'I was frustrated when the second try gave me no hint about what to fix.');
  assert.equal(source.quote, 'the second try gave me no hint about what to fix');
  assert.equal(row.recommendation.suggestedBusinessOwner, 'Digital Banking');
  assert.deepEqual(Array.from(row.descriptiveMetrics, metric => metric.metricId), ['attempt.repeated', 'assistance.contacts', 'effort.high.share']);
  const highEffort = latest.metrics.journeys[0].highEffortShare.membership;
  assert.deepEqual(row.descriptiveMetrics[2].membership.numerator, highEffort.numerator);
  assert.deepEqual(row.descriptiveMetrics[2].membership.denominator, highEffort.denominator);
  assert.equal(find(all.result.opportunities, loginGuidance).evidenceScope, 'recurring');
});

test('all extracted passages resolve to exact projected source text and an eligible interaction and episode', () => {
  const records = new Map(all.projection.evidenceRecords.map(row => [row.recordId, row]));
  const episodes = new Map(all.projection.journeys.flatMap(row => row.episodes.map(episode => [episode.episodeId, episode])));
  for (const rule of [...all.result.opportunities, ...all.result.withheld]) {
    const rows = [...rule.observations, ...rule.qualifications.flatMap(row => [row.observation, ...row.qualifyingEvidence])];
    for (const row of rows) {
      const episode = episodes.get(row.episodeId);
      const interaction = episode.interactions.find(item => item.interactionId === row.interactionId);
      const links = [...interaction.evidenceRefs, ...interaction.expressions.flatMap(item => item.evidenceRefs)];
      assert.equal(row.journeyId, episode.journeyId);
      assert.equal(row.stageId, interaction.stageId);
      assert.equal(row.classification, 'observedEvidence');
      for (const excerpt of row.sources) {
        const original = records.get(excerpt.recordId);
        assert.equal(excerpt.datasetNamespace, original.datasetNamespace);
        assert.equal(original.episodeId, episode.episodeId);
        assert.equal(excerpt.text, original.text);
        assert.equal(excerpt.text.slice(excerpt.span.start, excerpt.span.end), excerpt.quote);
        assert.ok(links.some(ref => ref.recordId === excerpt.recordId));
        if (excerpt.authoredSpan) assert.ok(links.some(ref => ref.recordId === excerpt.recordId
          && ref.span?.start === excerpt.authoredSpan.start && ref.span?.end === excerpt.authoredSpan.end));
        assert.ok(Date.parse(original.knownAt) <= Date.parse(episode.effectiveCutoff));
      }
    }
  }
});

test('multiple passages on one interaction and multiple interactions in one journey do not create recurring support', () => {
  const september = run(dates('2026-09-01', '2026-09-30')).result;
  const transfer = find(september.opportunities, 'transfer.field-level-correction');
  assert.equal(transfer.evidenceStrength.supportingObservationCount, 1);
  assert.equal(transfer.observations[0].sources.length, 2);
  assert.ok(transfer.observations[0].sources.some(ref => ref.authoredSpan));
  const onlyCard = run(dates('2026-07-27', '2026-07-27')).result;
  const card = find(onlyCard.opportunities, 'card.original-card-confirmation');
  assert.equal(card.evidenceStrength.supportingObservationCount, 2);
  assert.equal(card.evidenceStrength.supportingJourneyCount, 1);
  assert.equal(card.evidenceScope, 'individualObservation');
});

test('contrary evidence is scoped to the same journey instance and prevents causal candidates from qualifying', () => {
  const browser = find(latest.result.withheld, browserCause);
  assert.equal(browser.reason, 'conflictingEvidence');
  assert.equal(browser.observations.length, 0);
  assert.equal(browser.recommendation, undefined);
  const [browserConflict] = browser.qualifications;
  assert.equal(browserConflict.observation.sources[0].recordId, 'JDEMO2-login-failure-browser-conflict-1');
  assert.equal(browserConflict.qualifyingEvidence.length, 2);
  assert.equal(browserConflict.qualifyingEvidence[1].sources[0].diagnosticStatus, 'inconclusive');
  const reset = find(comparison.result.withheld, resetDispatch);
  assert.equal(reset.reason, 'conflictingEvidence');
  assert.equal(reset.qualifications[0].qualifyingEvidence[0].sources[0].recordId, 'JDEMO2-password-reset-failure-delivery-disagrees-3');
  assert.match(reset.qualifications[0].qualifyingEvidence[0].sources[0].quote, /Inbox placement could not be confirmed/);

  const projected = structuredClone(latest.projection);
  const other = projected.evidenceRecords.find(row => row.recordId === 'JDEMO2-login-failure-device-check-3');
  other.text = 'The same error appeared on an older browser too.';
  for (const record of projected.evidenceRecords.filter(row => /JDEMO2-login-failure-browser-conflict-[23]$/.test(row.recordId))) {
    record.text = 'No matching diagnostic excerpt.';
  }
  const uncorroborated = find(evaluate(projected, measure(projected)).withheld, browserCause);
  assert.equal(uncorroborated.reason, 'belowEvidenceMinimum');
  assert.equal(uncorroborated.evidenceStrength.supportingJourneyCount, 1);
});

test('a matching excerpt cannot be borrowed from another episode or accepted on classification alone', () => {
  const projected = structuredClone(latest.projection);
  const row = projected.journeys[0].episodes.flatMap(episode => episode.interactions)
    .find(item => item.interactionId === 'JINT2-login-failure-frustrated-access-3');
  const source = projected.evidenceRecords.find(item => item.recordId === row.evidenceRefs[0].recordId);
  source.text = 'The second attempt did not work.';
  const other = projected.evidenceRecords.find(item => item.recordId === 'JDEMO2-login-failure-last-day-follow-up-3');
  other.text = 'The second try gave me no hint about what to fix.';
  row.evidenceRefs.push({ recordId: other.recordId, datasetNamespace: other.datasetNamespace });
  const result = evaluate(projected, measure(projected));
  assert.equal(find(result.opportunities, loginGuidance), undefined);
  assert.equal(find(result.withheld, loginGuidance).reason, 'noMatchingEvidence');
});

test('qualification and ordering are deterministic by independent journeys, observations, then catalog order', () => {
  const result = latest.result;
  assert.deepEqual(Array.from(result.opportunities, row => row.id), [
    'card.original-card-confirmation', 'password-reset.unusable-link-guidance', callback, loginGuidance,
    resetContinuity, 'card.decline-explanation', 'transfer.field-level-correction', 'service.wait-expectations',
  ]);
  assert.deepEqual(evaluate(latest.projection, latest.metrics), result);
  assert.deepEqual(Array.from(all.result.opportunities, row => row.evidenceStrength.supportingJourneyCount), [4, 3, 3, 2, 2, 2, 2, 2]);
  const revised = evaluate(latest.projection, latest.metrics);
  revised.opportunities[0].observations[0].sources[0].text = 'changed output';
  assert.deepEqual(evaluate(latest.projection, latest.metrics), result);
  assert.throws(() => evaluate(latest.projection, comparison.metrics), /same eligible journey projection/);
});

test('comparison, September, sparse and empty views never substitute fallback recommendations', () => {
  assert.equal(comparison.result.opportunities.length, 6);
  const september = run(dates('2026-09-01', '2026-09-30')).result;
  assert.equal(september.opportunities.length, 5);
  assert.equal(find(september.withheld, 'card.decline-explanation').reason, 'noMatchingEvidence');
  const sparse = run(dates('2026-08-06', '2026-08-07')).result;
  assert.deepEqual(Array.from(sparse.opportunities), []);
  assert.equal(find(sparse.withheld, 'service.wait-expectations').reason, 'noMatchingEvidence');
  assert.equal(find(sparse.withheld, callback).reason, 'noEligibleInteractions');
  const empty = run(dates('2026-04-01', '2026-04-03')).result;
  assert.equal(empty.opportunities.length, 0);
  assert.ok(empty.withheld.every(row => row.reason === 'noEligibleInteractions'));
});

test('July 2 and July 3 cutoffs change callback and recovery opportunities only when evidence becomes known', () => {
  const selection = dates('2026-04-04', '2026-07-03');
  const before = run({ ...selection, reportingCutoff: '2026-07-02T23:59:59.999Z' }).result;
  const earlierOnJuly3 = run({ ...selection, reportingCutoff: '2026-07-03T00:45:00Z' }).result;
  const after = run(selection).result;
  assert.equal(find(before.withheld, resetContinuity).reason, 'noMatchingEvidence');
  assert.equal(find(earlierOnJuly3.withheld, resetContinuity).reason, 'noMatchingEvidence');
  const [completion] = support(after.opportunities, resetContinuity);
  assert.equal(completion.recordId, 'JDEMO2-password-reset-failure-follow-up-next-day-4');
  assert.match(completion.knownAt, /^2026-07-03/);
  assert.equal(support(before.opportunities, callback)[0].recordId, 'JDEMO2-service-wait-time-callback-after-boundary-3');
  const superseded = find(after.withheld, callback);
  assert.equal(superseded.reason, 'supersededByEligibleEvidence');
  assert.equal(superseded.qualifications[0].qualifyingEvidence[0].sources[0].recordId,
    'JDEMO2-service-wait-time-callback-after-boundary-4');
  assert.deepEqual(support(before.opportunities, loginGuidance), support(after.opportunities, loginGuidance));
  assert.doesNotMatch(JSON.stringify(before), /JDEMO2-login-failure-july-boundary-4|JDEMO2-password-reset-failure-follow-up-next-day-4/);
});
