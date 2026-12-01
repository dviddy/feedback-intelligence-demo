const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { createHash } = require('node:crypto');

const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
const load = files => {
  const context = vm.createContext({ window: {} });
  for (const file of files) vm.runInContext(read(file), context, { filename: file });
  return context.window;
};
const v2Files = ['data/journey-provenance-v2.js', 'journey-model-v2.js'];
const loaded = load(v2Files);
const fixture = structuredClone(loaded.FEEDBACK_JOURNEY_PROVENANCE_V2);
const { validateFixture } = loaded.FEEDBACK_JOURNEY_MODEL_V2;
const { definitions, episodes, interactions, evidenceRecords } = fixture;
const episodeById = new Map(episodes.map(row => [row.episodeId, row]));
const evidenceById = new Map(evidenceRecords.map(row => [row.recordId, row]));
const episode = (painPoint, example) => episodeById.get(`JCASE2-${painPoint}-${example}`);
const rowsFor = row => interactions.filter(item => item.episodeId === row.episodeId);
const outcomesFor = row => Object.fromEntries(row.outcomeAssertions.map(item => [item.dimension, item.value]));
const selected = (start, end) => episodes.filter(row => row.feedbackDate >= start && row.feedbackDate <= end);
const { schemaVersion, datasetNamespace, fixtureCutoffAt } = fixture;
const isSupplemental = id => id.startsWith('JDEMO2-supplemental-');

test('V2 is deterministic, validates without mutation, and covers the five approved definitions', () => {
  const before = structuredClone(fixture);
  assert.equal(validateFixture(fixture), true);
  assert.deepEqual(fixture, before);
  assert.deepEqual(structuredClone(load(v2Files).FEEDBACK_JOURNEY_PROVENANCE_V2), fixture);
  assert.equal(schemaVersion, 2);
  assert.equal(datasetNamespace, 'journey.v2');
  assert.equal(definitions.length, 5);
  assert.equal(episodes.length, 120);
  assert.ok(interactions.length >= 400 && interactions.length <= 600);
  assert.ok(evidenceRecords.length >= interactions.length);
  const expected = [
    ['Login Failure', 'established'], ['Password Reset Failure', 'established'], ['Card Decline', 'established'],
    ['Transfer Recipient Setup Failure', 'emerging'], ['Service Wait Time', 'established'],
  ];
  assert.deepEqual(definitions.map(row => [row.name, row.classificationStatus]), expected);
  for (const definition of definitions) {
    assert.equal(definition.referenceStages.length, 5);
    assert.deepEqual(definition.qualification, {
      minEpisodes: 3, minObservedStages: 2, minValidLabelsPerStage: 3, minDistinctEpisodesPerSentimentStage: 2,
    });
    const count = episodes.filter(row => row.journeyId === definition.journeyId).length;
    assert.ok(count >= 20 && count <= 28);
  }
});

test('only definition discovery joins the main identities and V2 stays outside the runtime', () => {
  const legacy = load(['data/demo-data.js', 'data/journey-provenance.js']);
  const main = legacy.FEEDBACK_DEMO_DATA;
  const v1 = legacy.FEEDBACK_JOURNEY_PROVENANCE;
  assert.equal(main.records.length, 1200);
  assert.equal(v1.records.length, 150);
  assert.equal(new Set(v1.records.map(row => row.episodeId)).size, 30);
  assert.equal(v1.journeys.length, 5);
  const ids = new Set([...main.records, ...v1.records].map(row => row.id));
  assert.ok(evidenceRecords.every(row => !ids.has(row.recordId)));
  for (const definition of definitions) {
    const original = v1.journeys.find(row => row.painPointId === definition.painPointId);
    assert.equal(definition.mainExperienceId, `demo-${original.painPoint.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`);
    assert.ok(main.movement.some(row => row.name === definition.name));
    assert.deepEqual(definition.referenceStages.map(row => row.name), Array.from(original.stages, row => row.stageLabel));
  }
  const productionEntry = read('index.html') + read('demo.js') + read('presentation.js');
  assert.doesNotMatch(productionEntry, /journey-(?:provenance|model)-v2|FEEDBACK_JOURNEY_(?:MODEL|PROVENANCE)_V2/);
  const v2Source = v2Files.map(read).join('\n');
  assert.doesNotMatch(v2Source, /\b(?:fetch\s*\(|XMLHttpRequest|WebSocket|EventSource|sendBeacon|localStorage|sessionStorage|indexedDB)|BEGIN PRIVATE KEY|API_KEY/);
});

test('journey, episode, interaction, and evidence identifiers are unique and evidence remains episode-local', () => {
  for (const [rows, field] of [[definitions, 'journeyId'], [episodes, 'episodeId'],
    [interactions, 'interactionId'], [evidenceRecords, 'recordId']]) {
    assert.equal(new Set(rows.map(row => row[field])).size, rows.length);
  }
  assert.equal(new Set(evidenceRecords.map(row => row.text)).size, evidenceRecords.length);
  const scopes = [
    ...episodes.map(row => [row.episodeId, row.evidenceRefs]),
    ...episodes.flatMap(row => row.outcomeAssertions.map(assertion => [row.episodeId, assertion.evidenceRefs])),
    ...interactions.map(row => [row.episodeId, row.evidenceRefs]),
  ];
  for (const [id, references] of scopes) {
    assert.ok(references.length);
    for (const ref of references) {
      assert.equal(ref.datasetNamespace, datasetNamespace);
      assert.equal(evidenceById.get(ref.recordId).episodeId, id);
    }
  }
});

test('explicit member expressions and expectations cite exact passages', () => {
  const expressions = interactions.flatMap(row => row.expressions ?? []);
  assert.deepEqual(new Set(expressions.map(row => row.kind)), new Set(['emotion', 'expectation', 'thought', 'concern']));
  const statements = [...expressions, ...episodes.flatMap(row => row.expectations ?? [])];
  for (const statement of statements) {
    for (const ref of statement.evidenceRefs) {
      const source = evidenceById.get(ref.recordId);
      assert.equal(source.sourceType, 'syntheticFeedback');
      assert.equal(source.text.slice(ref.span.start, ref.span.end), ref.span.quote);
    }
  }
  const example = episode('login-failure', 'statement-by-phone');
  assert.equal(example.objective.summary, 'Obtain the March statement.');
  assert.equal(example.expectations[0].evidenceRefs[0].span.quote, 'I expected my saved login to work');
  assert.ok(expressions.some(row => row.kind === 'emotion' && row.evidenceRefs[0].span.quote === 'I was frustrated'));
});

test('observed paths skip, repeat, reverse, branch, and can exit before the final stage', () => {
  const repeated = rowsFor(episode('login-failure', 'repeat-rejection'));
  assert.deepEqual(repeated.map(row => Number(row.stageId.at(-1))), [1, 2, 3, 2, 3, 5]);
  const selfService = rowsFor(episode('login-failure', 'payment-check'));
  const assisted = rowsFor(episode('login-failure', 'statement-by-phone'));
  assert.equal(selfService[1].stageId, assisted[1].stageId);
  assert.notEqual(selfService[2].stageId, assisted[2].stageId);
  assert.equal(rowsFor(episode('transfer-recipient-setup-failure', 'chat-direct'))[0].touchpoint, 'Chat');
  const exit = episode('service-wait-time', 'left-queue');
  assert.equal(outcomesFor(exit).exitDisposition, 'abandoned');
  assert.equal(rowsFor(exit).at(-1).event.kind, 'queueAbandoned');
  assert.ok(rowsFor(exit).every(row => !row.stageId.endsWith('-s5')));
});

test('independent outcomes preserve completed objectives, partial objectives, unresolved issues, and workarounds', () => {
  const card = outcomesFor(episode('card-decline', 'cash-at-market'));
  assert.deepEqual(card, {
    objectiveCompletion: 'achieved', issueResolution: 'unresolved', closureState: 'closed',
    exitDisposition: 'completed', workaroundUse: 'used',
  });
  const transfer = outcomesFor(episode('transfer-recipient-setup-failure', 'separate-transfer-task'));
  assert.equal(transfer.objectiveCompletion, 'partiallyAchieved');
  assert.equal(transfer.issueResolution, 'resolved');
  assert.equal(outcomesFor(episode('login-failure', 'statement-by-phone')).issueResolution, 'unresolved');
  const open = episode('login-failure', 'access-only');
  assert.equal(outcomesFor(open).issueResolution, 'resolved');
  assert.equal(outcomesFor(open).objectiveCompletion, undefined);
  assert.equal(outcomesFor(open).closureState, 'open');
  assert.equal(outcomesFor(open).exitDisposition, undefined);
  assert.equal(open.closedAt, undefined);
  const unconfirmed = outcomesFor(episode('card-decline', 'do-not-retry'));
  assert.equal(unconfirmed.closureState, 'closed');
  assert.equal(unconfirmed.issueResolution, 'unknown');
});

test('open, reopened, unknown and unrecorded outcomes remain distinguishable', () => {
  const example = episode('login-failure', 'reopened-access');
  assert.deepEqual(example.outcomeAssertions.filter(row => row.dimension === 'closureState').map(row => row.value), ['closed', 'open']);
  assert.equal(outcomesFor(example).exitDisposition, 'unknown');
  assert.equal(example.closedAt, undefined);
  assert.equal(rowsFor(example).at(-1).event.kind, 'caseReopened');
  for (const definition of definitions) {
    assert.ok(episodes.some(row => row.journeyId === definition.journeyId
      && rowsFor(row).some(interaction => interaction.event?.kind === 'caseReopened')));
  }
  assert.equal(episode('service-wait-time', 'month-end-queue').observedThroughAt, fixtureCutoffAt);
  assert.equal(outcomesFor(episode('service-wait-time', 'month-end-queue')).closureState, 'open');
  assert.equal(episode('service-wait-time', 'no-confirmed-end').outcomeAssertions.length, 0);
  assert.equal(outcomesFor(episode('card-decline', 'interrupted-record')).objectiveCompletion, 'unknown');
});

test('dated cohorts cover both default periods and September, with uneven and sparse windows', () => {
  const current = selected('2026-07-03', '2026-09-30');
  const prior = selected('2026-04-04', '2026-07-02');
  const september = selected('2026-09-01', '2026-09-30');
  assert.equal(current.length + prior.length, 120);
  for (const definition of definitions) {
    for (const period of [current, prior, september]) {
      const cohort = period.filter(row => row.journeyId === definition.journeyId);
      assert.ok(cohort.length >= 3);
      const stages = rowsFor(cohort[0]).map(row => row.stageId).filter(Boolean);
      assert.ok(new Set(stages).size >= 2);
    }
  }
  const calendars = definitions.map(definition => episodes.filter(row => row.journeyId === definition.journeyId)
    .map(row => row.feedbackDate).join(','));
  assert.equal(new Set(calendars).size, 5);
  assert.equal(new Set(episodes.map(row => row.feedbackDate.slice(0, 7))).size, 6);
  assert.ok(selected('2026-08-06', '2026-08-07').length < 3);
  assert.ok(selected('2026-04-01', '2026-04-03').length === 0);
});

test('occurrence, known time, feedback date, and observation cutoff support boundary and late arrival cases', () => {
  const boundary = episode('login-failure', 'july-boundary');
  const rows = rowsFor(boundary);
  assert.equal(boundary.feedbackDate, '2026-07-02');
  assert.ok(rows[0].occurredAt < '2026-07-03T00:00:00Z');
  assert.ok(rows.at(-1).occurredAt >= '2026-07-03T00:00:00Z');
  assert.ok(rows.at(-1).knownAt > rows.at(-1).occurredAt);
  const late = episode('password-reset-failure', 'follow-up-next-day');
  const resolution = late.outcomeAssertions.find(row => row.value === 'resolved');
  assert.ok(resolution.occurredAt < '2026-07-03T00:00:00Z');
  assert.ok(resolution.knownAt >= '2026-07-03T00:00:00Z');
  assert.ok(interactions.every(row => Date.parse(row.knownAt) <= Date.parse(episodeById.get(row.episodeId).observedThroughAt)));
});

test('partial observation preserves missing times, labels and stages, and does not fill ordinal gaps', () => {
  const example = episode('login-failure', 'unknown-last-event');
  assert.equal(example.coverage.path, 'partial');
  const rows = rowsFor(example);
  assert.deepEqual(rows.map(row => row.sequence), [1, 2, 4]);
  assert.deepEqual(rows.flatMap(row => row.attempt ? [row.attempt.ordinal] : []), [1, 3]);
  for (const optional of ['occurredAt', 'touchpoint', 'stageId', 'sentiment', 'effort', 'priority']) {
    assert.equal(Object.hasOwn(rows.at(-1), optional), false);
  }
  assert.equal(outcomesFor(example).exitDisposition, undefined);
});

test('service event evidence distinguishes contact, repeat contact, channel change, handoff, and callback', () => {
  const sameChannel = rowsFor(episode('service-wait-time', 'department-transfer'));
  const source = sameChannel.find(row => row.handoff);
  const recipient = sameChannel.find(row => row.interactionId === source.handoff.targetInteractionId);
  assert.equal(source.handoff.fromTouchpoint, source.handoff.toTouchpoint);
  assert.equal(source.assistedContactId, recipient.assistedContactId);
  assert.match(evidenceById.get(source.handoff.evidenceRefs[0].recordId).text, /transferred my call/);
  const repeat = rowsFor(episode('service-wait-time', 'repeat-contact-open'));
  assert.equal(new Set(repeat.map(row => row.assistedContactId).filter(Boolean)).size, 2);
  assert.ok(repeat.some(row => row.touchpoint === 'Chat'));
  assert.ok(repeat.every(row => !row.handoff));
  const callback = rowsFor(episode('service-wait-time', 'callback-requested'));
  assert.ok(callback.some(row => row.event?.kind === 'callbackRequested'));
  assert.ok(callback.some(row => row.event?.kind === 'callbackCompleted' && row.assistedContactId));
  const login = rowsFor(episode('login-failure', 'phone-transfer'));
  assert.ok(login.some(row => row.handoff && row.handoff.evidenceRefs.length));
});

test('diagnostics retain their scope, and different journeys have different label and path distributions', () => {
  const resetRecords = episode('password-reset-failure', 'delivery-disagrees').evidenceRefs.map(ref => evidenceById.get(ref.recordId));
  assert.ok(resetRecords.some(record => record.sourceType === 'syntheticFeedback' && record.text.includes('never sent')));
  assert.ok(resetRecords.some(record => record.diagnosticStatus === 'verified' && record.text.includes('Inbox placement could not be confirmed')));
  assert.ok(evidenceRecords.some(record => record.diagnosticStatus === 'inconclusive'));
  for (const field of ['sentiment', 'effort', 'priority']) {
    const profiles = definitions.map(definition => {
      const rows = interactions.filter(row => episodeById.get(row.episodeId).journeyId === definition.journeyId);
      return [...new Set(rows.map(row => row[field]))].sort().map(value =>
        [value, rows.filter(row => row[field] === value).length]);
    });
    assert.equal(new Set(profiles.map(JSON.stringify)).size, 5);
  }
  const monthlyCounts = definitions.map(definition =>
    Array.from({ length: 6 }, (_, index) => episodes.filter(row =>
      row.journeyId === definition.journeyId && Number(row.feedbackDate.slice(5, 7)) === index + 4).length));
  assert.equal(new Set(monthlyCounts.map(JSON.stringify)).size, 5);
  const outcomeProfiles = definitions.map(definition => {
    const cohort = episodes.filter(row => row.journeyId === definition.journeyId);
    return ['objectiveCompletion', 'issueResolution', 'closureState', 'exitDisposition', 'workaroundUse'].map(dimension => {
      const values = cohort.map(row => outcomesFor(row)[dimension] ?? 'unrecorded');
      return [...new Set(values)].sort().map(value => [value, values.filter(item => item === value).length]);
    });
  });
  assert.equal(new Set(outcomeProfiles.map(JSON.stringify)).size, 5);
  const paths = definitions.map(definition => {
    const cohort = episodes.filter(row => row.journeyId === definition.journeyId);
    return new Set(cohort.map(row => rowsFor(row).map(event => event.stageId?.at(-1) ?? '?').join(','))).size;
  });
  assert.ok(paths.every(count => count >= 6));
  assert.ok(interactions.some(row => row.sentiment === 'positive' && row.effort === 'high'));
  assert.ok(interactions.some(row => row.sentiment === 'negative' && row.priority === 'low'));
  assert.ok(interactions.some(row => row.effort === 'low' && row.priority === 'high'));
});

const reject = (change, pattern) => {
  const invalid = structuredClone(fixture);
  change(invalid);
  assert.throws(() => validateFixture(invalid), pattern);
};

test('validator rejects identity, stage, relationship, and isolation violations', () => {
  for (const [key, field] of [['definitions', 'journeyId'], ['episodes', 'episodeId'],
    ['interactions', 'interactionId'], ['evidenceRecords', 'recordId']]) {
    reject(copy => { copy[key][1][field] = copy[key][0][field]; }, /duplicate/);
  }
  reject(copy => { copy.episodes[0].journeyId = 'journey-absent'; }, /unknown journey definition/);
  reject(copy => { copy.interactions[0].episodeId = 'JCASE2-absent'; }, /unknown interaction episode/);
  reject(copy => { copy.interactions[0].stageId = copy.definitions[1].referenceStages[0].stageId; }, /stage belongs/);
  reject(copy => { copy.interactions[0].mainRecordId = 'DEMO-0001'; }, /unrecognized field/);
  reject(copy => { copy.evidenceRecords[0].provenance = { kind: 'institution', fixtureVersion: copy.fixtureVersion }; }, /synthetic provenance/);
});

test('validator rejects contaminated evidence, tampered passages, omitted evidence, and unknown labels', () => {
  reject(copy => { copy.interactions[0].evidenceRefs[0].datasetNamespace = 'main'; }, /remain in journey.v2/);
  reject(copy => { copy.interactions[0].evidenceRefs[0].recordId = copy.episodes[1].evidenceRefs[0].recordId; }, /cross-episode/);
  reject(copy => { copy.interactions[0].evidenceRefs[0].recordId = 'JDEMO2-absent'; }, /unknown or cross-episode/);
  reject(copy => { copy.interactions.find(row => row.expressions).expressions[0].evidenceRefs[0].span.quote = 'Substituted text'; }, /exact source text/);
  reject(copy => { copy.episodes[0].outcomeAssertions[0].evidenceRefs = []; }, /required entries/);
  reject(copy => { copy.interactions[0].effort = 'very high'; }, /invalid enum/);
  reject(copy => { copy.episodes[0].coverage.path = 'estimated'; }, /invalid enum/);
});

test('validator rejects invalid calendar dates, inconsistent timing, and fabricated event links', () => {
  reject(copy => { copy.episodes[0].feedbackDate = '2026-04-31'; }, /invalid calendar/);
  reject(copy => { copy.interactions[0].knownAt = '2026-04-04T18:20:00-05:00'; }, /valid UTC timestamp/);
  reject(copy => { copy.interactions[0].occurredAt = '2026-04-04T19:00:00Z'; }, /permitted time interval/);
  reject(copy => { copy.episodes[0].observedThroughAt = '2026-10-01T00:00:00Z'; }, /permitted time interval/);
  reject(copy => { copy.interactions[1].sequence = copy.interactions[0].sequence; }, /duplicate interaction sequence/);
  reject(copy => { copy.interactions[2].occurredAt = copy.interactions[0].occurredAt; }, /out of sequence/);
  reject(copy => { copy.interactions.find(row => row.handoff).handoff.targetInteractionId = copy.interactions[0].interactionId; }, /handoff target/);
  reject(copy => {
    const handoff = copy.interactions.find(row => row.handoff);
    const source = copy.evidenceRecords.find(row => row.recordId === handoff.evidenceRefs[0].recordId);
    delete source.eventKind;
  }, /handoff requires explicit routing evidence/);
  reject(copy => {
    const milestone = copy.interactions.find(row => row.stageMilestone);
    milestone.stageId = copy.definitions[0].referenceStages[0].stageId;
  }, /stage with a completion criterion/);
  reject(copy => { copy.interactions.find(row => row.event?.kind === 'callbackRequested').event.kind = 'queueAbandoned'; }, /matching explicit evidence/);
  reject(copy => { copy.interactions.find(row => row.attempt?.ordinal === 2).attempt.ordinal = 5; }, /attempt gap/);
});

test('validator rejects contradictory outcomes and postdated evidence for an assertion', () => {
  reject(copy => { copy.episodes[0].closedAt = copy.episodes[0].startedAt; }, /closure must follow/);
  reject(copy => { copy.episodes[0].outcomeAssertions.find(row => row.dimension === 'closureState').value = 'open'; },
    /final exit disposition requires closed state/);
  reject(copy => {
    const row = copy.episodes.find(item => item.episodeId.endsWith('-reopened-access'));
    row.outcomeAssertions = row.outcomeAssertions.filter(item => item.value !== 'open');
  }, /reopen event needs a prior closure and explicit open assertion/);
  reject(copy => {
    const row = copy.episodes.find(item => item.episodeId.endsWith('-july-boundary'));
    row.outcomeAssertions[0].evidenceRefs.push(row.evidenceRefs.at(-1));
  }, /evidence unavailable at the assertion time/);
});

const projectV2 = (options, source = fixture) => structuredClone(loaded.FEEDBACK_JOURNEY_MODEL_V2.project(source, options));
const datePeriod = (startDate, endDate) => ({ startDate, endDate });
const defaultPeriod = datePeriod('2026-07-03', '2026-09-30');
const comparisonPeriod = datePeriod('2026-04-04', '2026-07-02');
const journeyIdFor = key => `journey-${key}`;
const projectedEpisode = (view, row) => view.journeys.flatMap(journey => journey.episodes)
  .find(item => item.episodeId === row.episodeId);
const size = view => [view.counts.episodeCount, view.counts.interactionCount];
const ids = view => view.evidence.membership.eligible;

test('projection is deterministic, detached, JSON-compatible, and preserves the validator entry point', () => {
  const before = structuredClone(fixture);
  const first = projectV2({ period: defaultPeriod });
  assert.deepEqual(fixture, before);
  const raw = loaded.FEEDBACK_JOURNEY_MODEL_V2.project(fixture, { period: defaultPeriod });
  raw.evidenceRecords[0].text = 'changed output';
  raw.journeys[0].definition.referenceStages[0].name = 'changed metadata';
  assert.deepEqual(fixture, before);
  assert.deepEqual(projectV2({ period: defaultPeriod }), first);
  assert.deepEqual(JSON.parse(JSON.stringify(first)), first);
  assert.equal(first.projectionVersion, 1);
  assert.equal(first.datasetNamespace, 'journey.v2');
  assert.equal(first.fixtureVersion, '2026.3');
  assert.equal(validateFixture(fixture), true);
});

test('projection rejects invalid scope, unknown definition selection, and malformed fixtures', () => {
  assert.throws(() => projectV2({ period: datePeriod('2026-09-31', '2026-10-01') }), /invalid calendar/);
  assert.throws(() => projectV2({ period: datePeriod('2026-09-02', '2026-09-01') }), /startDate must be on or before/);
  assert.throws(() => projectV2({ reportingCutoff: '2026-09-01T00:00:00+01:00' }), /valid UTC timestamp/);
  assert.throws(() => projectV2({ journeyIds: ['Login Failure'] }), /unknown journey definition/);
  const malformed = structuredClone(fixture);
  malformed.episodes.push(malformed.episodes[0]);
  assert.throws(() => projectV2({}, malformed), /duplicate episodeId/);
});

test('default and comparison date cohorts reconcile to the approved journey populations', () => {
  const current = projectV2({ period: defaultPeriod });
  const comparison = projectV2({ period: comparisonPeriod });
  assert.deepEqual(current.journeys.map(size), [[14, 53], [14, 53], [15, 53], [14, 53], [13, 48]]);
  assert.deepEqual(comparison.journeys.map(size), [[10, 39], [10, 39], [9, 32], [10, 38], [11, 42]]);
  assert.deepEqual(size(current), [70, 260]);
  assert.deepEqual(size(comparison), [50, 190]);
  const priorIds = new Set(ids(comparison).episodeIds);
  assert.ok(ids(current).episodeIds.every(id => !priorIds.has(id)));
  for (const view of [current, comparison]) {
    const selectedIds = ids(view).episodeIds;
    assert.equal(new Set(selectedIds).size, selectedIds.length);
    assert.equal(view.counts.evidenceRecordCount, view.evidenceRecords.length);
  }
});

test('All Data, September, empty and sparse date views have independent populations', () => {
  const all = projectV2();
  assert.deepEqual(size(all), [120, 454]);
  assert.equal(all.counts.evidenceRecordCount, 474);
  assert.equal(all.evidenceRecords.filter(row => !isSupplemental(row.recordId)).length, 454);
  assert.equal(all.counts.unclassifiedInteractionCount, 4);
  assert.equal(all.effectiveCutoff, '2026-09-30T23:59:59.000Z');
  assert.equal(all.period, null);
  const september = projectV2({ period: datePeriod('2026-09-01', '2026-09-30') });
  assert.deepEqual(size(september), [32, 119]);
  assert.deepEqual(september.journeys.map(size), [[7, 27], [6, 22], [6, 21], [7, 27], [6, 22]]);
  const empty = projectV2({ period: datePeriod('2026-04-01', '2026-04-03') });
  assert.deepEqual(size(empty), [0, 0]);
  assert.equal(empty.evidence.availability, 'empty');
  assert.equal(empty.counts.evidenceRecordCount, 0);
  assert.ok(empty.journeys.every(row => row.stages.every(stage => stage.coverage.sentiment.status === 'empty')));
  const sparse = projectV2({ period: datePeriod('2026-08-06', '2026-08-07') });
  assert.deepEqual(size(sparse), [1, 2]);
  assert.deepEqual(sparse.journeys.map(size), [[0, 0], [0, 0], [0, 0], [0, 0], [1, 2]]);
  assert.deepEqual(projectV2({ period: datePeriod('2026-04-01', '2026-04-03') }), empty);
});

test('definition selection deduplicates IDs and preserves fixture ordering and namespace isolation', () => {
  const login = journeyIdFor('login-failure');
  const cards = journeyIdFor('card-decline');
  const view = projectV2({ period: defaultPeriod, journeyIds: [cards, login, cards] });
  assert.equal(view.availableJourneyDefinitions.length, 5);
  assert.deepEqual(view.journeys.map(row => row.definition.journeyId), [login, cards]);
  assert.deepEqual(size(view), [29, 106]);
  assert.ok(view.evidenceRecords.every(row => row.datasetNamespace === 'journey.v2' && row.recordId.startsWith('JDEMO2-')));
  assert.ok(view.evidence.excluded.episodes.some(row => row.reasons.includes('journeyNotSelected')));
  assert.deepEqual(size(projectV2({ journeyIds: [] })), [0, 0]);
});

test('cohorts use inclusive feedback days, preserve earlier context, and omit outside-cohort interactions', () => {
  const specific = projectV2({ period: datePeriod('2026-04-05', '2026-04-05') });
  const member = episode('login-failure', 'payment-check');
  const row = projectedEpisode(specific, member);
  assert.equal(row.feedbackDate, '2026-04-05');
  assert.equal(row.interactions.length, 4);
  assert.ok(row.interactions.every(interaction => interaction.isEarlierContext));
  assert.equal(specific.effectiveCutoff, '2026-04-05T23:59:59.999Z');
  assert.equal(row.effectiveCutoff, '2026-04-05T14:00:00.000Z');
  const dayOfEarlierEvent = projectV2({ period: datePeriod('2026-04-04', '2026-04-04') });
  assert.equal(projectedEpisode(dayOfEarlierEvent, member), undefined);
  const truncated = projectV2({ period: datePeriod('2026-04-04', '2026-04-05'), reportingCutoff: '2026-04-04T23:59:59.999Z' });
  assert.ok(truncated.evidence.excluded.episodes.some(item => item.episodeId === member.episodeId && item.reasons.includes('feedbackAfterCutoff')));
});

test('cutoffs include the final millisecond and cannot extend beyond the fixture or episode', () => {
  const copy = structuredClone(fixture);
  const member = episode('login-failure', 'payment-check');
  const target = copy.episodes.find(row => row.episodeId === member.episodeId);
  const row = copy.interactions.filter(row => row.episodeId === target.episodeId).at(-1);
  const source = copy.evidenceRecords.find(record => record.recordId === row.evidenceRefs[0].recordId);
  const boundary = '2026-04-05T23:59:59.999Z';
  target.observedThroughAt = row.knownAt = source.knownAt = boundary;
  for (const assertion of target.outcomeAssertions) assertion.knownAt = boundary;
  const period = datePeriod('2026-04-05', '2026-04-05');
  assert.equal(projectedEpisode(projectV2({ period }, copy), member).interactions.at(-1).interactionId, row.interactionId);
  const before = projectV2({ period, reportingCutoff: '2026-04-05T23:59:59.998Z' }, copy);
  assert.equal(projectedEpisode(before, member).interactions.length, 3);
  assert.equal(projectV2({ reportingCutoff: '2027-01-01T00:00:00Z' }).effectiveCutoff, '2026-09-30T23:59:59.000Z');
});

test('July 2 login recovery and late June 30 reset evidence are withheld from the comparison', () => {
  const view = projectV2({ period: comparisonPeriod });
  const login = episode('login-failure', 'july-boundary');
  const reset = episode('password-reset-failure', 'follow-up-next-day');
  const loginRow = projectedEpisode(view, login);
  const resetRow = projectedEpisode(view, reset);
  for (const row of [loginRow, resetRow]) {
    assert.equal(row.interactions.length, 3);
    assert.equal(row.outcomes.closureState.value, 'open');
    assert.equal(row.outcomes.issueResolution.value, 'unresolved');
    assert.equal(row.outcomes.objectiveCompletion.status, 'unavailableAtCutoff');
    assert.equal(row.closedAt, undefined);
  }
  assert.ok(loginRow.evidence.excluded.interactions[0].reasons.includes('occurredAfterCutoff'));
  assert.ok(resetRow.evidence.excluded.interactions[0].reasons.includes('knownAfterCutoff'));
  assert.ok(!resetRow.evidence.excluded.interactions[0].reasons.includes('occurredAfterCutoff'));
  for (const member of [login, reset]) {
    const withheld = rowsFor(member).at(-1).evidenceRefs[0].recordId;
    const text = evidenceById.get(withheld).text;
    assert.ok(!view.evidenceRecords.some(record => record.recordId === withheld));
    assert.ok(!JSON.stringify(view).includes(text));
    const later = projectedEpisode(projectV2({ period: datePeriod('2026-04-04', '2026-07-03') }), member);
    assert.equal(later.feedbackDate, member.feedbackDate);
    assert.equal(later.outcomes.issueResolution.value, 'resolved');
    assert.ok(ids(later).evidenceRecordIds.includes(withheld));
    assert.equal(projectedEpisode(projectV2({ period: defaultPeriod }), member), undefined);
  }
});

test('episode paths preserve authored order, gap, skipped and repeated stages, and untimed evidence', () => {
  const all = projectV2();
  const repeated = projectedEpisode(all, episode('login-failure', 'repeat-rejection'));
  assert.deepEqual(repeated.interactions.map(row => Number(row.stageId.at(-1))), [1, 2, 3, 2, 3, 5]);
  const incomplete = projectedEpisode(all, episode('login-failure', 'unknown-last-event'));
  assert.deepEqual(incomplete.interactions.map(row => row.sequence), [1, 2, 4]);
  const unclassified = incomplete.interactions.at(-1);
  assert.equal(unclassified.occurredAt, undefined);
  assert.equal(unclassified.stageId, undefined);
  assert.equal(unclassified.isEarlierContext, undefined);
  assert.ok(incomplete.coverage.eventTimestamp.missingIds.includes(unclassified.interactionId));
  assert.equal(incomplete.coverage.capture.path, 'partial');
  const login = all.journeys[0];
  assert.deepEqual(login.definition.referenceStages.map(row => row.referenceOrder), [1, 2, 3, 4, 5]);
  assert.ok(login.definition.referenceStages[4].completionCriterion);
});

test('stage and unclassified populations reconcile, with exact valid-label and evidence membership', () => {
  const all = projectV2();
  for (const journey of all.journeys) {
    const rows = journey.episodes.flatMap(row => row.interactions);
    const stageViews = [...journey.stages, journey.unclassifiedStage];
    const memberships = stageViews.flatMap(stage => ids(stage).interactionIds);
    assert.equal(journey.counts.unclassifiedInteractionCount, journey.unclassifiedStage.counts.interactionCount);
    assert.equal(memberships.length, rows.length);
    assert.equal(new Set(memberships).size, rows.length);
    assert.deepEqual(new Set(memberships), new Set(ids(journey).interactionIds));

    for (const stage of stageViews) {
      const members = rows.filter(row => row.stageId === stage.stageId);
      assert.deepEqual(ids(stage).interactionIds, members.map(row => row.interactionId));
      const episodeIds = [...new Set(members.map(row => row.episodeId))];
      assert.deepEqual(ids(stage).episodeIds, episodeIds);
      assert.equal(stage.counts.episodeCount, episodeIds.length);
      assert.equal(stage.counts.interactionCount, members.length);
      assert.deepEqual(new Set(ids(stage).evidenceRecordIds), new Set(members.flatMap(row => [
        ...row.evidenceRefs, ...row.expressions.flatMap(expression => expression.evidenceRefs),
      ].map(ref => ref.recordId))));
      for (const label of ['sentiment', 'effort', 'priority']) {
        const coverage = stage.coverage[label];
        assert.equal(coverage.knownCount + coverage.missingCount, members.length);
        for (const [value, recorded] of Object.entries(coverage.validMembership)) {
          assert.deepEqual(recorded, members.filter(row => row[label] === value).map(row => row.interactionId));
        }
      }
    }
  }
});

test('display qualification retains thin evidence and distinguishes zero counts from unavailable fields', () => {
  const sparse = projectV2({ period: datePeriod('2026-08-06', '2026-08-07') });
  const service = sparse.journeys.at(-1);
  assert.equal(service.mapQualification.status, 'insufficientCoverage');
  assert.deepEqual(service.mapQualification.reasons.map(row => row.rule), ['eligibleEpisodes', 'observedReferenceStages']);
  assert.deepEqual(size(service), [1, 2]);
  const observed = service.stages.find(row => row.counts.interactionCount > 0);
  assert.equal(observed.sentimentQualification.status, 'insufficientCoverage');
  assert.equal(observed.evidence.availability, 'available');
  assert.equal(observed.coverage.sentiment.validMembership.positive.length, 0);
  assert.equal(observed.coverage.sentiment.knownCount, 1);
  assert.equal(service.unclassifiedStage.coverage.sentiment.status, 'unavailable');
  assert.equal(service.stages[0].evidence.availability, 'empty');
  assert.equal(service.stages[0].counts.interactionCount, 0);
  assert.ok(projectV2({ period: defaultPeriod }).journeys.every(row => row.mapQualification.status === 'qualified'));
});

test('outcomes preserve independence and distinguish unknown, unrecorded, and withheld assertions', () => {
  const view = projectV2();
  const card = projectedEpisode(view, episode('card-decline', 'cash-at-market'));
  assert.equal(card.outcomes.objectiveCompletion.value, 'achieved');
  assert.equal(card.outcomes.issueResolution.value, 'unresolved');
  assert.equal(card.outcomes.workaroundUse.value, 'used');
  const unknown = projectedEpisode(view, episode('card-decline', 'do-not-retry')).outcomes.issueResolution;
  assert.equal(unknown.status, 'unknown');
  assert.equal(unknown.value, 'unknown');
  const unrecorded = projectedEpisode(view, episode('service-wait-time', 'no-confirmed-end')).outcomes.issueResolution;
  assert.deepEqual(unrecorded, { status: 'unrecorded' });
  const prior = projectV2({ period: comparisonPeriod });
  const unavailable = projectedEpisode(prior, episode('login-failure', 'july-boundary')).outcomes.objectiveCompletion;
  assert.deepEqual(unavailable, { status: 'unavailableAtCutoff' });
});

test('all five reopening histories show the earlier closure and the new as-of state', () => {
  const all = projectV2();
  const reopened = interactions.filter(row => row.event?.kind === 'caseReopened');
  assert.equal(reopened.length, 5);
  for (const interaction of reopened) {
    const authored = episodeById.get(interaction.episodeId);
    const previous = authored.outcomeAssertions.find(row => row.dimension === 'closureState' && row.value === 'closed');
    const earlier = new Date(Math.max(Date.parse(previous.knownAt), Date.parse(authored.feedbackDate))).toISOString();
    const initial = projectedEpisode(projectV2({ reportingCutoff: earlier, journeyIds: [authored.journeyId] }), authored);
    const latest = projectedEpisode(all, authored);
    assert.equal(initial.outcomes.closureState.value, 'closed');
    assert.equal(initial.closedAt, previous.occurredAt);
    assert.equal(initial.outcomes.issueResolution.value, 'resolved');
    assert.equal(latest.outcomes.closureState.value, 'open');
    assert.equal(latest.outcomes.issueResolution.value, 'unresolved');
    assert.equal(latest.outcomes.exitDisposition.status, 'unknown');
    assert.equal(latest.closedAt, undefined);
    assert.deepEqual(latest.outcomeAssertions.filter(row => row.dimension === 'closureState').map(row => row.value), ['closed', 'open']);
  }
});

test('equally authoritative conflicting assertions retain exact history without a chosen value', () => {
  const copy = structuredClone(fixture);
  const original = episode('card-decline', 'cash-at-market');
  const authored = copy.episodes.find(row => row.episodeId === original.episodeId);
  const [,, newest] = copy.interactions.filter(row => row.episodeId === original.episodeId);
  const prior = copy.interactions.find(row => row.episodeId === original.episodeId && row.sequence === 2);
  prior.occurredAt = newest.occurredAt;
  prior.knownAt = newest.knownAt;
  authored.outcomeAssertions.unshift({
    assertionId: 'test-simultaneous-resolution', dimension: 'issueResolution', value: 'resolved',
    interactionId: prior.interactionId, occurredAt: prior.occurredAt, knownAt: prior.knownAt, evidenceRefs: prior.evidenceRefs,
  });
  const row = projectedEpisode(projectV2({}, copy), original);
  assert.equal(row.outcomes.issueResolution.status, 'conflicting');
  assert.equal(Object.hasOwn(row.outcomes.issueResolution, 'value'), false);
  assert.equal(row.outcomes.issueResolution.assertionIds.length, 2);
  assert.ok(row.outcomes.issueResolution.assertionIds.includes('test-simultaneous-resolution'));
  assert.equal(row.outcomeAssertions.filter(item => item.dimension === 'issueResolution').length, 2);
  assert.equal(row.outcomes.objectiveCompletion.value, 'achieved');
});

test('claim-level filtering withholds mixed-evidence summaries and preserves eligible exact passages', () => {
  const copy = structuredClone(fixture);
  const authored = episode('login-failure', 'july-boundary');
  const row = copy.episodes.find(item => item.episodeId === authored.episodeId);
  const [early, , , late] = row.evidenceRefs;
  const cite = ref => {
    const text = evidenceById.get(ref.recordId).text;
    return { ...ref, span: { start: 0, end: text.length, quote: text } };
  };
  row.objective = { summary: 'Test objective requiring late evidence', evidenceRefs: [early, late] };
  row.expectations = [{ summary: 'Test expectation requiring two passages', evidenceRefs: [cite(early), cite(late)] }];
  const earlier = projectedEpisode(projectV2({ period: comparisonPeriod }, copy), authored);
  assert.equal(earlier.objective, undefined);
  assert.deepEqual(earlier.expectations, []);
  assert.deepEqual(earlier.evidence.excluded.claims.map(item => item.field), ['objective', 'expectation']);
  const later = projectedEpisode(projectV2({ period: datePeriod('2026-04-04', '2026-07-03') }, copy), authored);
  assert.equal(later.objective.summary, row.objective.summary);
  assert.deepEqual(later.expectations, row.expectations);
  const phone = projectedEpisode(projectV2(), episode('login-failure', 'statement-by-phone'));
  assert.equal(phone.objective.summary, 'Obtain the March statement.');
  assert.equal(phone.expectations[0].evidenceRefs[0].span.quote, 'I expected my saved login to work');
});

test('an eligible handoff retains source evidence while a later target link is withheld', () => {
  const original = episode('login-failure', 'phone-transfer');
  const handoff = rowsFor(original).find(row => row.handoff);
  const view = projectV2({ reportingCutoff: handoff.knownAt });
  const row = projectedEpisode(view, original);
  const routing = row.interactions.find(item => item.interactionId === handoff.interactionId).handoff;
  assert.equal(routing.targetInteractionId, undefined);
  assert.equal(routing.targetAvailability, 'unavailableAtCutoff');
  assert.deepEqual(routing.evidenceRefs, handoff.handoff.evidenceRefs);
});

test('all emitted references resolve within the exact as-of population, including diagnostic evidence', () => {
  const view = projectV2({ period: comparisonPeriod });
  const lookup = new Map(view.evidenceRecords.map(row => [row.recordId, row]));
  const allowedRecordIds = new Set(ids(view).evidenceRecordIds);
  assert.equal(lookup.size, allowedRecordIds.size);
  assert.ok(view.evidenceRecords.some(row => row.sourceType === 'syntheticDiagnostic'));
  for (const journey of view.journeys) {
    assert.equal(journey.evidence.datasetNamespace, 'journey.v2');
    assert.equal(journey.evidence.populationUnit, 'episode');
    assert.equal(journey.evidence.ruleVersion, 1);
    assert.deepEqual(journey.evidence.period, comparisonPeriod);
    for (const episode of journey.episodes) {
      const verify = (object, key) => {
        if (!object || typeof object !== 'object') return;
        if (key === 'evidenceRefs' || key === 'feedbackRefs') {
          for (const ref of object) {
            const record = lookup.get(ref.recordId);
            assert.ok(allowedRecordIds.has(ref.recordId));
            assert.equal(ref.datasetNamespace, record.datasetNamespace);
            assert.equal(record.episodeId, episode.episodeId);
            assert.ok(Date.parse(record.knownAt) <= Date.parse(episode.effectiveCutoff));
            if (ref.span) assert.equal(record.text.slice(ref.span.start, ref.span.end), ref.span.quote);
          }
        } else {
          for (const [name, item] of Object.entries(object)) verify(item, name);
        }
      };
      verify(episode);
      assert.equal(episode.evidence.episodeCutoffs[0].effectiveCutoff, episode.effectiveCutoff);
    }
  }
});

test('capture states cannot imply confirmed absence from withheld or incomplete observations', () => {
  const view = projectV2({ period: comparisonPeriod });
  const row = projectedEpisode(view, episode('login-failure', 'july-boundary'));
  assert.equal(row.coverage.capture.path, 'partial');
  assert.equal(row.coverage.capture.assistedContacts, 'partial');
  assert.equal(view.journeys[0].coverage.outcomes.objectiveCompletion.unavailableAtCutoff.episodeIds.includes(row.episodeId), true);
  const pathStates = view.coverage.capture.path;
  assert.ok(pathStates.partial.episodeIds.includes(row.episodeId));
  assert.equal(Object.values(pathStates).reduce((total, state) => total + state.count, 0), view.counts.episodeCount);
  const all = projectV2();
  const missing = projectedEpisode(all, episode('service-wait-time', 'no-confirmed-end'));
  assert.equal(missing.coverage.capture.assistedContacts, 'unknown');
  assert.equal(missing.coverage.capture.attempts, 'notApplicable');
  assert.equal(missing.coverage.objective.status, 'unavailable');
});

test('late knowledge of an older outcome cannot supersede a newer eligible episode event', () => {
  const copy = structuredClone(fixture);
  const original = episode('login-failure', 'reopened-access');
  const authored = copy.episodes.find(row => row.episodeId === original.episodeId);
  const earlier = authored.outcomeAssertions.find(row => row.dimension === 'issueResolution' && row.value === 'resolved');
  const current = authored.outcomeAssertions.find(row => row.dimension === 'issueResolution' && row.value === 'unresolved');
  earlier.knownAt = current.knownAt;
  authored.outcomeAssertions.reverse();
  const view = projectedEpisode(projectV2({}, copy), original);
  assert.equal(view.outcomes.issueResolution.value, 'unresolved');
  assert.deepEqual(view.outcomes.issueResolution.assertionIds, [current.assertionId]);
  assert.deepEqual(view.outcomeAssertions.filter(row => row.dimension === 'issueResolution').map(row => row.assertionId),
    [earlier.assertionId, current.assertionId]);
});

function protectedDigest(value, excludedKeys) {
  function canonical(item) {
    if (Array.isArray(item)) return Array.from(item, canonical);
    if (item && typeof item === 'object') return Object.fromEntries(Object.keys(item).sort()
      .filter(key => !excludedKeys.includes(key)).map(key => [key, canonical(item[key])]));
    return item;
  }
  return createHash('sha256').update(JSON.stringify(canonical(value))).digest('hex');
}

function originalFixture() {
  const original = structuredClone(fixture);
  original.evidenceRecords = original.evidenceRecords.filter(row => !isSupplemental(row.recordId));
  for (const row of original.episodes) row.evidenceRefs = row.evidenceRefs.filter(ref => !isSupplemental(ref.recordId));
  for (const row of original.interactions) {
    if (!row.expressions) continue;
    row.expressions = row.expressions.filter(expression => expression.evidenceRefs.every(ref => !isSupplemental(ref.recordId)));
    if (!row.expressions.length) delete row.expressions;
  }
  return original;
}

test('2026.3 preserves every protected fixture field and exact source record from 2026.1', () => {
  // Digests captured from the original, before any enrichment.
  assert.equal(protectedDigest(originalFixture(), [
    'fixtureVersion', 'objective', 'expectations', 'memberAction', 'interactionOutcome', 'expressions',
  ]), 'bd388417284dcb2c77428d0c94147f0394a735951b43261a1ea508e8678772d3');
  assert.equal(protectedDigest(originalFixture().evidenceRecords, ['fixtureVersion']), 'd87747b7649176d3261ebf7e29abfc52c2931e51ef3c828e65932977522aa0a5');
  assert.equal(interactions.length, 454);
  assert.equal(originalFixture().evidenceRecords.length, 454);
  assert.equal(protectedDigest(originalFixture(), ['fixtureVersion']), 'bafe70090bd605b52487b58c42d6bdea27330451e56e4b4d9fffa3cfed021a08');
  assert.equal(episodes.reduce((count, row) => count + row.outcomeAssertions.length, 0), 475);
});

test('enrichment claims are owned by the supporting interaction or journey and exact passages survive projection', () => {
  const metrics = { objective: 0, action: 0, thought: 0, concern: 0, expectation: 0, emotion: 0, outcome: 0, milestone: 0 };
  for (const row of episodes) {
    if (!row.objective) continue;
    metrics.objective++;
    assert.ok(row.objective.evidenceRefs.every(ref => evidenceById.get(ref.recordId)?.episodeId === row.episodeId));
  }
  for (const row of interactions) {
    const claims = [['action', row.memberAction], ['outcome', row.interactionOutcome], ['milestone', row.stageMilestone],
      ...(row.expressions ?? []).map(statement => [statement.kind, statement])];
    for (const [type, claim] of claims) {
      if (!claim) continue;
      metrics[type]++;
      for (const ref of claim.evidenceRefs) {
        assert.equal(ref.datasetNamespace, datasetNamespace);
        if (isSupplemental(ref.recordId)) {
          assert.equal(ref.recordId, 'JDEMO2-supplemental-' + row.interactionId.slice(6) + '-' + type);
          assert.ok(!row.evidenceRefs.some(anchor => anchor.recordId === ref.recordId));
          assert.ok(ref.span);
        } else assert.ok(row.evidenceRefs.some(anchor => anchor.recordId === ref.recordId));
        const record = evidenceById.get(ref.recordId);
        assert.equal(record.episodeId, row.episodeId);
        assert.ok(record.knownAt <= row.knownAt);
        if (ref.span) assert.equal(record.text.slice(ref.span.start, ref.span.end), ref.span.quote);
      }
    }
  }
  assert.deepEqual(metrics, { objective: 78, action: 241, thought: 21, concern: 8, expectation: 12, emotion: 13, outcome: 142, milestone: 9 });
  const prior = projectV2({ period: comparisonPeriod });
  for (const [key, example, action] of [
    ['login-failure', 'july-boundary', 'Changed the contact number after verification.'],
    ['password-reset-failure', 'follow-up-next-day', 'Completed verified recovery and changed the password during the callback.'],
  ]) {
    const raw = episode(key, example);
    const later = rowsFor(raw).find(row => row.memberAction?.summary === action);
    assert.equal(later.interactionOutcome.value, 'succeeded');
    assert.ok(!projectedEpisode(prior, raw).interactions.some(row => row.interactionId === later.interactionId));
    assert.ok(!prior.evidenceRecords.some(row => row.recordId === later.evidenceRefs[0].recordId));
    const asOf = projectedEpisode(projectV2(), raw);
    assert.equal(asOf.interactions.find(row => row.interactionId === later.interactionId).memberAction.summary, action);
  }
});

test('quantitative metrics and exact population membership match the 2026.1 baseline across reporting periods', () => {
  const { FEEDBACK_JOURNEY_MODEL_V2: model, FEEDBACK_JOURNEY_METRICS_V2: metricEngine } =
    load([...v2Files, 'journey-metrics-v2.js']);
  for (const [options, hash] of [
    [{}, '96a8be5b9e47e217043701240a57ab2d378b0698ca837661acaf1634fccce998'],
    [{ period: defaultPeriod }, '13916d15f337975494a33cc93376ca67eb20b7705492be6f0cf91245f99a3000'],
    [{ period: comparisonPeriod }, 'b478b806c838dd1512c32a940106ef6136d457abd346b2ed12714e11856db1aa'],
    [{ period: { startDate: '2026-09-01', endDate: '2026-09-30' } }, '21c35fa470f7e7b91402abfaed3b6543ddff8a624cb57764b0a55fee87ea201a'],
    [{ period: { startDate: '2026-01-01', endDate: '2026-01-31' } }, '27a6bef1f55a0b8d345331197b203dc88d91a60da8d9caadb9b4ad4a0063f846'],
    [{ period: { startDate: '2026-09-03', endDate: '2026-09-03' } }, 'a7bad1beb42a71ff6956227fa6e107410c5a6b8be8cb2b6bb1c1950c0f81fbf0'],
    [{ reportingCutoff: '2026-07-02T23:59:59Z' }, '6ed9269fd9c23d86f4c7e4be43f50959d917925d5c91f65777f645c0ac20e391'],
  ]) {
    const baseline = metricEngine.measure(model.project(originalFixture(), options));
    const measured = metricEngine.measure(model.project(fixture, options));
    const exclusions = ['fixtureVersion', 'memberExpressions', 'expressions', 'memberAction'];
    assert.equal(protectedDigest(baseline, exclusions), hash);

    function removeEvidencePopulationChanges(value) {
      if (!value || typeof value !== 'object') return;
      // Dedicated evidence counts and supplemental cutoff exclusions may grow.
      // Keep every quantitative metric's complete numerator and denominator.
      if (value.population) delete value.population.evidenceRecords;
      if (value.counts) delete value.counts.evidenceRecordCount;
      if (Array.isArray(value.evidenceRecords)) {
        value.evidenceRecords = value.evidenceRecords.filter(row => !isSupplemental(row.evidenceRecordId));
      }
      for (const item of Object.values(value)) removeEvidencePopulationChanges(item);
    }
    removeEvidencePopulationChanges(baseline);
    removeEvidencePopulationChanges(measured);
    assert.equal(protectedDigest(measured, exclusions), protectedDigest(baseline, exclusions));
  }
});

test('supplemental records have distinct source attribution, exactly one owner, and no quantitative interactions', () => {
  const records = evidenceRecords.filter(row => isSupplemental(row.recordId));
  assert.equal(records.length, 20);
  const counts = new Map();
  for (const record of records) {
    const attached = interactions.flatMap(row => (row.expressions ?? []).filter(claim =>
      claim.evidenceRefs.some(ref => ref.recordId === record.recordId)).map(claim => ({ row, claim })));
    assert.equal(attached.length, 1);
    const [{ row, claim }] = attached;
    const owner = episodeById.get(record.episodeId);
    assert.equal(row.episodeId, owner.episodeId);
    assert.ok(row.stageId && row.occurredAt);
    assert.equal(record.knownAt, row.knownAt);
    assert.equal(record.sourceLabel, 'Supplemental member feedback · Synthetic');
    assert.equal(record.sourceType, 'syntheticFeedback');
    assert.deepEqual(record.provenance, fixture.provenance);
    assert.equal(claim.evidenceRefs[0].span.quote, record.text);
    assert.equal(owner.evidenceRefs.filter(ref => ref.recordId === record.recordId).length, 1);
    assert.ok(!row.evidenceRefs.concat(row.feedbackRefs).some(ref => ref.recordId === record.recordId));
    assert.ok(!owner.outcomeAssertions.some(assertion => assertion.evidenceRefs.some(ref => ref.recordId === record.recordId)));
    const kinds = counts.get(owner.journeyId) ?? new Set();
    kinds.add(claim.kind);
    counts.set(owner.journeyId, kinds);
  }
  assert.equal(counts.size, 5);
  for (const kinds of counts.values()) assert.deepEqual(kinds, new Set(['thought', 'concern', 'expectation', 'emotion']));
});

test('supplemental recovery notes respect the original as-of availability and sparse cohorts', () => {
  const early = projectV2({ period: comparisonPeriod });
  const all = projectV2();
  for (const anchor of ['login-failure-july-boundary-4', 'password-reset-failure-follow-up-next-day-4']) {
    const recordId = `JDEMO2-supplemental-${anchor}-emotion`;
    assert.ok(!early.evidenceRecords.some(row => row.recordId === recordId));
    const anchorRow = all.journeys.flatMap(row => row.episodes).flatMap(row => row.interactions)
      .find(row => row.interactionId === `JINT2-${anchor}`);
    assert.ok(anchorRow.expressions.some(claim => claim.evidenceRefs[0].recordId === recordId));
    assert.ok(all.evidenceRecords.some(row => row.recordId === recordId));
  }
  for (const period of [datePeriod('2026-01-01', '2026-01-31'), datePeriod('2026-08-06', '2026-08-07')]) {
    assert.ok(projectV2({ period }).evidenceRecords.every(record => !isSupplemental(record.recordId)));
  }
});
