const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
const context = vm.createContext({ window: {} });
for (const file of ['data/journey-provenance-v2.js', 'journey-model-v2.js', 'journey-metrics-v2.js']) {
  vm.runInContext(read(file), context, { filename: file });
}
const { FEEDBACK_JOURNEY_PROVENANCE_V2: fixture, FEEDBACK_JOURNEY_MODEL_V2: { project },
  FEEDBACK_JOURNEY_METRICS_V2: { measure } } = context.window;
const dates = (startDate, endDate) => ({ period: { startDate, endDate } });
const current = dates('2026-07-03', '2026-09-30');
const prior = dates('2026-04-04', '2026-07-02');
const allProjection = project(fixture);
const currentProjection = project(fixture, current);
const priorProjection = project(fixture, prior);
const all = measure(allProjection);
const latest = measure(currentProjection);
const historical = measure(priorProjection);
const sparse = measure(project(fixture, dates('2026-08-06', '2026-08-07')));
const nameOf = key => `journey-${key}`;
const journey = (view, key) => view.journeys.find(row => row.journeyId === nameOf(key) || row.definition?.journeyId === nameOf(key));
const login = journey(latest, 'login-failure');
const card = journey(latest, 'card-decline');
const rowsFor = (view, key) => Array.from(journey(view, key).episodes).flatMap(row => row.interactions);
const rawEpisode = (key, suffix) => fixture.episodes.find(row => row.episodeId === `JCASE2-${key}-${suffix}`);
const collect = (view, f) => view.journeys.reduce((sum, row) => sum + (f(row) ?? 0), 0);
const numerator = unit => [...unit.membership.numerator.memberIds];
const denominator = unit => [...unit.membership.denominator.memberIds];
const asSet = xs => new Set(xs);
const ownValue = metric => typeof metric.value === 'number';
const rowsMatching = (projection, key, stage) => rowsFor(projection, key).filter(row => !stage || row.stageId === stage);
const metricRange = (projection, key, stage, field, included) => rowsMatching(projection, key, stage)
  .filter(row => included.includes(row[field])).map(row => row.interactionId);

test('metrics preserve the approved current and comparison populations, independently scoped', () => {
  assert.deepEqual([latest.population.episodes.value, latest.population.interactions.value], [70, 260]);
  assert.deepEqual([historical.population.episodes.value, historical.population.interactions.value], [50, 190]);
  assert.deepEqual([all.population.episodes.value, all.population.interactions.value], [120, 454]);
  assert.deepEqual(Array.from(latest.journeys, row => [row.population.episodes.value, row.population.interactions.value]),
    [[14, 53], [14, 53], [15, 53], [14, 53], [13, 48]]);
  assert.equal(latest.effectiveCutoff, '2026-09-30T23:59:59.000Z');
  assert.equal(historical.effectiveCutoff, '2026-07-02T23:59:59.999Z');
  const earlier = new Set(numerator(historical.population.episodes));
  assert.ok(numerator(latest.population.episodes).every(id => !earlier.has(id)));
  assert.throws(() => measure(fixture), /version 1 projection/);
});

test('sentiment totals, valid shares, and signed index reconcile to exact observations', () => {
  for (const [label, expected] of Object.entries({ positive: 78, neutral: 199, negative: 153 })) {
    assert.equal(collect(all, row => row.sentiment.buckets[label].count.value), expected);
  }
  assert.equal(collect(all, row => row.sentiment.missing.value), 24);
  assert.equal(collect(all, row => row.sentiment.valid.value), 430);
  const solve = login.stages[2];
  const field = solve.sentimentIndex;
  assert.equal(field.value, (1 - 3) / 7);
  assert.equal(field.displayQualification.status, 'qualified');
  const rawStages = rowsFor(currentProjection, 'login-failure').filter(row => row.stageId === 'login-failure-s3');
  const valid = rawStages.filter(row => ['positive', 'negative', 'neutral'].includes(row.sentiment));
  const negative = rawStages.filter(row => row.sentiment === 'negative');
  assert.deepEqual(denominator(field), valid.map(row => row.interactionId));
  assert.deepEqual([...field.membership.components.negative.memberIds], negative.map(row => row.interactionId));
  assert.deepEqual([...field.membership.components.negative.evidenceRecordIds], negative.flatMap(row => row.evidenceRefs.map(ref => ref.recordId)));
  assert.equal(solve.sentiment.buckets.negative.share.value, 3 / 7);
  assert.equal(solve.sentiment.buckets.positive.share.value + solve.sentiment.buckets.neutral.share.value
    + solve.sentiment.buckets.negative.share.value, 1);
});

test('valid zero index, unavailable index, and limited display coverage have distinct semantics', () => {
  const limited = journey(latest, 'password-reset-failure').stages[1].sentimentIndex;
  assert.equal(limited.value, 0);
  assert.equal(limited.availability, 'available');
  assert.equal(limited.displayQualification.status, 'insufficientCoverage');
  assert.ok(denominator(limited).length > 0);
  assert.equal(login.stages[0].sentimentIndex.value, 0);
  assert.equal(login.stages[0].sentimentIndex.displayQualification.status, 'qualified');
  const empty = sparse.journeys[0].stages[0].sentimentIndex;
  assert.equal(empty.availability, 'unavailable');
  assert.equal(empty.unavailabilityReason, 'emptyPopulation');
  assert.equal(ownValue(empty), false);
  assert.equal(sparse.journeys.at(-1).unclassifiedStage.sentiment.buckets.neutral.share.unavailabilityReason, 'zeroDenominator');
});

test('effort and independent priority counts, shares, and concentration reconcile across all stages', () => {
  for (const [field, expected] of [['effort', [170, 199, 61, 24]], ['priority', [121, 208, 101, 24]]]) {
    const result = ['low', 'medium', 'high'].map(label => collect(all, row => row[field].buckets[label].count.value));
    result.push(collect(all, row => row[field].missing.value));
    assert.deepEqual(result, expected);
  }
  for (const key of ['login-failure', 'card-decline', 'password-reset-failure', 'transfer-recipient-setup-failure', 'service-wait-time']) {
    const item = journey(latest, key);
    const high = metricRange(currentProjection, key, undefined, 'effort', ['high']);
    const valid = metricRange(currentProjection, key, undefined, 'effort', ['low', 'medium', 'high']);
    assert.deepEqual(denominator(item.highEffortShare), valid);
    assert.deepEqual(numerator(item.highEffortShare), high);
    assert.equal(item.highEffortShare.value, high.length / valid.length);
    const stages = [...item.stages, item.unclassifiedStage];
    assert.deepEqual(asSet(stages.flatMap(stage => numerator(stage.highEffortConcentration))), asSet(high));
    assert.equal(stages.reduce((sum, stage) => sum + numerator(stage.highEffortConcentration).length, 0), high.length);
    assert.ok(Math.abs(stages.reduce((sum, stage) => sum + stage.highEffortConcentration.value, 0) - 1) < 1e-12);
    for (const stage of stages) assert.deepEqual(denominator(stage.highEffortConcentration), high);
  }
  assert.equal(sparse.journeys.at(-1).stages[1].highEffortConcentration.unavailabilityReason, 'noHighEffort');
  const priority = card.stages[1].highPriorityShare;
  assert.deepEqual(numerator(priority), metricRange(currentProjection, 'card-decline', 'card-decline-s2', 'priority', ['high']));
});

test('observed unfavorable episode measures deduplicate and exclude uncertain nonmatches', () => {
  const records = journey(currentProjection, 'login-failure').episodes;
  for (const [field, label, result] of [
    ['effort', 'high', login.episodeExperience.highEffort],
    ['sentiment', 'negative', login.episodeExperience.negativeSentiment],
    ['priority', 'high', login.episodeExperience.highPriority],
  ]) {
    const hits = records.filter(row => row.interactions.some(item => item[field] === label)).map(row => row.episodeId);
    const cohort = records.filter(row => hits.includes(row.episodeId) || (row.coverage.capture.path === 'complete'
      && row.interactions.length > 0 && row.interactions.every(item => item[field] !== undefined))).map(row => row.episodeId);
    assert.deepEqual(numerator(result.count), Array.from(hits));
    assert.deepEqual(denominator(result.share), Array.from(cohort));
    assert.equal(result.share.value, hits.length / cohort.length);
    assert.equal(new Set(numerator(result.share)).size, numerator(result.share).length);
  }
});

test('leading friction uses independent rankings, competition ranks, and reference order for ties', () => {
  const rankings = card.frictionRankings;
  assert.deepEqual(Array.from(rankings.highEffortCount, row => [row.stageId, row.rank, row.metric.value]),
    [['card-decline-s5', 1, 2], ['card-decline-s2', 2, 1], ['card-decline-s3', 2, 1], ['card-decline-s1', 4, 0], ['card-decline-s4', 4, 0]]);
  assert.equal(rankings.negativeSentimentCount[0].stageId, 'card-decline-s2');
  assert.equal(rankings.negativeSentimentCount[0].metric.value, 16);
  assert.deepEqual([...rankings.highEffortCount[0].metric.membership.numerator.interactionIds],
    metricRange(currentProjection, 'card-decline', 'card-decline-s5', 'effort', ['high']));
  assert.equal(Object.keys(rankings).length, 5);
});

test('recorded reach counts episodes once and stage completion uses only explicit milestones', () => {
  const episodes = journey(currentProjection, 'login-failure').episodes;
  const stage = login.stages[4];
  const visits = rowsFor(currentProjection, 'login-failure').filter(row => row.stageId === 'login-failure-s5');
  const reached = episodes.filter(row => visits.some(observation => observation.episodeId === row.episodeId)).map(row => row.episodeId);
  assert.deepEqual(numerator(stage.recordedReach), Array.from(reached));
  assert.deepEqual(denominator(stage.recordedReach), Array.from(episodes, row => row.episodeId));
  assert.equal(stage.recordedReach.value, reached.length / 14);
  assert.deepEqual([...stage.recordedReach.membership.numerator.interactionIds], Array.from(visits, row => row.interactionId));
  const milestones = visits.filter(row => row.stageMilestone?.value === 'stageCompleted');
  assert.deepEqual([...stage.completion.completed.membership.numerator.evidenceRecordIds],
    Array.from(milestones.flatMap(row => row.stageMilestone.evidenceRefs), ref => ref.recordId));
  assert.equal(stage.completion.unknown.value, reached.length - new Set(milestones.map(row => row.episodeId)).size);
  assert.equal(stage.completion.share.unavailabilityReason, 'insufficientCompletionStatus');
  assert.equal(login.stages[0].completion.share.unavailabilityReason, 'noCompletionCriterion');
  assert.equal(stage.completion.noncompleted.unavailabilityReason, 'explicitNoncompletionUnsupported');
  const narrow = measure(project(fixture, dates('2026-04-05', '2026-04-05'))).journeys[0].stages[4].completion;
  assert.equal(narrow.share.value, 1);
  assert.equal(denominator(narrow.share).length, 1);
});

test('actual paths retain repeats, backward transitions, unclassified nodes and gaps', () => {
  const paths = journey(all, 'login-failure').paths;
  const repeated = paths.paths.find(row => row.episodeId.endsWith('-repeat-rejection'));
  assert.deepEqual(Array.from(repeated.visits, row => Number(row.stageId.at(-1))), [1, 2, 3, 2, 3, 5]);
  assert.deepEqual(Array.from(repeated.visits, row => row.repeated), [false, false, false, true, true, false]);
  assert.ok(repeated.transitions.some(row => row.backward && row.fromStageId.endsWith('-s3') && row.toStageId.endsWith('-s2')));
  const incomplete = paths.paths.find(row => row.episodeId.endsWith('-unknown-last-event'));
  assert.deepEqual(Array.from(incomplete.visits, row => row.sequence), [1, 2, 4]);
  assert.equal(incomplete.visits.at(-1).classification, 'unclassified');
  assert.equal(incomplete.transitions.length, 1);
  assert.equal(incomplete.coverage, 'partial');
  assert.equal(paths.patterns.reduce((sum, row) => sum + row.count.value, 0), 24);
  assert.ok(paths.transitionCount.excluded.calculation.some(row => row.reasons.includes('sequenceGap')));
});

test('channel changes use known consecutive endpoints and preserve exact pair evidence', () => {
  const key = 'login-failure';
  const episodes = journey(currentProjection, key).episodes;
  const expected = [];
  let eligible = 0;
  for (const episode of episodes) {
    let previous;
    for (const row of episode.interactions) {
      if (previous && row.sequence === previous.sequence + 1 && previous.touchpoint && row.touchpoint) {
        eligible++;
        if (previous.touchpoint !== row.touchpoint) expected.push([previous.interactionId, row.interactionId]);
      }
      previous = row;
    }
  }
  assert.equal(login.channelChanges.knownAdjacentPairs.value, eligible);
  assert.equal(login.channelChanges.count.value, expected.length);
  assert.deepEqual(Array.from(login.channelChanges.changes, row => [row.originInteractionId, row.destinationInteractionId]), expected);
  assert.ok(login.channelChanges.count.excluded.calculation.some(row => row.reasons.includes('sequenceGap')));
  const pair = login.channelChanges.changes[0];
  assert.equal(pair.evidenceRecordIds.length, 2);
  assert.ok([...pair.evidenceRecordIds].every(id => login.channelChanges.count.membership.numerator.evidenceRecordIds.includes(id)));
});

test('assisted contacts and repeats reconcile independently using explicit contact IDs and applicable coverage', () => {
  const contactRows = fixture.interactions.filter(row => row.assistedContactId);
  assert.equal(collect(all, row => row.assistance.assistedInteractions.value), contactRows.length);
  assert.equal(collect(all, row => row.assistance.distinctContacts.value),
    new Set(contactRows.map(row => row.assistedContactId)).size);
  assert.equal(collect(all, row => row.assistance.distinctContacts.value), 74);
  assert.equal(collect(all, row => row.assistance.multipleInteractionContacts.value), 31);
  for (const [key, result] of [['login-failure', login], ['card-decline', card]]) {
    const rows = journey(currentProjection, key).episodes;
    const byEpisode = new Map(rows.map(episode => [episode.episodeId,
      [...new Set(episode.interactions.map(row => row.assistedContactId).filter(Boolean))]]));
    const hits = rows.filter(row => byEpisode.get(row.episodeId).length > 1).map(row => row.episodeId);
    assert.deepEqual(numerator(result.assistance.additionalContacts), [...byEpisode.values()].flatMap(contactIds => contactIds.slice(1)));
    assert.deepEqual(numerator(result.assistance.repeatContactEpisodes), Array.from(hits));
    const complete = rows.filter(row => row.coverage.capture.assistedContacts === 'complete');
    assert.deepEqual(denominator(result.assistance.assistedEpisodeShare), Array.from(complete, row => row.episodeId));
    assert.deepEqual(denominator(result.assistance.repeatContactEpisodeShare),
      Array.from(complete.filter(row => byEpisode.get(row.episodeId).length), row => row.episodeId));
  }
});

test('attempts use explicit episode, task and ordinal keys, including only recorded repeats', () => {
  assert.equal(collect(all, row => row.attempts.recorded.value), 131);
  const independent = fixture.interactions.filter(row => row.attempt);
  assert.equal(collect(all, row => row.attempts.repeated.value), independent.filter(row => row.attempt.ordinal > 1).length);
  const examples = journey(all, 'login-failure').attempts.attempts.filter(row => row.episodeId.endsWith('-unknown-last-event'));
  assert.deepEqual(Array.from(examples, row => row.ordinal), [1, 3]);
  assert.equal(examples.length, 2);
  assert.ok(numerator(journey(all, 'login-failure').attempts.repeated).includes(examples[1].attemptId));
  const wait = journey(all, 'service-wait-time').attempts;
  assert.equal(wait.recorded.unavailabilityReason, 'unsupported');
  assert.equal(wait.repeatAttemptEpisodeShare.unavailabilityReason, 'unsupported');
});

test('explicit handoffs reconcile to authored routing, including same-channel and withheld targets', () => {
  const authored = fixture.interactions.filter(row => row.handoff);
  assert.equal(collect(all, row => row.handoffs.recorded.value), 7);
  assert.equal(collect(all, row => row.handoffs.sameChannel.value), 3);
  assert.equal(collect(all, row => row.handoffs.crossChannel.value), 4);
  assert.deepEqual(asSet(all.journeys.flatMap(row => numerator(row.handoffs.recorded))), asSet(authored.map(row => row.handoff.handoffId)));
  const anchor = authored.find(row => row.episodeId.endsWith('-phone-transfer'));
  const gated = measure(project(fixture, { journeyIds: [nameOf('login-failure')], reportingCutoff: anchor.knownAt }));
  const event = gated.journeys[0].handoffs.events.find(row => row.handoffId === anchor.handoff.handoffId);
  assert.equal(event.targetInteractionId, undefined);
  assert.equal(event.targetAvailability, 'unavailableAtCutoff');
  assert.ok(!gated.journeys[0].handoffs.recorded.membership.numerator.interactionIds.includes(anchor.handoff.targetInteractionId));
  assert.deepEqual([...event.evidenceRecordIds], Array.from(anchor.handoff.evidenceRefs, ref => ref.recordId));
});

test('independent outcome census, closures, abandonment, and workaround denominators reconcile', () => {
  const expected = {
    objectiveCompletion: { achieved: 71, partiallyAchieved: 4, notAchieved: 27, unknown: 2, unrecorded: 16 },
    issueResolution: { resolved: 49, unresolved: 51, unknown: 7, unrecorded: 13 },
    closureState: { closed: 91, open: 24, unknown: 0, unrecorded: 5 },
    exitDisposition: { completed: 70, abandoned: 16, endedUnresolved: 3, referredOut: 2, other: 0, unknown: 5, unrecorded: 24 },
    workaroundUse: { used: 24, notUsed: 4, unknown: 0, unrecorded: 92 },
  };
  for (const [dimension, buckets] of Object.entries(expected)) {
    for (const [value, count] of Object.entries(buckets)) {
      assert.equal(collect(all, row => row.outcomes[dimension].buckets[value]?.count.value ?? row.outcomes[dimension].availability[value].value), count);
    }
  }
  assert.equal(collect(all, row => row.outcomes.closureState.openThroughReportingCutoff.value), 2);
  const cardOutcomes = journey(all, 'card-decline').outcomes;
  assert.equal(cardOutcomes.workaroundUse.buckets.used.share.value, 10 / 12);
  assert.equal(cardOutcomes.exitDisposition.buckets.abandoned.share.value, 2 / 18);
  assert.ok(cardOutcomes.exitDisposition.buckets.abandoned.share.excluded.calculation.some(row => row.reasons.includes('episodeOpen')));
  const known = journey(allProjection, 'card-decline').episodes.filter(row => row.outcomes.workaroundUse.status === 'known');
  assert.deepEqual(denominator(cardOutcomes.workaroundUse.buckets.used.share), Array.from(known, row => row.episodeId));
});

test('outcome intersections independently join exact assertions for both dimensions', () => {
  const projected = journey(allProjection, 'card-decline').episodes;
  const measure = journey(all, 'card-decline').outcomeIntersections.objectiveAchievedIssueUnresolved;
  const both = projected.filter(row => row.outcomes.objectiveCompletion.status === 'known'
    && row.outcomes.issueResolution.status === 'known');
  const matches = both.filter(row => row.outcomes.objectiveCompletion.value === 'achieved' && row.outcomes.issueResolution.value === 'unresolved');
  assert.deepEqual(numerator(measure), Array.from(matches, row => row.episodeId));
  assert.deepEqual(denominator(measure), Array.from(both, row => row.episodeId));
  const assertionIds = matches.flatMap(row => [...row.outcomes.objectiveCompletion.assertionIds, ...row.outcomes.issueResolution.assertionIds]);
  const knownAssertions = matches.flatMap(row => row.outcomeAssertions.filter(assertion => assertionIds.includes(assertion.assertionId)));
  assert.deepEqual(asSet(measure.membership.numerator.assertionIds), asSet(assertionIds));
  assert.deepEqual(asSet(measure.membership.numerator.evidenceRecordIds),
    asSet(knownAssertions.flatMap(row => row.evidenceRefs.map(ref => ref.recordId))));
  assert.equal(Object.keys(journey(all, 'card-decline').outcomeIntersections).length, 7);
  assert.ok(numerator(measure).includes('JCASE2-card-decline-cash-at-market'));
});

test('conflicting issue outcomes stay outside resolution, intersections, and elapsed-time denominators', () => {
  const source = structuredClone(fixture);
  const target = source.episodes.find(row => row.episodeId.endsWith('-cash-at-market'));
  const rows = source.interactions.filter(row => row.episodeId === target.episodeId);
  const [, older, current] = rows;
  older.occurredAt = current.occurredAt;
  older.knownAt = current.knownAt;
  target.outcomeAssertions.push({ assertionId: 'metrics-conflict-resolution', dimension: 'issueResolution', value: 'resolved',
    interactionId: older.interactionId, occurredAt: older.occurredAt, knownAt: older.knownAt, evidenceRefs: older.evidenceRefs });
  const measured = measure(project(source, { journeyIds: [nameOf('card-decline')] })).journeys[0];
  assert.ok(numerator(measured.outcomes.issueResolution.availability.conflicting).includes(target.episodeId));
  assert.ok(!denominator(measured.outcomes.issueResolution.buckets.resolved.share).includes(target.episodeId));
  assert.ok(!denominator(measured.outcomeIntersections.objectiveAchievedIssueUnresolved).includes(target.episodeId));
  assert.ok(!denominator(measured.timeToResolution.median).includes(target.episodeId));
  assert.ok(measured.timeToResolution.median.excluded.calculation.some(row => row.id === target.episodeId
    && row.reasons.includes('issueResolution:conflicting')));
});

test('elapsed time uses evidenced start and current resolution, excluding untimed and reopened unresolved cases', () => {
  assert.equal(login.timeToResolution.median.value, 8 * 60_000);
  assert.equal(card.timeToResolution.median.value, 3 * 60_000);
  const known = journey(currentProjection, 'login-failure').episodes.filter(row => row.outcomes.issueResolution.value === 'resolved');
  assert.equal(login.timeToResolution.knownResolvedEpisodes.value, known.length);
  const timed = known.filter(row => row.startedAt
    && row.outcomeAssertions.some(assertion => row.outcomes.issueResolution.assertionIds.includes(assertion.assertionId) && assertion.occurredAt));
  assert.deepEqual(denominator(login.timeToResolution.median), Array.from(timed, row => row.episodeId));
  for (const row of login.timeToResolution.durations) {
    assert.equal(row.elapsedMilliseconds, Date.parse(row.resolutionAt) - Date.parse(row.startAt));
    assert.ok(row.resolutionAssertionId && row.startInteractionIds.length && row.evidenceRecordIds.length);
  }
  assert.ok(login.timeToResolution.median.excluded.calculation.some(row => row.reasons.includes('missingEpisodeStartTimestamp')));
  const reopened = rawEpisode('login-failure', 'reopened-access');
  assert.ok(!denominator(login.timeToResolution.median).includes(reopened.episodeId));
  const before = measure(project(fixture, { journeyIds: [nameOf('login-failure')], reportingCutoff: '2026-09-13T00:00:00Z' }));
  assert.ok(numerator(before.journeys[0].outcomes.issueResolution.buckets.resolved.count).includes(reopened.episodeId));
});

test('member expression coverage uses exact passages and does not infer emotion from sentiment', () => {
  const expressions = login.memberExpressions;
  const emotion = expressions.expressions.emotion;
  assert.equal(emotion.count.value, 1);
  assert.equal(emotion.statements[0].evidenceRefs[0].span.quote, 'I was frustrated');
  const statement = emotion.statements[0];
  const record = currentProjection.evidenceRecords.find(row => row.recordId === statement.evidenceRefs[0].recordId);
  const { start, end, quote } = statement.evidenceRefs[0].span;
  assert.equal(record.text.slice(start, end), quote);
  assert.ok(numerator(emotion.interactionCoverage).includes(statement.interactionId));
  assert.ok(emotion.count.value < login.sentiment.buckets.negative.count.value);
  assert.deepEqual(numerator(expressions.objectives.count), [
    'support-return', 'brief-block', 'phone-transfer', 'unknown-last-event', 'joint-access',
    'separate-task', 'bookmark', 'device-check', 'frustrated-access', 'fall-back-balance', 'last-day-follow-up',
  ].map(key => `JCASE2-login-failure-${key}`));
  assert.equal(expressions.actions.count.value, 30);
  assert.equal(journey(all, 'login-failure').memberExpressions.episodeExpectations.count.value, 1);
});

test('historical metrics omit later recoveries, withheld expressions, and post-cutoff diagnostics', () => {
  const source = structuredClone(fixture);
  const loginEpisode = rawEpisode('login-failure', 'july-boundary');
  const late = source.interactions.filter(row => row.episodeId === loginEpisode.episodeId).at(-1);
  const lateRecord = source.evidenceRecords.find(row => row.recordId === late.evidenceRefs[0].recordId);
  late.expressions = [{ kind: 'thought', summary: 'Future marker in a later interaction',
    evidenceRefs: [{ ...late.evidenceRefs[0], span: { start: 0, end: lateRecord.text.length, quote: lateRecord.text } }] }];
  const early = measure(project(source, prior));
  const earlyLogin = journey(early, 'login-failure');
  assert.ok(!numerator(earlyLogin.outcomes.issueResolution.buckets.resolved.count).includes(loginEpisode.episodeId));
  assert.ok(!earlyLogin.memberExpressions.expressions.thought.statements.some(row => row.summary.includes('Future marker')));
  const reset = rawEpisode('password-reset-failure', 'follow-up-next-day');
  assert.ok(!numerator(journey(early, 'password-reset-failure').outcomes.issueResolution.buckets.resolved.count).includes(reset.episodeId));
  const diagnostic = source.evidenceRecords.find(row => row.episodeId.endsWith('-diagnostic-delay') && row.sourceType === 'syntheticDiagnostic');
  const cutoff = new Date(Date.parse(diagnostic.knownAt) - 1).toISOString();
  const diagnosticView = measure(project(source, { journeyIds: [nameOf('password-reset-failure')], reportingCutoff: cutoff }));
  assert.ok(!diagnosticView.population.evidenceRecords.membership.numerator.evidenceRecordIds.includes(diagnostic.recordId));
  assert.ok(diagnosticView.population.evidenceRecords.excluded.projection.evidenceRecords.some(row => row.evidenceRecordId === diagnostic.recordId));
});

test('every metric membership resolves only to eligible episode, interaction, and evidence identifiers', () => {
  const eligibleEpisodes = new Set(priorProjection.evidence.membership.eligible.episodeIds);
  const eligibleRows = new Set(priorProjection.evidence.membership.eligible.interactionIds);
  const eligibleRecords = new Set(priorProjection.evidenceRecords.map(row => row.recordId));
  const eligibleAssertions = new Set(priorProjection.journeys.flatMap(row => row.episodes)
    .flatMap(row => row.outcomeAssertions.map(assertion => assertion.assertionId)));
  const seen = new Set();
  function check(object) {
    if (!object || typeof object !== 'object' || seen.has(object)) return;
    seen.add(object);
    if (object.metricId) {
      assert.equal(object.datasetNamespace, 'journey.v2');
      assert.equal(object.ruleVersion, 1);
      assert.equal(object.ruleId, `journey.v2.metric.${object.metricId}`);
      if (object.availability === 'available') assert.ok(Number.isFinite(object.value));
      else assert.ok(object.unavailabilityReason && !ownValue(object));
      const { components, ...sets } = object.membership;
      for (const set of [...Object.values(sets), ...Object.values(components ?? {})]) {
        assert.ok(set.episodeIds.every(id => eligibleEpisodes.has(id)));
        assert.ok(set.interactionIds.every(id => eligibleRows.has(id)));
        assert.ok(set.evidenceRecordIds.every(id => eligibleRecords.has(id)));
        assert.ok(set.assertionIds.every(id => eligibleAssertions.has(id)));
      }
    } else for (const value of Object.values(object)) check(value);
  }
  check(historical);
  assert.ok(seen.size > 100);
});

test('empty and sparse results are deterministic and isolated from projection, fixture, and runtime', () => {
  const empty = measure(project(fixture, dates('2026-04-01', '2026-04-03')));
  assert.equal(empty.population.episodes.value, 0);
  assert.equal(empty.population.episodes.populationAvailability, 'empty');
  assert.equal(empty.journeys[0].assistance.assistedEpisodeShare.unavailabilityReason, 'emptyPopulation');
  assert.equal(sparse.counts.interactionCount, 2);
  const fixtureBefore = JSON.stringify(fixture);
  const projectionBefore = JSON.stringify(priorProjection);
  const a = measure(priorProjection);
  const b = measure(priorProjection);
  assert.deepEqual(a, b);
  a.period.endDate = 'changed output';
  a.journeys[0].stages[0].sentimentIndex.displayQualification.status = 'changed output';
  assert.equal(JSON.stringify(priorProjection), projectionBefore);
  assert.equal(JSON.stringify(fixture), fixtureBefore);
  assert.doesNotMatch(read('index.html') + read('demo.js'), /journey-metrics-v2|FEEDBACK_JOURNEY_METRICS_V2/);
  assert.doesNotMatch(read('journey-metrics-v2.js'), /\b(?:fetch|XMLHttpRequest|WebSocket|EventSource|sendBeacon|localStorage|sessionStorage|indexedDB|document|Math\.random|Date\.now)\b\s*(?:\(|\.)/);
});

test('unclassified high-effort evidence enters the concentration denominator exactly once', () => {
  const source = structuredClone(fixture);
  const row = source.interactions.find(item => item.episodeId.endsWith('-unknown-last-event') && item.stageId === undefined);
  row.effort = 'high';
  const view = measure(project(source, { ...current, journeyIds: [nameOf('login-failure')] })).journeys[0];
  assert.deepEqual(numerator(view.unclassifiedStage.highEffortConcentration), [row.interactionId]);
  assert.equal(view.unclassifiedStage.highEffortConcentration.value, 1 / 9);
  assert.ok(view.stages.every(stage => !numerator(stage.highEffortConcentration).includes(row.interactionId)));
  const retry = view.frictionObservations.find(item => item.stageId === 'login-failure-s3');
  assert.equal(retry.observationCount, 4);
  assert.equal(retry.journeyHighEffortCount, 9);
});

test('resolution without an explicit resolution timestamp remains resolved and is excluded from time', () => {
  const source = structuredClone(fixture);
  const episode = source.episodes.find(row => row.episodeId === 'JCASE2-login-failure-payment-check');
  delete episode.outcomeAssertions.find(row => row.dimension === 'issueResolution').occurredAt;
  const result = measure(project(source, { ...dates('2026-04-05', '2026-04-05'), journeyIds: [nameOf('login-failure')] })).journeys[0];
  assert.equal(result.outcomes.issueResolution.buckets.resolved.count.value, 1);
  assert.equal(result.timeToResolution.median.unavailabilityReason, 'missingTimestamps');
  assert.deepEqual(denominator(result.timeToResolution.median), []);
  assert.ok(result.timeToResolution.median.excluded.calculation.some(row => row.reasons.includes('missingResolutionTimestamp')));
});
