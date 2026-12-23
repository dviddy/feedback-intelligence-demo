/* Structural validation and pure projection for the offline V2 journey fixture. */
(() => {
  const namespace = 'journey.v2';
  const levels = ['low', 'medium', 'high'];
  const coverageValues = ['complete', 'partial', 'unknown', 'notApplicable'];
  const sourceTypes = ['syntheticFeedback', 'syntheticEvent', 'syntheticDiagnostic'];
  const touchpoints = ['Online Banking', 'Mobile App', 'Card / Point of Sale', 'Contact Center / Phone', 'Chat', 'Branch', 'Public Website'];
  const eventKinds = ['queueEntered', 'queueAbandoned', 'callbackRequested', 'callbackCompleted', 'recoveryConfirmed', 'caseReopened', 'handoffRecorded'];
  const outcomeValues = {
    objectiveCompletion: ['achieved', 'partiallyAchieved', 'notAchieved', 'unknown'],
    issueResolution: ['resolved', 'unresolved', 'unknown'],
    closureState: ['open', 'closed', 'unknown'],
    exitDisposition: ['completed', 'abandoned', 'endedUnresolved', 'referredOut', 'other', 'unknown'],
    workaroundUse: ['used', 'notUsed', 'unknown'],
  };

  function requireValue(condition, path, reason) {
    if (!condition) throw new TypeError(`${path}: ${reason}`);
  }

  function fields(value, allowed, path) {
    requireValue(value !== null && typeof value === 'object' && !Array.isArray(value), path, 'expected an object');
    for (const key of Object.keys(value)) {
      requireValue(allowed.includes(key), `${path}.${key}`, 'unrecognized field');
    }
  }

  function list(value, path, { nonempty = false } = {}) {
    requireValue(Array.isArray(value) && (!nonempty || value.length > 0), path, 'expected an array with required entries');
    return value;
  }

  function label(value, path) {
    requireValue(typeof value === 'string' && value.trim().length > 0, path, 'expected nonempty text');
  }

  function oneOf(value, allowed, path) {
    requireValue(allowed.includes(value), path, 'invalid enum value');
  }

  function positiveInteger(value, path) {
    requireValue(Number.isSafeInteger(value) && value > 0, path, 'expected a positive integer');
  }

  function utc(value, path) {
    const format = /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{3})?Z$/;
    const millis = typeof value === 'string' ? Date.parse(value) : NaN;
    requireValue(typeof value === 'string' && format.test(value) && Number.isFinite(millis), path, 'expected a valid UTC timestamp');
    const canonical = value.includes('.') ? value : value.replace('Z', '.000Z');
    requireValue(new Date(millis).toISOString() === canonical, path, 'invalid calendar timestamp');
    return millis;
  }

  function calendarDate(value, path) {
    requireValue(typeof value === 'string' && /^\d{4}-\d\d-\d\d$/.test(value), path, 'expected YYYY-MM-DD');
    return utc(`${value}T00:00:00Z`, path);
  }

  function within(value, cutoff, path, beginning = -Infinity) {
    const time = utc(value, path);
    requireValue(time >= beginning && time <= cutoff, path, 'outside the permitted time interval');
    return time;
  }

  function indexBy(rows, key, pattern, path) {
    const index = new Map();
    for (const row of list(rows, path, { nonempty: true })) {
      const id = row?.[key];
      requireValue(typeof id === 'string' && pattern.test(id), path, `invalid ${key}`);
      requireValue(!index.has(id), `${path}.${id}`, `duplicate ${key}`);
      index.set(id, row);
    }
    return index;
  }

  function validateFixture(fixture) {
    fields(fixture, ['schemaVersion', 'fixtureVersion', 'datasetNamespace', 'fixtureCutoffAt', 'provenance',
      'definitions', 'episodes', 'interactions', 'evidenceRecords'], 'fixture');
    requireValue(fixture.schemaVersion === 2, 'fixture.schemaVersion', 'expected schema 2');
    requireValue(fixture.datasetNamespace === namespace, 'fixture.datasetNamespace', 'expected journey.v2');
    label(fixture.fixtureVersion, 'fixture.fixtureVersion');
    const fixtureCutoff = utc(fixture.fixtureCutoffAt, 'fixture.fixtureCutoffAt');
    const uniqueKey = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
    const definitions = indexBy(fixture.definitions, 'journeyId', /^journey-[a-z0-9-]+$/, 'definitions');
    const episodes = indexBy(fixture.episodes, 'episodeId', /^JCASE2-[a-z0-9-]+$/, 'episodes');
    const interactions = indexBy(fixture.interactions, 'interactionId', /^JINT2-[a-z0-9-]+$/, 'interactions');
    const records = indexBy(fixture.evidenceRecords, 'recordId', /^JDEMO2-[a-z0-9-]+$/, 'evidenceRecords');
    const stagesById = new Map();
    const discoveryIds = new Set();
    const painPointIds = new Set();
    const assertionIds = new Set();
    const handoffIds = new Set();
    const usedEvidence = new Set();
    const episodeTimes = new Map();
    const episodeInteractions = new Map([...episodes.keys()].map(id => [id, []]));

    function synthetic(value, path) {
      fields(value, ['kind', 'fixtureVersion'], path);
      requireValue(value.kind === 'authoredSynthetic' && value.fixtureVersion === fixture.fixtureVersion,
        path, 'expected synthetic provenance for this fixture version');
    }

    function refs(value, episodeId, cutoff, path, { nonempty = true, quote = false, sourceType } = {}) {
      const selected = new Set();
      for (const [index, ref] of list(value, path, { nonempty }).entries()) {
        const location = `${path}[${index}]`;
        fields(ref, ['datasetNamespace', 'recordId', 'span'], location);
        requireValue(ref.datasetNamespace === namespace, location, 'evidence must remain in journey.v2');
        const record = records.get(ref.recordId);
        requireValue(record?.episodeId === episodeId, location, 'unknown or cross-episode evidence record');
        requireValue(Date.parse(record.knownAt) <= cutoff, location, 'evidence unavailable at the assertion time');
        if (sourceType) oneOf(record.sourceType, [sourceType], location);
        if (quote || ref.span !== undefined) {
          fields(ref.span, ['start', 'end', 'quote'], `${location}.span`);
          const { start, end, quote: exact } = ref.span;
          label(exact, `${location}.span.quote`);
          requireValue(typeof record.text === 'string' && Number.isSafeInteger(start) && Number.isSafeInteger(end)
            && start >= 0 && end > start && end <= record.text.length && record.text.slice(start, end) === exact,
          `${location}.span`, 'quote span does not match exact source text');
        }
        selected.add(ref.recordId);
        usedEvidence.add(ref.recordId);
      }
      return selected;
    }

    function summary(value, episodeId, knownAt, path, quote = false) {
      fields(value, ['summary', 'evidenceRefs'], path);
      label(value.summary, `${path}.summary`);
      refs(value.evidenceRefs, episodeId, knownAt, `${path}.evidenceRefs`, { quote });
    }

    synthetic(fixture.provenance, 'fixture.provenance');
    for (const [id, definition] of definitions) {
      fields(definition, ['journeyId', 'painPointId', 'mainExperienceId', 'name', 'experienceDomain', 'classificationStatus',
        'referenceStages', 'qualification', 'capabilities'], id);
      requireValue(typeof definition.painPointId === 'string' && uniqueKey.test(definition.painPointId)
        && !painPointIds.has(definition.painPointId), id, 'invalid or duplicate painPointId');
      requireValue(typeof definition.mainExperienceId === 'string' && /^(?:demo-[a-z0-9-]+|tr_[0-9]+)$/.test(definition.mainExperienceId)
        && !discoveryIds.has(definition.mainExperienceId), id, 'invalid or duplicate discovery identity');
      painPointIds.add(definition.painPointId);
      discoveryIds.add(definition.mainExperienceId);
      label(definition.name, `${id}.name`);
      label(definition.experienceDomain, `${id}.experienceDomain`);
      oneOf(definition.classificationStatus, ['established', 'emerging'], `${id}.classificationStatus`);
      const stages = list(definition.referenceStages, `${id}.referenceStages`, { nonempty: true });
      for (const [index, stage] of stages.entries()) {
        fields(stage, ['stageId', 'name', 'description', 'referenceOrder', 'completionCriterion'], id);
        requireValue(typeof stage.stageId === 'string' && uniqueKey.test(stage.stageId) && !stagesById.has(stage.stageId),
          id, 'invalid or duplicate stageId');
        requireValue(stage.referenceOrder === index + 1, stage.stageId, 'reference order must be consecutive');
        label(stage.name, `${stage.stageId}.name`);
        label(stage.description, `${stage.stageId}.description`);
        if (stage.completionCriterion !== undefined) label(stage.completionCriterion, `${stage.stageId}.completionCriterion`);
        stagesById.set(stage.stageId, { journeyId: id, completionCriterion: stage.completionCriterion });
      }
      const thresholds = ['minEpisodes', 'minObservedStages', 'minValidLabelsPerStage', 'minDistinctEpisodesPerSentimentStage'];
      fields(definition.qualification, thresholds, `${id}.qualification`);
      for (const field of thresholds) positiveInteger(definition.qualification[field], `${id}.qualification.${field}`);
      requireValue(definition.qualification.minObservedStages <= stages.length, id, 'stage display threshold exceeds definition stages');
      const capabilities = list(definition.capabilities, `${id}.capabilities`);
      for (const capability of capabilities) {
        oneOf(capability, ['attempts', 'assistedContacts', 'handoffs', 'stageCompletion', 'resolutionTime'], `${id}.capabilities`);
      }
      requireValue(new Set(capabilities).size === capabilities.length, id, 'duplicate capability');
    }

    for (const [id, episode] of episodes) {
      fields(episode, ['episodeId', 'journeyId', 'provenance', 'feedbackDate', 'startedAt', 'closedAt', 'observedThroughAt',
        'objective', 'expectations', 'outcomeAssertions', 'evidenceRefs', 'coverage'], id);
      requireValue(definitions.has(episode.journeyId), id, 'unknown journey definition');
      synthetic(episode.provenance, `${id}.provenance`);
      const cutoff = within(episode.observedThroughAt, fixtureCutoff, `${id}.observedThroughAt`);
      requireValue(calendarDate(episode.feedbackDate, `${id}.feedbackDate`) <= cutoff, id, 'feedback date after observation cutoff');
      const start = episode.startedAt === undefined ? -Infinity : within(episode.startedAt, cutoff, `${id}.startedAt`);
      const close = episode.closedAt === undefined ? undefined : within(episode.closedAt, cutoff, `${id}.closedAt`, start);
      requireValue(close === undefined || close > start, id, 'closure must follow episode start');
      const coverageFields = ['path', 'attempts', 'assistedContacts', 'handoffs'];
      fields(episode.coverage, coverageFields, `${id}.coverage`);
      for (const field of coverageFields) oneOf(episode.coverage[field], coverageValues, `${id}.coverage.${field}`);
      episodeTimes.set(id, { cutoff, start, close });
    }

    for (const [id, record] of records) {
      fields(record, ['recordId', 'datasetNamespace', 'episodeId', 'sourceType', 'sourceLabel', 'knownAt',
        'text', 'provenance', 'diagnosticStatus', 'eventKind'], id);
      requireValue(record.datasetNamespace === namespace, id, 'wrong evidence namespace');
      const times = episodeTimes.get(record.episodeId);
      requireValue(times, id, 'unknown evidence episode');
      synthetic(record.provenance, `${id}.provenance`);
      within(record.knownAt, times.cutoff, `${id}.knownAt`, times.start);
      oneOf(record.sourceType, sourceTypes, `${id}.sourceType`);
      label(record.sourceLabel, `${id}.sourceLabel`);
      if (record.text !== undefined || record.sourceType !== 'syntheticEvent' || record.eventKind === undefined) {
        label(record.text, `${id}.text`);
      }
      if (record.sourceType === 'syntheticDiagnostic' || record.diagnosticStatus !== undefined) {
        requireValue(record.sourceType === 'syntheticDiagnostic', id, 'diagnostic status needs diagnostic evidence');
        oneOf(record.diagnosticStatus, ['observed', 'verified', 'inconclusive'], `${id}.diagnosticStatus`);
      }
      if (record.eventKind !== undefined) oneOf(record.eventKind, eventKinds, `${id}.eventKind`);
    }

    for (const [id, interaction] of interactions) {
      fields(interaction, ['interactionId', 'episodeId', 'stageId', 'sequence', 'occurredAt', 'knownAt', 'touchpoint',
        'memberAction', 'feedbackRefs', 'sentiment', 'effort', 'priority', 'expressions', 'attempt',
        'assistedContactId', 'handoff', 'interactionOutcome', 'stageMilestone', 'event', 'provenance', 'evidenceRefs'], id);
      const episode = episodes.get(interaction.episodeId);
      requireValue(episode, id, 'unknown interaction episode');
      const { cutoff, start } = episodeTimes.get(episode.episodeId);
      const known = within(interaction.knownAt, cutoff, `${id}.knownAt`, start);
      if (interaction.occurredAt !== undefined) within(interaction.occurredAt, known, `${id}.occurredAt`, start);
      synthetic(interaction.provenance, `${id}.provenance`);
      positiveInteger(interaction.sequence, `${id}.sequence`);
      episodeInteractions.get(episode.episodeId).push(interaction);
      if (interaction.stageId !== undefined) requireValue(stagesById.get(interaction.stageId)?.journeyId === episode.journeyId, id, 'stage belongs to another journey or is unknown');
      if (interaction.touchpoint !== undefined) oneOf(interaction.touchpoint, touchpoints, `${id}.touchpoint`);
      if (interaction.sentiment !== undefined) oneOf(interaction.sentiment, ['positive', 'neutral', 'negative'], `${id}.sentiment`);
      for (const field of ['effort', 'priority']) {
        if (interaction[field] !== undefined) oneOf(interaction[field], levels, `${id}.${field}`);
      }
      const evidence = refs(interaction.evidenceRefs, episode.episodeId, known, `${id}.evidenceRefs`);
      const feedback = refs(interaction.feedbackRefs, episode.episodeId, known, `${id}.feedbackRefs`,
        { nonempty: false, sourceType: 'syntheticFeedback' });
      requireValue([...feedback].every(recordId => evidence.has(recordId)), id, 'feedback must be included in interaction evidence');
      if (interaction.memberAction !== undefined) summary(interaction.memberAction, episode.episodeId, known, `${id}.memberAction`);
      for (const expression of list(interaction.expressions ?? [], `${id}.expressions`)) {
        fields(expression, ['kind', 'summary', 'evidenceRefs'], `${id}.expressions`);
        oneOf(expression.kind, ['thought', 'concern', 'expectation', 'emotion'], `${id}.expressions.kind`);
        label(expression.summary, `${id}.expressions.summary`);
        refs(expression.evidenceRefs, episode.episodeId, known, `${id}.expressions.evidenceRefs`,
          { quote: true, sourceType: 'syntheticFeedback' });
      }
      if (interaction.attempt !== undefined) {
        fields(interaction.attempt, ['taskKey', 'ordinal', 'evidenceRefs'], `${id}.attempt`);
        label(interaction.attempt.taskKey, `${id}.attempt.taskKey`);
        positiveInteger(interaction.attempt.ordinal, `${id}.attempt.ordinal`);
        requireValue(episode.coverage.attempts !== 'notApplicable', id, 'attempt contradicts coverage');
        refs(interaction.attempt.evidenceRefs, episode.episodeId, known, `${id}.attempt.evidenceRefs`);
      }
      if (interaction.assistedContactId !== undefined) {
        requireValue(typeof interaction.assistedContactId === 'string' && interaction.assistedContactId.startsWith(`${episode.episodeId}-contact-`)
          && interaction.assistedContactId.length > episode.episodeId.length + 9, id, 'invalid or cross-episode assisted contact');
        requireValue(episode.coverage.assistedContacts !== 'notApplicable', id, 'assisted contact contradicts coverage');
      }
      if (interaction.handoff !== undefined) {
        const handoff = interaction.handoff;
        fields(handoff, ['handoffId', 'fromTouchpoint', 'toTouchpoint', 'targetInteractionId', 'evidenceRefs'], `${id}.handoff`);
        label(handoff.handoffId, `${id}.handoff.handoffId`);
        requireValue(!handoffIds.has(handoff.handoffId), id, 'duplicate handoff');
        handoffIds.add(handoff.handoffId);
        requireValue(episode.coverage.handoffs !== 'notApplicable' && handoff.fromTouchpoint === interaction.touchpoint,
          id, 'handoff origin or coverage mismatch');
        oneOf(handoff.fromTouchpoint, touchpoints, `${id}.handoff.fromTouchpoint`);
        oneOf(handoff.toTouchpoint, touchpoints, `${id}.handoff.toTouchpoint`);
        if (handoff.targetInteractionId !== undefined) {
          const target = interactions.get(handoff.targetInteractionId);
          requireValue(target?.episodeId === episode.episodeId && target.sequence > interaction.sequence
            && target.touchpoint === handoff.toTouchpoint, id, 'handoff target must be later in the same episode and match its destination');
        }
        const handoffEvidence = refs(handoff.evidenceRefs, episode.episodeId, known, `${id}.handoff.evidenceRefs`);
        requireValue([...handoffEvidence].some(recordId => evidence.has(recordId) && records.get(recordId).eventKind === 'handoffRecorded'),
          id, 'handoff requires explicit routing evidence for this interaction');
      }

      for (const [field, values] of [
        ['interactionOutcome', ['succeeded', 'failed', 'partial', 'pending', 'unknown']],
        ['stageMilestone', ['stageCompleted']],
      ]) {
        if (interaction[field] === undefined) continue;
        const assertion = interaction[field];
        fields(assertion, ['value', 'evidenceRefs'], `${id}.${field}`);
        oneOf(assertion.value, values, `${id}.${field}.value`);
        if (field === 'stageMilestone') {
          requireValue(stagesById.get(interaction.stageId)?.completionCriterion, id, 'milestone needs a stage with a completion criterion');
        }
        refs(assertion.evidenceRefs, episode.episodeId, known, `${id}.${field}.evidenceRefs`);
      }
      if (interaction.event !== undefined) {
        fields(interaction.event, ['kind', 'evidenceRefs'], `${id}.event`);
        oneOf(interaction.event.kind, eventKinds, `${id}.event.kind`);
        const eventRefs = refs(interaction.event.evidenceRefs, episode.episodeId, known, `${id}.event.evidenceRefs`);
        requireValue([...eventRefs].some(recordId => records.get(recordId).eventKind === interaction.event.kind),
          id, 'event requires matching explicit evidence');
      }
    }

    for (const [id, episode] of episodes) {
      const { cutoff, start, close } = episodeTimes.get(id);
      const episodeEvidence = refs(episode.evidenceRefs, id, cutoff, `${id}.evidenceRefs`);
      if (episode.objective !== undefined) summary(episode.objective, id, cutoff, `${id}.objective`);
      for (const expectation of list(episode.expectations ?? [], `${id}.expectations`)) {
        summary(expectation, id, cutoff, `${id}.expectations`, true);
      }
      const rows = episodeInteractions.get(id).sort((a, b) => a.sequence - b.sequence);
      requireValue(rows.length > 0, id, 'episode requires an observed interaction');
      let previousSequence = 0;
      let previousTime = start;
      const attempts = new Map();
      for (const row of rows) {
        requireValue(row.sequence > previousSequence, row.interactionId, 'duplicate interaction sequence');
        if (episode.coverage.path === 'complete') {
          requireValue(row.sequence === previousSequence + 1, row.interactionId, 'sequence gap contradicts complete path coverage');
        }
        previousSequence = row.sequence;
        if (row.occurredAt !== undefined) {
          const millis = Date.parse(row.occurredAt);
          requireValue(millis >= previousTime, row.interactionId, 'occurrence is out of sequence');
          previousTime = millis;
        }
        if (row.attempt) {
          const previous = attempts.get(row.attempt.taskKey) ?? 0;
          requireValue(row.attempt.ordinal > previous, row.interactionId, 'duplicate or out-of-order attempt ordinal');
          if (episode.coverage.attempts === 'complete') {
            requireValue(row.attempt.ordinal === previous + 1, row.interactionId, 'attempt gap contradicts complete coverage');
          }
          attempts.set(row.attempt.taskKey, row.attempt.ordinal);
        }
      }

      const outcomesBySequence = new Map();
      for (const assertion of list(episode.outcomeAssertions, `${id}.outcomeAssertions`)) {
        fields(assertion, ['assertionId', 'dimension', 'value', 'interactionId', 'knownAt', 'occurredAt', 'evidenceRefs'], id);
        label(assertion.assertionId, `${id}.assertionId`);
        requireValue(!assertionIds.has(assertion.assertionId), id, 'duplicate outcome assertionId');
        assertionIds.add(assertion.assertionId);
        requireValue(Object.hasOwn(outcomeValues, assertion.dimension), assertion.assertionId, 'unknown outcome dimension');
        oneOf(assertion.value, outcomeValues[assertion.dimension], assertion.assertionId);
        const anchor = interactions.get(assertion.interactionId);
        requireValue(anchor?.episodeId === id, assertion.assertionId, 'outcome needs an interaction in the same episode');
        const known = within(assertion.knownAt, cutoff, `${assertion.assertionId}.knownAt`, Date.parse(anchor.knownAt));
        if (assertion.occurredAt !== undefined) {
          within(assertion.occurredAt, known, `${assertion.assertionId}.occurredAt`, start);
          requireValue(Date.parse(assertion.occurredAt) === Date.parse(anchor.occurredAt),
            assertion.assertionId, 'outcome occurrence must match its interaction anchor');
        }
        const supporting = refs(assertion.evidenceRefs, id, known, `${assertion.assertionId}.evidenceRefs`);
        requireValue(anchor.evidenceRefs.some(ref => supporting.has(ref.recordId)), assertion.assertionId, 'outcome must cite its anchor evidence');
        if (!outcomesBySequence.has(anchor.sequence)) outcomesBySequence.set(anchor.sequence, new Map());
        const group = outcomesBySequence.get(anchor.sequence);
        requireValue(!group.has(assertion.dimension), assertion.assertionId, 'duplicate outcome dimension for one interaction');
        group.set(assertion.dimension, assertion);
      }
      let closure;
      let exit;
      for (const row of rows) {
        const batch = outcomesBySequence.get(row.sequence);
        if (row.event?.kind === 'caseReopened') {
          requireValue(closure?.value === 'closed' && batch?.get('closureState')?.value === 'open',
            row.interactionId, 'reopen event needs a prior closure and explicit open assertion');
        }
        if (!batch) continue;
        if (batch.has('closureState')) closure = batch.get('closureState');
        if (batch.has('exitDisposition')) exit = batch.get('exitDisposition').value;
        requireValue(exit === undefined || exit === 'unknown' || closure?.value === 'closed',
          row.interactionId, 'final exit disposition requires closed state');
      }
      if (close !== undefined) {
        requireValue(closure?.value === 'closed' && Date.parse(closure.occurredAt) === close, id, 'closure timestamp must match final closed assertion');
      } else if (closure?.value === 'closed') {
        requireValue(closure.occurredAt === undefined, id, 'timed final closure is missing from the episode');
      }
      // Store all evidence for the episode in its explicit evidence inventory.
      for (const row of rows) {
        requireValue(row.evidenceRefs.every(ref => episodeEvidence.has(ref.recordId)), row.interactionId, 'interaction evidence missing from episode inventory');
      }
    }
    for (const [id, record] of records) {
      requireValue(usedEvidence.has(id) && episodes.get(record.episodeId).evidenceRefs.some(ref => ref.recordId === id),
        id, 'orphan evidence record');
    }
    return true;
  }


  const ruleVersion = 1;
  const labelValues = {
    sentiment: ['positive', 'neutral', 'negative'],
    effort: levels,
    priority: levels,
  };
  const iso = time => new Date(time).toISOString();
  const evidenceKey = ({ datasetNamespace, recordId }) => `${datasetNamespace}:${recordId}`;

  function groupBy(rows, key) {
    const groups = new Map();
    for (const row of rows) {
      const value = row[key];
      if (!groups.has(value)) groups.set(value, []);
      groups.get(value).push(row);
    }
    return groups;
  }

  function fieldCoverage(rows, idKey, isKnown) {
    const knownIds = [];
    const missingIds = [];
    for (const row of rows) (isKnown(row) ? knownIds : missingIds).push(row[idKey]);
    const status = !rows.length ? 'empty' : !knownIds.length ? 'unavailable' : missingIds.length ? 'partial' : 'complete';
    return { status, knownCount: knownIds.length, missingCount: missingIds.length, knownIds, missingIds };
  }

  function observationCoverage(rows) {
    return {
      stageClassification: fieldCoverage(rows, 'interactionId', row => row.stageId !== undefined),
      eventTimestamp: fieldCoverage(rows, 'interactionId', row => row.occurredAt !== undefined),
      memberAction: fieldCoverage(rows, 'interactionId', row => row.memberAction !== undefined),
      memberExpressions: fieldCoverage(rows, 'interactionId', row => row.expressions.length > 0),
      ...Object.fromEntries(Object.entries(labelValues).map(([name, labels]) => [
        name, {
          ...fieldCoverage(rows, 'interactionId', row => labels.includes(row[name])),
          validMembership: Object.fromEntries(labels.map(label => [
            label, rows.filter(row => row[name] === label).map(row => row.interactionId),
          ])),
        },
      ])),
    };
  }

  function episodeCoverage(episodes) {
    return {
      objective: fieldCoverage(episodes, 'episodeId', row => row.objective !== undefined),
      memberExpectations: fieldCoverage(episodes, 'episodeId', row => row.expectations.length > 0),
      outcomes: Object.fromEntries(Object.keys(outcomeValues).map(dimension => [dimension,
        Object.fromEntries(['known', 'unknown', 'unrecorded', 'unavailableAtCutoff', 'conflicting'].map(status => {
          const episodeIds = episodes.filter(row => row.outcomes[dimension].status === status).map(row => row.episodeId);
          return [status, { count: episodeIds.length, episodeIds }];
        })),
      ])),
    };
  }

  function displayQualification(checks) {
    const reasons = checks.filter(check => check.actual < check.required);
    return { status: reasons.length ? 'insufficientCoverage' : 'qualified', reasons };
  }

  function timeExclusions(row, cutoff) {
    const reasons = [];
    if (row.occurredAt !== undefined && Date.parse(row.occurredAt) > cutoff) reasons.push('occurredAfterCutoff');
    if (Date.parse(row.knownAt) > cutoff) reasons.push('knownAfterCutoff');
    return reasons;
  }

  function currentOutcomes(assertions, eligible, interactionsById) {
    return Object.fromEntries(Object.keys(outcomeValues).map(dimension => {
      const history = eligible.filter(item => item.dimension === dimension);
      if (!history.length) {
        return [dimension, { status: assertions.some(item => item.dimension === dimension) ? 'unavailableAtCutoff' : 'unrecorded' }];
      }
      // The authored interaction sequence orders observations, including untimed
      // ones. Timed anchors at the same instant have equal authority. Knowledge
      // time gates eligibility and never breaks a tie between simultaneous events.
      const latest = history.at(-1);
      const occurrence = item => {
        const timestamp = item.occurredAt ?? interactionsById.get(item.interactionId).occurredAt;
        return timestamp === undefined ? undefined : Date.parse(timestamp);
      };
      const at = occurrence(latest);
      const concurrent = at === undefined ? [latest] : history.filter(item => occurrence(item) === at);
      const assertionIds = concurrent.map(item => item.assertionId);
      if (concurrent.some(item => item.value !== latest.value)) return [dimension, { status: 'conflicting', assertionIds }];
      return [dimension, { status: latest.value === 'unknown' ? 'unknown' : 'known', value: latest.value, assertionIds }];
    }));
  }

  /**
   * project(fixture, { period, reportingCutoff, journeyIds } = {})
   * period is { startDate, endDate } (inclusive UTC calendar days) or null
   * for All Data. reportingCutoff is an optional inclusive UTC instant that
   * can narrow the view, including withholding feedback days after the cutoff.
   * Each selected episode is further limited by its own observed-through time.
   * journeyIds optionally selects stable definition IDs.
   * Invalid fixture data or options throw TypeError. Results are detached,
   * JSON-compatible snapshots. Count zero and empty membership are explicit;
   * omitted values have no usable assertion. Exclusions expose IDs/reasons only.
   */
  function project(fixture, options = {}) {
    validateFixture(fixture);
    fields(options, ['period', 'reportingCutoff', 'journeyIds'], 'projection options');
    const { period = null, reportingCutoff, journeyIds } = options;
    let firstDay = -Infinity;
    let endOfPeriod = Infinity;
    if (period !== null) {
      fields(period, ['startDate', 'endDate'], 'period');
      firstDay = calendarDate(period.startDate, 'period.startDate');
      const lastDay = calendarDate(period.endDate, 'period.endDate');
      requireValue(firstDay <= lastDay, 'period', 'startDate must be on or before endDate');
      endOfPeriod = lastDay + 86_400_000 - 1; // 23:59:59.999 UTC, inclusive.
    }
    const cutoff = Math.min(Date.parse(fixture.fixtureCutoffAt), endOfPeriod,
      reportingCutoff === undefined ? Infinity : utc(reportingCutoff, 'reportingCutoff'));
    const effectiveCutoff = iso(cutoff);
    const wanted = journeyIds === undefined ? new Set(fixture.definitions.map(row => row.journeyId))
      : new Set(list(journeyIds, 'journeyIds'));
    for (const id of wanted) {
      requireValue(fixture.definitions.some(row => row.journeyId === id), 'journeyIds', 'unknown journey definition');
    }
    const dataset = { datasetNamespace: fixture.datasetNamespace, fixtureVersion: fixture.fixtureVersion };
    const interactionsByEpisode = groupBy(fixture.interactions, 'episodeId');
    const recordsByEpisode = groupBy(fixture.evidenceRecords, 'episodeId');
    const eligibleEvidenceKeys = new Set();
    const excludedEpisodes = [];
    const selectedEpisodes = [];
    for (const episode of fixture.episodes) {
      const day = Date.parse(episode.feedbackDate);
      const reasons = [];
      if (!wanted.has(episode.journeyId)) reasons.push('journeyNotSelected');
      if (day < firstDay || day > endOfPeriod) reasons.push('outsidePeriod');
      if (day > cutoff && day <= endOfPeriod) reasons.push('feedbackAfterCutoff');
      if (reasons.length) excludedEpisodes.push({ episodeId: episode.episodeId, journeyId: episode.journeyId, reasons });
      else selectedEpisodes.push(episode);
    }

    // Membership uses IDs scoped by the namespace on this contract. Future
    // metric rules can add numerator and denominator alongside eligible.
    function evidenceContract(ruleId, unit, episodeViews, rows, records, coverage, excluded, scope = {}) {
      return {
        ...dataset, ...scope, period, effectiveCutoff: scope.effectiveCutoff ?? effectiveCutoff,
        episodeCutoffs: episodeViews.map(row => ({ episodeId: row.episodeId, effectiveCutoff: row.effectiveCutoff })),
        ruleId, ruleVersion, populationUnit: unit,
        availability: (unit === 'episode' ? episodeViews : rows).length ? 'available' : 'empty',
        membership: { eligible: {
          episodeIds: episodeViews.map(row => row.episodeId),
          interactionIds: rows.map(row => row.interactionId),
          evidenceRecordIds: records.map(row => row.recordId),
        } },
        excluded, coverage,
      };
    }

    function projectEpisode(episode) {
      const episodeId = episode.episodeId;
      const asOf = Math.min(cutoff, Date.parse(episode.observedThroughAt));
      const episodeScope = { journeyId: episode.journeyId, effectiveCutoff: iso(asOf) };
      const rawRows = [...interactionsByEpisode.get(episodeId)].sort((a, b) => a.sequence - b.sequence);
      const interactionsById = new Map(rawRows.map(row => [row.interactionId, row]));
      const rawRecords = recordsByEpisode.get(episodeId);
      const records = rawRecords.filter(row => Date.parse(row.knownAt) <= asOf);
      const recordKeys = new Set(records.map(evidenceKey));
      for (const key of recordKeys) eligibleEvidenceKeys.add(key);

      const supports = refs => refs.every(ref => recordKeys.has(evidenceKey(ref)));
      const eligibleClaim = claim => claim !== undefined && supports(claim.evidenceRefs);
      const excluded = { interactions: [], evidenceRecords: [], outcomeAssertions: [], claims: [] };
      for (const record of rawRecords) {
        if (!recordKeys.has(evidenceKey(record))) excluded.evidenceRecords.push({
          evidenceRecordId: record.recordId, reasons: ['knownAfterCutoff'],
        });
      }

      const eligibleRows = rawRows.filter(row => {
        const reasons = timeExclusions(row, asOf);
        if (!supports(row.evidenceRefs) || !supports(row.feedbackRefs)) reasons.push('supportUnavailable');
        if (reasons.length) excluded.interactions.push({ interactionId: row.interactionId, reasons });
        return reasons.length === 0;
      });
      const eligibleIds = new Set(eligibleRows.map(row => row.interactionId));

      function safeClaim(claim, field, position = {}) {
        if (eligibleClaim(claim)) return claim;
        if (claim !== undefined) excluded.claims.push({ field, ...position, reasons: ['supportUnavailable'] });
        return undefined;
      }

      const interactions = eligibleRows.map(row => {
        const { memberAction, expressions, attempt, handoff, interactionOutcome, stageMilestone, event, ...core } = row;
        const position = { interactionId: row.interactionId };
        const view = { ...core,
          expressions: (expressions ?? []).map((claim, index) => safeClaim(claim, 'expression', { ...position, index })).filter(Boolean) };
        if (row.occurredAt !== undefined) view.isEarlierContext = Date.parse(row.occurredAt) < firstDay;
        for (const [field, claim] of Object.entries({ memberAction, attempt, interactionOutcome, stageMilestone, event })) {
          const allowed = safeClaim(claim, field, position);
          if (allowed) view[field] = allowed;
        }
        const allowedHandoff = safeClaim(handoff, 'handoff', position);
        if (allowedHandoff) {
          const { targetInteractionId, ...routing } = allowedHandoff;
          view.handoff = routing;
          if (eligibleIds.has(targetInteractionId)) view.handoff.targetInteractionId = targetInteractionId;
          else if (targetInteractionId !== undefined) view.handoff.targetAvailability = 'unavailableAtCutoff';
        }
        return view;
      });

      const outcomeAssertions = episode.outcomeAssertions.filter(assertion => {
        const reasons = timeExclusions(assertion, asOf);
        if (!eligibleIds.has(assertion.interactionId)) reasons.push('anchorUnavailable');
        if (!supports(assertion.evidenceRefs)) reasons.push('supportUnavailable');
        if (reasons.length) excluded.outcomeAssertions.push({ assertionId: assertion.assertionId, reasons });
        return reasons.length === 0;
      }).sort((a, b) => interactionsById.get(a.interactionId).sequence - interactionsById.get(b.interactionId).sequence
        || a.dimension.localeCompare(b.dimension, 'en'));
      const outcomes = currentOutcomes(episode.outcomeAssertions, outcomeAssertions, interactionsById);
      const objective = safeClaim(episode.objective, 'objective');
      const expectations = (episode.expectations ?? []).map((claim, index) =>
        safeClaim(claim, 'expectation', { index })).filter(Boolean);
      const view = {
        episodeId, feedbackDate: episode.feedbackDate, ...episodeScope, provenance: episode.provenance,
        evidenceRefs: episode.evidenceRefs.filter(ref => recordKeys.has(evidenceKey(ref))),
        interactions, outcomes, outcomeAssertions, ...(objective ? { objective } : {}), expectations,
      };
      if (interactions.some(row => row.occurredAt !== undefined && Date.parse(row.occurredAt) === Date.parse(episode.startedAt))) {
        view.startedAt = episode.startedAt;
      }
      if (outcomes.closureState.value === 'closed') {
        const latest = outcomeAssertions.findLast(row => outcomes.closureState.assertionIds.includes(row.assertionId));
        if (latest.occurredAt !== undefined) view.closedAt = latest.occurredAt;
      }

      // A complete authored path may have only partial coverage at an earlier
      // cutoff. Missing observations never establish no attempt/contact/handoff.
      const capture = Object.fromEntries(Object.entries(episode.coverage).map(([field, state]) => [
        field, state === 'complete' && excluded.interactions.length ? (interactions.length ? 'partial' : 'unknown') : state,
      ]));
      const coverage = { capture, ...observationCoverage(interactions), ...episodeCoverage([view]) };
      return { ...view, coverage, counts: { interactionCount: interactions.length, evidenceRecordCount: records.length },
        evidence: evidenceContract('journey.v2.episodeAsOf', 'episode', [view], interactions, records, coverage, excluded, episodeScope) };
    }

    const episodeViews = selectedEpisodes.map(projectEpisode);
    const viewsByJourney = groupBy(episodeViews, 'journeyId');
    const evidenceRecords = fixture.evidenceRecords.filter(record => eligibleEvidenceKeys.has(evidenceKey(record)));
    const eligibleRecordsByEpisode = groupBy(evidenceRecords, 'episodeId');
    const collectExclusions = rows => Object.fromEntries(['interactions', 'evidenceRecords', 'outcomeAssertions', 'claims']
      .map(key => [key, rows.flatMap(row => row.evidence.excluded[key].map(item => ({ episodeId: row.episodeId, ...item })))]));
    function populationCoverage(episodes, interactions) {
      const capture = Object.fromEntries(['path', 'attempts', 'assistedContacts', 'handoffs'].map(field => [
        field, Object.fromEntries(coverageValues.map(state => {
          const episodeIds = episodes.filter(episode => episode.coverage.capture[field] === state).map(episode => episode.episodeId);
          return [state, { count: episodeIds.length, episodeIds }];
        })),
      ]));
      return { capture, ...observationCoverage(interactions), ...episodeCoverage(episodes) };
    }
    const countsFor = (episodes, rows, records) =>
      ({ episodeCount: episodes.length, interactionCount: rows.length, evidenceRecordCount: records.length });

    const journeys = fixture.definitions.filter(definition => wanted.has(definition.journeyId)).map(definition => {
      const { journeyId, referenceStages, qualification } = definition;
      const episodes = viewsByJourney.get(journeyId) ?? [];
      const interactions = episodes.flatMap(row => row.interactions);
      const records = episodes.flatMap(row => eligibleRecordsByEpisode.get(row.episodeId) ?? []);
      const excluded = { episodes: excludedEpisodes.filter(row => row.journeyId === journeyId), ...collectExclusions(episodes) };
      const coverage = populationCoverage(episodes, interactions);
      const byStage = groupBy(interactions, 'stageId');
      const rawById = new Map(episodes.flatMap(row => interactionsByEpisode.get(row.episodeId)).map(row => [row.interactionId, row]));
      const excludedRecordIds = new Set(excluded.evidenceRecords.map(row => row.evidenceRecordId));

      function stagePopulation(stageId) {
        const rows = byStage.get(stageId) ?? [];
        const episodeIds = new Set(rows.map(row => row.episodeId));
        const members = episodes.filter(row => episodeIds.has(row.episodeId));
        const recordIds = new Set(rows.flatMap(row => {
          const details = [row.memberAction, row.attempt, row.handoff, row.interactionOutcome, row.stageMilestone, row.event, ...row.expressions];
          return [...row.evidenceRefs, ...details.flatMap(claim => claim?.evidenceRefs ?? [])].map(ref => ref.recordId);
        }));
        const stageRecords = records.filter(record => recordIds.has(record.recordId));
        const withheld = excluded.interactions.filter(row => rawById.get(row.interactionId).stageId === stageId);
        const withheldRecords = new Set(withheld.flatMap(row => rawById.get(row.interactionId).evidenceRefs.map(ref => ref.recordId))
          .filter(id => excludedRecordIds.has(id)));
        const stageCoverage = observationCoverage(rows);
        const stage = {
          counts: countsFor(members, rows, stageRecords), coverage: stageCoverage,
          evidence: evidenceContract('journey.v2.stageMembership', 'interaction', members, rows, stageRecords, stageCoverage,
            { interactions: withheld, evidenceRecords: excluded.evidenceRecords.filter(row => withheldRecords.has(row.evidenceRecordId)) },
            { journeyId, ...(stageId === undefined ? {} : { stageId }) }),
        };
        if (stageId === undefined) return { kind: 'unclassified', ...stage };
        const contributors = new Set(rows.filter(row => labelValues.sentiment.includes(row.sentiment)).map(row => row.episodeId));
        return { stageId, ...stage, sentimentQualification: displayQualification([
          { rule: 'validSentimentObservations', actual: stageCoverage.sentiment.knownCount, required: qualification.minValidLabelsPerStage },
          { rule: 'distinctSentimentEpisodes', actual: contributors.size, required: qualification.minDistinctEpisodesPerSentimentStage },
        ]) };
      }

      const stages = referenceStages.map(row => stagePopulation(row.stageId));
      const unclassifiedStage = stagePopulation(undefined);
      return {
        definition, episodes, stages, unclassifiedStage, coverage,
        counts: { ...countsFor(episodes, interactions, records), unclassifiedInteractionCount: unclassifiedStage.counts.interactionCount },
        mapQualification: displayQualification([
          { rule: 'eligibleEpisodes', actual: episodes.length, required: qualification.minEpisodes },
          { rule: 'observedReferenceStages', actual: stages.filter(row => row.counts.interactionCount).length, required: qualification.minObservedStages },
        ]),
        evidence: evidenceContract('journey.v2.journeyMembership', 'episode', episodes, interactions, records, coverage, excluded, { journeyId }),
      };
    });

    const interactions = episodeViews.flatMap(row => row.interactions);
    const coverage = populationCoverage(episodeViews, interactions);
    const excluded = { episodes: excludedEpisodes, ...collectExclusions(episodeViews) };
    // The fixture is plain data. Detach nested authored objects so changes to
    // returned text, spans, or metadata cannot affect the input or later calls.
    return JSON.parse(JSON.stringify({
      ...dataset, schemaVersion: fixture.schemaVersion, projectionVersion: ruleVersion,
      period, effectiveCutoff, ...(reportingCutoff === undefined ? {} : { reportingCutoff: iso(Date.parse(reportingCutoff)) }),
      availableJourneyDefinitions: fixture.definitions,
      journeys, evidenceRecords, coverage,
      counts: { ...countsFor(episodeViews, interactions, evidenceRecords), unclassifiedInteractionCount: coverage.stageClassification.missingCount },
      evidence: evidenceContract('journey.v2.cohortMembership', 'episode', episodeViews, interactions, evidenceRecords, coverage, excluded),
    }));
  }

  window.FEEDBACK_JOURNEY_MODEL_V2 = { validateFixture, project };
})();
