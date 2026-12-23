/* Offline metrics for a PD.2Q.3A journey projection. No fixture or runtime access. */
(() => {
  const ruleVersion = 1;
  const labels = {
    sentiment: ['positive', 'neutral', 'negative'],
    effort: ['low', 'medium', 'high'],
    priority: ['low', 'medium', 'high'],
  };
  const dimensions = {
    objectiveCompletion: ['achieved', 'partiallyAchieved', 'notAchieved'],
    issueResolution: ['resolved', 'unresolved'],
    closureState: ['open', 'closed'],
    exitDisposition: ['completed', 'abandoned', 'endedUnresolved', 'referredOut', 'other'],
    workaroundUse: ['used', 'notUsed'],
  };
  const outcomeStatuses = ['unknown', 'unrecorded', 'unavailableAtCutoff', 'conflicting'];
  const expressionKinds = ['thought', 'concern', 'expectation', 'emotion'];
  const unique = values => [...new Set(values)];
  const recordIds = refs => refs.map(ref => ref.recordId);

  function groupBy(rows, keyOf) {
    const groups = new Map();
    for (const row of rows) {
      const key = keyOf(row);
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(row);
    }
    return groups;
  }

  function subject(id, episodeId, interactions = [], evidenceRecordIds = [], assertionIds = []) {
    return { id, episodeId, interactionIds: interactions.map(row => row.interactionId), evidenceRecordIds, assertionIds };
  }

  function interactionSubject(row, refs = row.evidenceRefs) {
    return subject(row.interactionId, row.episodeId, [row], recordIds(refs));
  }

  function membership(members) {
    return {
      memberIds: unique(members.map(row => row.id)),
      episodeIds: unique(members.map(row => row.episodeId)),
      interactionIds: unique(members.flatMap(row => row.interactionIds)),
      evidenceRecordIds: unique(members.flatMap(row => row.evidenceRecordIds)),
      assertionIds: unique(members.flatMap(row => row.assertionIds)),
    };
  }

  function exclusion(member, ...reasons) {
    return { ...member, reasons };
  }

  // The projection supplies scope and historical exclusions. Metric-specific
  // exclusions describe why an eligible observation could not enter a rule.
  function scopedMetrics(scope) {
    return function metric(metricId, populationUnit, eligible, numerator, options = {}) {
      const { denominator, exclusions = [], coverage, limitations = [], reason, value,
        unit = 'count', components } = options;
      const unavailable = reason ?? (denominator?.length === 0 && unit !== 'count'
        ? (eligible.length ? 'zeroDenominator' : 'emptyPopulation') : undefined);
      const { datasetNamespace, fixtureVersion, journeyId, stageId, period, effectiveCutoff, episodeCutoffs, excluded } = scope;
      return {
        metricId, ruleId: `journey.v2.metric.${metricId}`, ruleVersion,
        unit, value: unavailable ? undefined : (value ?? (unit === 'count' ? numerator.length : numerator.length / denominator.length)),
        availability: unavailable ? 'unavailable' : 'available',
        ...(unavailable ? { unavailabilityReason: unavailable } : {}),
        datasetNamespace, fixtureVersion, journeyId, ...(stageId === undefined ? {} : { stageId }),
        period, effectiveCutoff, episodeCutoffs, populationUnit,
        populationAvailability: eligible.length ? 'available' : 'empty',
        membership: {
          eligible: membership(eligible), numerator: membership(numerator),
          ...(denominator ? { denominator: membership(denominator) } : {}),
          ...(components ? { components: Object.fromEntries(Object.entries(components).map(([key, values]) => [key, membership(values)])) } : {}),
        },
        excluded: { projection: excluded, calculation: exclusions },
        coverage: coverage ?? { eligibleCount: eligible.length },
        limitations,
      };
    };
  }

  function distribution(metric, rows, field) {
    const members = rows.map(row => interactionSubject(row));
    const classified = Object.fromEntries(labels[field].map(label => [label,
      rows.filter(row => row[field] === label).map(row => interactionSubject(row)),
    ]));
    const valid = rows.filter(row => labels[field].includes(row[field])).map(row => interactionSubject(row));
    const missing = rows.filter(row => !labels[field].includes(row[field])).map(row => interactionSubject(row));
    const exclusions = missing.map(member => exclusion(member, 'missingClassification'));
    const coverage = { validCount: valid.length, missingCount: missing.length, totalEligible: members.length };
    const buckets = Object.fromEntries(Object.entries(classified).map(([label, matching]) => [label, {
      count: metric(`${field}.${label}.count`, 'interaction', members, matching, { coverage }),
      share: metric(`${field}.${label}.share`, 'interaction', members, matching,
        { unit: 'share', denominator: valid, exclusions, coverage }),
    }]));
    return {
      result: {
        total: metric(`${field}.total`, 'interaction', members, members, { coverage }),
        valid: metric(`${field}.valid`, 'interaction', members, valid, { coverage, exclusions }),
        missing: metric(`${field}.missing`, 'interaction', members, missing, { coverage }),
        buckets,
      },
      members, classified, valid, exclusions, coverage,
    };
  }

  function sentimentIndex(metric, sentiment, qualification) {
    const { positive, neutral, negative } = sentiment.classified;
    const signed = sentiment.valid.length ? (positive.length - negative.length) / sentiment.valid.length : undefined;
    return {
      ...metric('sentiment.index', 'interaction', sentiment.members, [...positive, ...negative], {
        denominator: sentiment.valid, unit: 'index', value: signed, exclusions: sentiment.exclusions,
        components: { positive, neutral, negative },
        coverage: { ...sentiment.coverage, positiveCount: positive.length, neutralCount: neutral.length, negativeCount: negative.length,
          distinctContributingEpisodes: unique(sentiment.valid.map(row => row.episodeId)).length },
        limitations: ['Signed balance of classified observations. This is not a psychological emotion score.'],
      }),
      displayQualification: { status: qualification.status, reasons: qualification.reasons.map(row => ({ ...row })) },
    };
  }

  function experienceEpisodes(metric, episodes, field, target) {
    const observations = episodes.map(episode => {
      const valid = episode.interactions.filter(row => labels[field].includes(row[field]));
      const hits = valid.filter(row => row[field] === target);
      const complete = episode.coverage.capture.path === 'complete' && valid.length > 0 && valid.length === episode.interactions.length;
      return {
        all: subject(episode.episodeId, episode.episodeId, valid, recordIds(valid.flatMap(row => row.evidenceRefs))),
        observed: subject(episode.episodeId, episode.episodeId, hits, recordIds(hits.flatMap(row => row.evidenceRefs))),
        hit: hits.length > 0, measured: hits.length > 0 || complete, validCount: valid.length, complete,
      };
    });
    const eligible = observations.map(row => row.all);
    const hits = observations.filter(row => row.hit).map(row => row.observed);
    const denominator = observations.filter(row => row.measured).map(row => row.all);
    const coverage = {
      episodeCount: observations.length, fullyClassifiedCompletePaths: observations.filter(row => row.complete).length,
      episodesWithValidClassification: observations.filter(row => row.validCount > 0).length,
      rateEligibleEpisodes: denominator.length,
    };
    const name = `episodes.${field}.${target}`;
    return {
      count: metric(`${name}.count`, 'episode', eligible, hits, { coverage }),
      share: metric(`${name}.share`, 'episode', eligible, hits, {
        unit: 'share', denominator, coverage, exclusions: observations.filter(row => !row.measured)
          .map(row => exclusion(row.all, row.validCount ? 'incompleteClassificationOrPath' : 'noValidClassification')),
        limitations: ['A recorded matching label establishes presence. A nonmatching episode needs a complete path with every observed interaction classified.'],
      }),
    };
  }

  function stageMeasures(metric, journeyPopulationMetric, stage, criterion, rows, episodes, episodeMembers, journeyHigh) {
    const stageId = stage.stageId;
    const stageRows = rows.filter(row => row.stageId === stageId);
    const sentiment = distribution(metric, stageRows, 'sentiment');
    const effort = distribution(metric, stageRows, 'effort');
    const priority = distribution(metric, stageRows, 'priority');
    const paths = groupBy(stageRows, row => row.episodeId);
    const reached = episodes.filter(row => paths.has(row.episodeId)).map(row => {
      const observed = paths.get(row.episodeId);
      return subject(row.episodeId, row.episodeId, observed, recordIds(observed.flatMap(item => item.evidenceRefs)));
    });
    const reach = journeyPopulationMetric('stage.recordedReach', 'episode', episodeMembers, reached, {
      unit: 'share', denominator: episodeMembers, coverage: { selectedEpisodeCount: episodes.length, path: groupsOfCoverage(episodes, 'path') },
      limitations: ['Recorded stage reach. Absence of a stage observation does not establish bypass or abandonment. An episode may appear at several stages.'],
    });

    return {
      sentiment: sentiment.result, effort: effort.result, priority: priority.result,
      highEffortShare: effort.result.buckets.high.share, highPriorityShare: priority.result.buckets.high.share,
      highEffortConcentration: journeyPopulationMetric('stage.highEffortConcentration', 'interaction', journeyHigh, effort.classified.high, {
        unit: 'share', denominator: journeyHigh, reason: journeyHigh.length ? undefined : 'noHighEffort',
        coverage: { journeyHighEffortCount: journeyHigh.length, bucket: stageId === undefined ? 'unclassified' : stageId },
        limitations: ['Share of all eligible High-effort interactions in the journey. This includes the unclassified bucket.'],
      }),
      ...(stageId === undefined ? {} : {
        sentimentIndex: sentimentIndex(metric, sentiment, stage.sentimentQualification),
        recordedReach: reach,
        completion: stageCompletion(metric, criterion, reached, paths),
      }),
      expressions: expressionMetrics(metric, stageRows, []),
    };
  }

  function stageCompletion(metric, criterion, reached, paths) {
    const completed = [];
    const unknown = [];
    const inapplicable = [];
    for (const member of reached) {
      const milestones = paths.get(member.id).filter(row => row.stageMilestone?.value === 'stageCompleted');
      if (!criterion) inapplicable.push(member);
      else if (milestones.length) completed.push(subject(member.id, member.id, milestones,
        recordIds(milestones.flatMap(row => row.stageMilestone.evidenceRefs))));
      else unknown.push(member);
    }
    const coverage = { criterion, reachedCount: reached.length, knownCount: completed.length, unknownCount: unknown.length,
      inapplicableCount: inapplicable.length, supportsExplicitNoncompletion: false };
    return {
      completed: metric('stage.completion.completed', 'episode', reached, completed, { coverage }),
      noncompleted: metric('stage.completion.noncompleted', 'episode', reached, [],
        { reason: 'explicitNoncompletionUnsupported', coverage }),
      unknown: metric('stage.completion.unknown', 'episode', reached, unknown, { coverage }),
      inapplicable: metric('stage.completion.inapplicable', 'episode', reached, inapplicable, { coverage }),
      share: metric('stage.completion.share', 'episode', reached, completed, {
        unit: 'share', denominator: completed, coverage,
        exclusions: [...unknown.map(row => exclusion(row, 'noExplicitCompletionStatus')),
          ...inapplicable.map(row => exclusion(row, 'noCompletionCriterion'))],
        reason: !criterion ? 'noCompletionCriterion' : unknown.length ? 'insufficientCompletionStatus' : undefined,
        limitations: ['V2 labels explicit completion only. A missing milestone does not establish noncompletion. A rate is available only when every reaching episode has known status.'],
      }),
    };
  }

  function groupsOfCoverage(episodes, field) {
    return Object.fromEntries(['complete', 'partial', 'unknown', 'notApplicable'].map(status => {
      const episodeIds = episodes.filter(row => row.coverage.capture[field] === status).map(row => row.episodeId);
      return [status, { count: episodeIds.length, episodeIds }];
    }));
  }

  function observedPairs(episodes) {
    return episodes.flatMap(episode => episode.interactions.slice(1).map((destination, index) => {
      const origin = episode.interactions[index];
      const pairId = `${origin.interactionId}:${destination.interactionId}`;
      const endpoints = [origin, destination];
      return { episodeId: episode.episodeId, origin, destination, adjacent: destination.sequence === origin.sequence + 1,
        member: subject(pairId, episode.episodeId, endpoints, recordIds(endpoints.flatMap(row => row.evidenceRefs))) };
    }));
  }

  function observedPaths(metric, pairs, episodes, episodeMembers, referenceStages) {
    const stageOrder = new Map(referenceStages.map(row => [row.stageId, row.referenceOrder]));
    const allowed = pairs.filter(pair => pair.adjacent && pair.origin.stageId !== undefined && pair.destination.stageId !== undefined);
    const transitions = allowed.map(({ origin, destination, member, episodeId }) => ({
      episodeId, fromStageId: origin.stageId, toStageId: destination.stageId,
      originInteractionId: origin.interactionId, destinationInteractionId: destination.interactionId,
      backward: stageOrder.get(destination.stageId) < stageOrder.get(origin.stageId), evidenceRecordIds: member.evidenceRecordIds,
    }));
    const excluded = pairs.filter(pair => !allowed.includes(pair)).map(pair =>
      exclusion(pair.member, ...[!pair.adjacent && 'sequenceGap',
        (pair.origin.stageId === undefined || pair.destination.stageId === undefined) && 'unclassifiedEndpoint'].filter(Boolean)));
    const byEpisode = groupBy(transitions, row => row.episodeId);
    const paths = episodes.map(episode => {
      const seen = new Set();
      const visits = episode.interactions.map(row => {
        const repeated = row.stageId !== undefined && seen.has(row.stageId);
        if (row.stageId !== undefined) seen.add(row.stageId);
        return { interactionId: row.interactionId, sequence: row.sequence, stageId: row.stageId,
          classification: row.stageId === undefined ? 'unclassified' : 'referenceStage', repeated };
      });
      return { episodeId: episode.episodeId, coverage: episode.coverage.capture.path, visits,
        transitions: byEpisode.get(episode.episodeId) ?? [] };
    });
    const observed = paths.filter(path => path.visits.length > 0);
    const keys = groupBy(observed, path => JSON.stringify(path.visits.map(row => [row.sequence, row.stageId ?? null])));
    const episodeById = new Map(episodes.map(row => [row.episodeId, row]));
    const patterns = [...keys.values()].map(group => {
      const episodeIds = group.map(path => path.episodeId);
      const subset = group.map(path => episodeById.get(path.episodeId));
      return {
        visits: group[0].visits.map(({ sequence, stageId, classification }) => ({ sequence, stageId, classification })),
        episodeIds, coverage: groupsOfCoverage(subset, 'path'),
        count: metric('path.patternEpisodes', 'episode', episodeMembers, subset.map(row => interactionPathSubject(row))),
      };
    });
    const pairMembers = pairs.map(row => row.member);
    const transitionMembers = allowed.map(row => row.member);
    const backwardMembers = allowed.filter(pair =>
      stageOrder.get(pair.destination.stageId) < stageOrder.get(pair.origin.stageId)).map(row => row.member);
    const coverage = { path: groupsOfCoverage(episodes, 'path') };
    return {
      paths, patterns,
      transitionCount: metric('path.transitions', 'adjacentPair', pairMembers, transitionMembers, { exclusions: excluded, coverage }),
      backwardCount: metric('path.backwardTransitions', 'adjacentPair', pairMembers, backwardMembers,
        { denominator: transitionMembers, exclusions: excluded, coverage }),
      repeatedStageVisits: metric('path.repeatedStageVisits', 'interaction',
        episodes.flatMap(row => row.interactions.map(interaction => interactionSubject(interaction))),
        observed.flatMap(path => {
          const repeats = new Set(path.visits.filter(row => row.repeated).map(row => row.interactionId));
          return episodeById.get(path.episodeId).interactions.filter(row => repeats.has(row.interactionId)).map(row => interactionSubject(row));
        }), { coverage, limitations: ['Counts observed repeat visits. An incomplete path can omit other visits.'] }),
    };
  }

  function interactionPathSubject(episode) {
    return subject(episode.episodeId, episode.episodeId, episode.interactions, recordIds(episode.interactions.flatMap(row => row.evidenceRefs)));
  }

  function channelChanges(metric, pairs, episodes) {
    const candidates = pairs.map(pair => {
      const { origin, destination } = pair;
      const reasons = [];
      if (!pair.adjacent) reasons.push('sequenceGap');
      if (origin.touchpoint === undefined) reasons.push('unknownOriginTouchpoint');
      if (destination.touchpoint === undefined) reasons.push('unknownDestinationTouchpoint');
      return { ...pair, reasons };
    });
    const eligible = candidates.filter(row => !row.reasons.length);
    const changed = eligible.filter(row => row.origin.touchpoint !== row.destination.touchpoint);
    const exclusions = candidates.filter(row => row.reasons.length).map(row => exclusion(row.member, ...row.reasons));
    const coverage = { knownAdjacentPairs: eligible.length, excludedPairs: exclusions.length, path: groupsOfCoverage(episodes, 'path') };
    const population = candidates.map(row => row.member);
    return {
      count: metric('channel.recordedChanges', 'adjacentPair', population, changed.map(row => row.member), {
        denominator: eligible.map(row => row.member), coverage, exclusions,
        limitations: ['A change between consecutive recorded touchpoints does not establish a verified handoff.'],
      }),
      knownAdjacentPairs: metric('channel.knownAdjacentPairs', 'adjacentPair', population, eligible.map(row => row.member), { coverage, exclusions }),
      changes: changed.map(({ origin, destination, episodeId, member }) => ({
        episodeId, origin: origin.touchpoint, destination: destination.touchpoint,
        originInteractionId: origin.interactionId, destinationInteractionId: destination.interactionId,
        evidenceRecordIds: member.evidenceRecordIds,
      })),
    };
  }

  function captureShare(metric, name, candidates, field, needsRecordedEvent) {
    const eligible = candidates.map(row => row.episodeMember);
    const included = candidates.filter(row => row.capture === 'complete' && (!needsRecordedEvent || row.recorded > 0));
    const exclusions = candidates.filter(row => !included.includes(row)).map(row => exclusion(row.episodeMember,
      row.capture !== 'complete' ? `capture:${row.capture}` : 'noRecordedFirstEvent'));
    const coverage = { capture: groupsOfCoverage(candidates.map(row => row.episode), field),
      eligibleForShare: included.length, requiresFirstRecordedEvent: needsRecordedEvent };
    return metric(name, 'episode', eligible, included.filter(row => row.match).map(row => row.hitMember), {
      unit: 'share', denominator: included.map(row => row.episodeMember), exclusions, coverage,
      reason: candidates.length && candidates.every(row => row.capture === 'notApplicable') ? 'unsupported' : undefined,
      limitations: [needsRecordedEvent
        ? 'Share among episodes with complete applicable capture and at least one recorded event of this type.'
        : 'Share among episodes with complete applicable capture. Known events in partial paths remain in recorded counts.'],
    });
  }

  function eventCaptureReason(episodes, field, observations) {
    if (episodes.length && episodes.every(row => row.coverage.capture[field] === 'notApplicable')) return 'unsupported';
    if (!observations.length && episodes.length && episodes.every(row => row.coverage.capture[field] !== 'complete')) return 'insufficientCapture';
    return undefined;
  }

  function assistedContacts(metric, episodes) {
    const assistedRows = [];
    const contactMembers = [];
    const multiple = [];
    const repeats = [];
    const assistedEpisodes = [];
    const repeatEpisodes = [];
    const contacts = [];
    const candidates = [];
    for (const episode of episodes) {
      const rows = episode.interactions.filter(row => row.assistedContactId !== undefined);
      const grouped = groupBy(rows, row => row.assistedContactId);
      const members = [...grouped].map(([id, interactions]) => {
        const member = subject(id, episode.episodeId, interactions, recordIds(interactions.flatMap(row => row.evidenceRefs)));
        contacts.push({ contactId: id, episodeId: episode.episodeId, interactionIds: member.interactionIds,
          evidenceRecordIds: member.evidenceRecordIds, capture: episode.coverage.capture.assistedContacts });
        if (interactions.length > 1) multiple.push(member);
        return member;
      });
      const additional = members.slice(1);
      const episodeMember = interactionPathSubject(episode);
      const hitMember = subject(episode.episodeId, episode.episodeId, rows, recordIds(rows.flatMap(row => row.evidenceRefs)));
      if (members.length) assistedEpisodes.push(hitMember);
      if (additional.length) repeatEpisodes.push(hitMember);
      assistedRows.push(...rows.map(row => interactionSubject(row)));
      contactMembers.push(...members);
      repeats.push(...additional);
      candidates.push({ episode, episodeMember, hitMember, recorded: members.length,
        capture: episode.coverage.capture.assistedContacts });
    }
    const eligible = candidates.map(row => row.episodeMember);
    const coverage = { capture: groupsOfCoverage(episodes, 'assistedContacts') };
    const reason = eventCaptureReason(episodes, 'assistedContacts', contactMembers);
    const recorded = { coverage, reason, limitations: ['Explicit assisted contact IDs only. Counts from partial capture are recorded observations.'] };
    return {
      assistedInteractions: metric('assistance.interactions', 'interaction',
        episodes.flatMap(row => row.interactions.map(item => interactionSubject(item))), assistedRows, recorded),
      distinctContacts: metric('assistance.contacts', 'assistedContact', contactMembers, contactMembers, recorded),
      multipleInteractionContacts: metric('assistance.multipleInteractionContacts', 'assistedContact', contactMembers, multiple, recorded),
      assistedEpisodes: metric('assistance.episodes', 'episode', eligible, assistedEpisodes, recorded),
      assistedEpisodeShare: captureShare(metric, 'assistance.episodeShare',
        candidates.map(row => ({ ...row, match: row.recorded > 0 })), 'assistedContacts', false),
      additionalContacts: metric('assistance.additionalRecordedContacts', 'assistedContact', contactMembers, repeats, {
        ...recorded, limitations: ['Distinct recorded contacts beyond the first recorded contact per episode. Partial capture cannot establish the complete number of repeat contacts.'],
      }),
      repeatContactEpisodes: metric('assistance.repeatContactEpisodes', 'episode', eligible, repeatEpisodes, recorded),
      repeatContactEpisodeShare: captureShare(metric, 'assistance.repeatContactEpisodeShare',
        candidates.map(row => ({ ...row, match: row.recorded > 1 })), 'assistedContacts', true),
      contacts,
    };
  }

  function attempts(metric, episodes, supported) {
    const allAttempts = [];
    const repeatedAttempts = [];
    const repeatEpisodes = [];
    const attempts = [];
    const candidates = [];
    for (const episode of episodes) {
      const rows = episode.interactions.filter(row => row.attempt !== undefined);
      const members = [...groupBy(rows, row => JSON.stringify([row.attempt.taskKey, row.attempt.ordinal])).values()].map(matches => {
        const { taskKey, ordinal } = matches[0].attempt;
        const member = subject(JSON.stringify([episode.episodeId, taskKey, ordinal]), episode.episodeId, matches,
          recordIds(matches.flatMap(row => row.attempt.evidenceRefs)));
        return { member, taskKey, ordinal };
      });
      const repeats = members.filter(row => row.ordinal > 1).map(row => row.member);
      const hitMember = subject(episode.episodeId, episode.episodeId,
        rows.filter(row => row.attempt.ordinal > 1), repeats.flatMap(row => row.evidenceRecordIds));
      candidates.push({ episode, episodeMember: interactionPathSubject(episode), hitMember,
        capture: episode.coverage.capture.attempts, recorded: members.length, match: repeats.length > 0 });
      if (repeats.length) repeatEpisodes.push(hitMember);
      repeatedAttempts.push(...repeats);
      allAttempts.push(...members.map(row => row.member));
      attempts.push(...members.map(({ member, taskKey, ordinal }) => ({
        attemptId: member.id, episodeId: episode.episodeId, taskKey, ordinal, interactionIds: member.interactionIds,
        evidenceRecordIds: member.evidenceRecordIds,
      })));
    }
    const coverage = { capture: groupsOfCoverage(episodes, 'attempts') };
    const reason = supported ? eventCaptureReason(episodes, 'attempts', allAttempts) : 'unsupported';
    const options = { coverage, reason, limitations: ['An ordinal over one is a recorded repeat. Missing ordinals do not create attempts.'] };
    const repeatAttemptEpisodeShare = captureShare(metric, 'attempt.repeatEpisodeShare', candidates, 'attempts', true);
    return {
      recorded: metric('attempt.recorded', 'attempt', allAttempts, allAttempts, options),
      repeated: metric('attempt.repeated', 'attempt', allAttempts, repeatedAttempts, options),
      repeatEpisodes: metric('attempt.repeatEpisodes', 'episode', candidates.map(row => row.episodeMember), repeatEpisodes, options),
      repeatAttemptEpisodeShare: supported ? repeatAttemptEpisodeShare : {
        ...repeatAttemptEpisodeShare, value: undefined, availability: 'unavailable', unavailabilityReason: 'unsupported',
      },
      attempts,
    };
  }

  function handoffs(metric, episodes) {
    const events = [];
    const episodeHits = [];
    for (const episode of episodes) {
      const lookup = new Map(episode.interactions.map(row => [row.interactionId, row]));
      const rows = episode.interactions.filter(row => row.handoff);
      const byId = groupBy(rows, row => row.handoff.handoffId);
      const members = [...byId].map(([id, sources]) => {
        const row = sources[0];
        const { handoffId, fromTouchpoint, toTouchpoint, targetInteractionId, targetAvailability } = row.handoff;
        const target = lookup.get(targetInteractionId);
        const endpoints = target ? [...sources, target] : sources;
        const evidenceRecordIds = unique(recordIds([...sources.flatMap(item => item.handoff.evidenceRefs), ...(target?.evidenceRefs ?? [])]));
        return {
          member: subject(id, episode.episodeId, endpoints, evidenceRecordIds),
          details: { handoffId, episodeId: episode.episodeId, origin: fromTouchpoint, destination: toTouchpoint,
            originInteractionId: row.interactionId, ...(target ? { targetInteractionId } : {}),
            ...(targetAvailability ? { targetAvailability } : {}), evidenceRecordIds },
        };
      });
      if (members.length) episodeHits.push({
        ...subject(episode.episodeId, episode.episodeId),
        evidenceRecordIds: members.flatMap(row => row.member.evidenceRecordIds),
        interactionIds: members.flatMap(row => row.member.interactionIds),
      });
      events.push(...members);
    }
    const all = events.map(row => row.member);
    const coverage = { capture: groupsOfCoverage(episodes, 'handoffs') };
    const options = { coverage, reason: eventCaptureReason(episodes, 'handoffs', all),
      limitations: ['Explicitly evidenced handoffs only. A recorded channel change is not a handoff.'] };
    return {
      recorded: metric('handoff.recorded', 'handoff', all, all, options),
      crossChannel: metric('handoff.crossChannel', 'handoff', all, events.filter(row => row.details.origin !== row.details.destination).map(row => row.member), options),
      sameChannel: metric('handoff.sameChannel', 'handoff', all, events.filter(row => row.details.origin === row.details.destination).map(row => row.member), options),
      episodes: metric('handoff.episodes', 'episode', episodes.map(interactionPathSubject), episodeHits, options),
      events: events.map(row => row.details),
    };
  }

  function outcomeSubject(episode, names) {
    const ids = new Set(names.flatMap(name => episode.outcomes[name].assertionIds ?? []));
    const assertions = episode.outcomeAssertions.filter(row => ids.has(row.assertionId));
    const anchors = new Set(assertions.map(row => row.interactionId));
    return subject(episode.episodeId, episode.episodeId, episode.interactions.filter(row => anchors.has(row.interactionId)),
      recordIds(assertions.flatMap(row => row.evidenceRefs)), assertions.map(row => row.assertionId));
  }

  function outcomeDistribution(metric, episodes, dimension, journeyCutoff) {
    const usesClosedCohort = dimension === 'exitDisposition';
    const records = episodes.map(episode => ({
      episode, status: episode.outcomes[dimension].status, value: episode.outcomes[dimension].value,
      member: outcomeSubject(episode, usesClosedCohort ? [dimension, 'closureState'] : [dimension]),
      applicable: !usesClosedCohort || episode.outcomes.closureState.value === 'closed',
    }));
    const population = records.map(row => row.member);
    const known = records.filter(row => row.applicable && row.status === 'known').map(row => row.member);
    const exclusions = records.filter(row => !row.applicable || row.status !== 'known').map(row => {
      if (row.applicable) return exclusion(row.member, row.status);
      const closure = row.episode.outcomes.closureState;
      return exclusion(row.member, closure.value === 'open' ? 'episodeOpen' : `closure:${closure.status}`);
    });
    const coverage = { totalEpisodes: records.length, knownCount: known.length,
      applicableCount: records.filter(row => row.applicable).length,
      ...Object.fromEntries(outcomeStatuses.map(status => [status, records.filter(row => row.status === status).length])),
    };
    const buckets = Object.fromEntries(dimensions[dimension].map(value => {
      const matches = records.filter(row => row.status === 'known' && row.value === value);
      const members = matches.map(row => row.member);
      const included = matches.filter(row => row.applicable).map(row => row.member);
      return [value, {
        count: metric(`outcome.${dimension}.${value}.count`, 'episode', population, members, { coverage }),
        share: metric(`outcome.${dimension}.${value}.share`, 'episode', population, included, {
          unit: 'share', denominator: known, exclusions, coverage,
          limitations: [usesClosedCohort ? 'Known exit dispositions among confirmed closed episodes.'
            : 'Share among eligible known classifications only. Missing coverage can limit comparability.',
          ...(dimension === 'workaroundUse' ? ['Sparse explicit nonuse can make this share unrepresentative of the journey.'] : [])],
        }),
      }];
    }));
    const availability = Object.fromEntries(outcomeStatuses.map(status => [status,
      metric(`outcome.${dimension}.${status}`, 'episode', population, records.filter(row => row.status === status).map(row => row.member), { coverage }),
    ]));
    const knownCount = metric(`outcome.${dimension}.known`, 'episode', population, known, { coverage, exclusions });
    if (dimension !== 'closureState') return { buckets, availability, knownCount };
    const open = records.filter(row => row.value === 'open');
    const through = open.filter(row => Date.parse(row.episode.effectiveCutoff) === Date.parse(journeyCutoff));
    return {
      buckets, availability, knownCount,
      openThroughReportingCutoff: metric('outcome.closureState.openThroughReportingCutoff', 'episode', population,
        through.map(row => row.member), {
          exclusions: open.filter(row => !through.includes(row)).map(row => exclusion(row.member, 'episodeObservationEndedBeforeReportingCutoff')),
          coverage, limitations: ['Open at the reporting cutoff only when the episode was observed through it. This is not a statement about today.'],
        }),
    };
  }

  const intersectionRules = [
    ['objectiveAchievedIssueUnresolved', 'objectiveCompletion', 'achieved', 'issueResolution', 'unresolved'],
    ['objectiveAchievedWorkaroundUsed', 'objectiveCompletion', 'achieved', 'workaroundUse', 'used'],
    ['workaroundUsedIssueUnresolved', 'workaroundUse', 'used', 'issueResolution', 'unresolved'],
    ['issueResolvedObjectiveNotAchieved', 'issueResolution', 'resolved', 'objectiveCompletion', 'notAchieved'],
    ['issueResolvedObjectivePartiallyAchieved', 'issueResolution', 'resolved', 'objectiveCompletion', 'partiallyAchieved'],
    ['issueResolvedClosureOpen', 'issueResolution', 'resolved', 'closureState', 'open'],
    ['objectiveNotAchievedAbandoned', 'objectiveCompletion', 'notAchieved', 'exitDisposition', 'abandoned'],
  ];

  function outcomeIntersections(metric, episodes) {
    return Object.fromEntries(intersectionRules.map(([name, left, leftValue, right, rightValue]) => {
      const records = episodes.map(episode => ({ left: episode.outcomes[left], right: episode.outcomes[right],
        member: outcomeSubject(episode, [left, right]) }));
      const known = records.filter(row => row.left.status === 'known' && row.right.status === 'known');
      return [name, metric(`intersection.${name}`, 'episode', records.map(row => row.member),
        known.filter(row => row.left.value === leftValue && row.right.value === rightValue).map(row => row.member), {
          denominator: known.map(row => row.member),
          exclusions: records.filter(row => !known.includes(row)).map(row => exclusion(row.member,
            ...[row.left.status !== 'known' && `${left}:${row.left.status}`, row.right.status !== 'known' && `${right}:${row.right.status}`].filter(Boolean))),
          coverage: { bothDimensionsKnown: known.length, totalEpisodes: records.length },
          limitations: ['Exact intersection of the independently projected assertions.'],
        })];
    }));
  }

  function timeToResolution(metric, episodes) {
    const durations = [];
    const timedMembers = [];
    const resolved = [];
    const population = [];
    const exclusions = [];
    for (const episode of episodes) {
      const state = episode.outcomes.issueResolution;
      const resolution = outcomeSubject(episode, ['issueResolution']);
      population.push(resolution);
      if (state.value !== 'resolved') {
        exclusions.push(exclusion(resolution, state.status === 'known' ? 'issueUnresolved' : `issueResolution:${state.status}`));
        continue;
      }
      resolved.push(resolution);
      const assertion = episode.outcomeAssertions.findLast(row => state.assertionIds.includes(row.assertionId) && row.occurredAt !== undefined);
      const start = episode.startedAt === undefined ? undefined : Date.parse(episode.startedAt);
      const end = assertion ? Date.parse(assertion.occurredAt) : undefined;
      const reasons = [];
      if (start === undefined) reasons.push('missingEpisodeStartTimestamp');
      if (end === undefined) reasons.push('missingResolutionTimestamp');
      if (end !== undefined && end > Date.parse(episode.effectiveCutoff)) reasons.push('resolutionAfterCutoff');
      if (start !== undefined && end !== undefined && end < start) reasons.push('negativeDuration');
      if (reasons.length) {
        exclusions.push(exclusion(resolution, ...reasons));
        continue;
      }
      const startRows = episode.interactions.filter(row => row.occurredAt !== undefined && Date.parse(row.occurredAt) === start);
      const member = {
        ...resolution, interactionIds: unique([...startRows.map(row => row.interactionId), ...resolution.interactionIds]),
        evidenceRecordIds: unique([...recordIds(startRows.flatMap(row => row.evidenceRefs)), ...resolution.evidenceRecordIds]),
      };
      timedMembers.push(member);
      durations.push({ episodeId: episode.episodeId, startAt: episode.startedAt, resolutionAt: assertion.occurredAt,
        elapsedMilliseconds: end - start, startInteractionIds: startRows.map(row => row.interactionId),
        resolutionAssertionId: assertion.assertionId, supportingAssertionIds: resolution.assertionIds,
        evidenceRecordIds: member.evidenceRecordIds });
    }
    const ordered = durations.map(row => row.elapsedMilliseconds).sort((a, b) => a - b);
    const middle = Math.floor(ordered.length / 2);
    const median = ordered.length ? (ordered.length % 2 ? ordered[middle] : (ordered[middle - 1] + ordered[middle]) / 2) : undefined;
    const coverage = { timedResolvedEpisodeCount: timedMembers.length, knownResolvedEpisodeCount: resolved.length,
      selectedEpisodeCount: population.length };
    return {
      median: metric('resolution.medianElapsed', 'episode', population, timedMembers, {
        unit: 'milliseconds', value: median, denominator: timedMembers, exclusions, coverage,
        reason: !timedMembers.length && resolved.length ? 'missingTimestamps' : undefined,
        limitations: ['Elapsed UTC clock time from the eligible episode start to the current supported resolution. A reopened and resolved episode uses its new resolution and original start. The median excludes unresolved episodes.'],
      }),
      timedResolvedEpisodes: metric('resolution.timedResolvedEpisodes', 'episode', resolved, timedMembers, { coverage, exclusions }),
      knownResolvedEpisodes: metric('resolution.knownResolvedEpisodes', 'episode', population, resolved, { coverage }),
      durations,
    };
  }

  function copyRefs(refs) {
    return refs.map(ref => ({ ...ref, ...(ref.span ? { span: { ...ref.span } } : {}) }));
  }

  function expressionMetrics(metric, rows, episodes) {
    const interactionPopulation = rows.map(row => interactionSubject(row));
    const episodePopulation = episodes.map(interactionPathSubject);
    const limitations = ['Counts only evidence-linked authored statements. Missing expressions do not establish an absence of thoughts, concerns, expectations, or emotion.'];
    const statements = rows.flatMap(row => row.expressions.map((expression, index) => {
      const { kind, summary, evidenceRefs } = expression;
      const expressionId = `${row.interactionId}:expression:${index + 1}`;
      return { expressionId, kind, summary, episodeId: row.episodeId, interactionId: row.interactionId, stageId: row.stageId,
        evidenceRefs: copyRefs(evidenceRefs), member: subject(expressionId, row.episodeId, [row], recordIds(evidenceRefs)) };
    }));
    const expressions = Object.fromEntries(expressionKinds.map(kind => {
      const matches = statements.filter(row => row.kind === kind);
      const byInteraction = groupBy(matches, row => row.interactionId);
      const interactionHits = rows.filter(row => byInteraction.has(row.interactionId)).map(row =>
        interactionSubject(row, byInteraction.get(row.interactionId).flatMap(item => item.evidenceRefs)));
      const groups = [...groupBy(matches, row => row.summary)].map(([label, group]) => ({
        label,
        count: metric(`expressions.${kind}.groupCount`, 'expression', matches.map(row => row.member), group.map(row => row.member), { limitations }),
      }));
      const coverage = { interactionsEligible: rows.length, interactionsWithExpression: interactionHits.length,
        episodesWithExpression: unique(matches.map(row => row.episodeId)).length };
      return [kind, {
        count: metric(`expressions.${kind}.count`, 'expression', matches.map(row => row.member), matches.map(row => row.member), { coverage, limitations }),
        interactionCoverage: metric(`expressions.${kind}.interactionCoverage`, 'interaction', interactionPopulation, interactionHits,
          { unit: 'share', denominator: interactionPopulation, coverage, limitations }),
        groups,
        statements: matches.map(({ member, ...display }) => display),
      }];
    }));
    function episodeClaim(row, refs) {
      const evidenceRecordIds = recordIds(refs);
      const recordSet = new Set(evidenceRecordIds);
      const linked = row.interactions.filter(interaction => interactionRefs(interaction).some(ref => recordSet.has(ref.recordId)));
      return subject(row.episodeId, row.episodeId, linked, evidenceRecordIds);
    }
    const objectiveHits = episodes.filter(row => row.objective).map(row => episodeClaim(row, row.objective.evidenceRefs));
    const expectationHits = episodes.filter(row => row.expectations.length)
      .map(row => episodeClaim(row, row.expectations.flatMap(item => item.evidenceRefs)));
    const actionHits = rows.filter(row => row.memberAction).map(row => interactionSubject(row, row.memberAction.evidenceRefs));
    function covered(name, unit, population, hits) {
      return {
        count: metric(`expressions.${name}.covered`, unit, population, hits, { limitations }),
        share: metric(`expressions.${name}.coverage`, unit, population, hits,
          { unit: 'share', denominator: population, limitations }),
      };
    }
    return {
      objectives: covered('objective', 'episode', episodePopulation, objectiveHits),
      episodeExpectations: covered('episodeExpectation', 'episode', episodePopulation, expectationHits),
      actions: covered('action', 'interaction', interactionPopulation, actionHits),
      expressions,
    };
  }

  function frictionRankings(stages) {
    const byMeasure = {
      highEffortCount: stage => stage.effort.buckets.high.count,
      highEffortShare: stage => stage.highEffortShare,
      negativeSentimentCount: stage => stage.sentiment.buckets.negative.count,
      negativeSentimentShare: stage => stage.sentiment.buckets.negative.share,
      highPriorityCount: stage => stage.priority.buckets.high.count,
    };
    return Object.fromEntries(Object.entries(byMeasure).map(([name, select]) => {
      const sorted = stages.map(stage => ({ stageId: stage.referenceStage.stageId,
        referenceOrder: stage.referenceStage.referenceOrder, metric: select(stage) }))
        .filter(row => row.metric.availability === 'available' && row.metric.coverage.validCount > 0)
        .sort((a, b) => b.metric.value - a.metric.value || a.referenceOrder - b.referenceOrder);
      let rank = 0;
      let last;
      return [name, sorted.map((row, index) => {
        if (row.metric.value !== last) rank = index + 1;
        last = row.metric.value;
        return { rank, stageId: row.stageId, metric: row.metric };
      })];
    }));
  }

  function interactionRefs(row) {
    const claims = [row.memberAction, row.attempt, row.handoff, row.interactionOutcome, row.stageMilestone, row.event, ...row.expressions];
    return [...row.evidenceRefs, ...claims.flatMap(claim => claim?.evidenceRefs ?? [])];
  }

  function evidenceRecordSubjects(episodes, records) {
    const episodeLookup = new Map(episodes.map(row => [row.episodeId, row]));
    return records.map(row => {
      const observed = episodeLookup.get(row.episodeId).interactions.filter(interaction =>
        interactionRefs(interaction).some(ref => ref.recordId === row.recordId));
      return subject(row.recordId, row.episodeId, observed, [row.recordId]);
    });
  }

  function populationCounts(metric, episodes, rows, records, episodeMembers) {
    const interactions = rows.map(row => interactionSubject(row));
    const evidence = evidenceRecordSubjects(episodes, records);
    return {
      episodes: metric('population.episodes', 'episode', episodeMembers, episodeMembers),
      interactions: metric('population.interactions', 'interaction', interactions, interactions),
      evidenceRecords: metric('population.evidenceRecords', 'evidenceRecord', evidence, evidence),
      unclassifiedInteractions: metric('population.unclassifiedInteractions', 'interaction', interactions,
        rows.filter(row => row.stageId === undefined).map(row => interactionSubject(row))),
    };
  }

  function detachedScope(scope) {
    // Share the detached cutoff and exclusion metadata across rules in a scope.
    // Avoid cloning the much larger analytical result or aliasing the projection.
    return JSON.parse(JSON.stringify(scope, (key, value) => key === 'coverage' || key === 'membership' ? undefined : value));
  }

  function measureJourney(journey, evidenceRecords) {
    const { definition, episodes } = journey;
    const scope = detachedScope(journey.evidence);
    const metric = scopedMetrics(scope);
    const rows = episodes.flatMap(row => row.interactions);
    const episodeMembers = episodes.map(interactionPathSubject);
    const pairs = observedPairs(episodes);
    const sentiment = distribution(metric, rows, 'sentiment');
    const effort = distribution(metric, rows, 'effort');
    const priority = distribution(metric, rows, 'priority');
    const stages = definition.referenceStages.map((referenceStage, index) => {
      const stage = journey.stages[index];
      const stageMetric = scopedMetrics(detachedScope(stage.evidence));
      const acrossJourney = scopedMetrics({ ...scope, stageId: referenceStage.stageId });
      return { referenceStage: { ...referenceStage }, counts: { ...stage.counts },
        ...stageMeasures(stageMetric, acrossJourney, stage, referenceStage.completionCriterion, rows, episodes, episodeMembers, effort.classified.high) };
    });
    const unclassifiedStage = {
      counts: { ...journey.unclassifiedStage.counts },
      ...stageMeasures(scopedMetrics(detachedScope(journey.unclassifiedStage.evidence)), metric, journey.unclassifiedStage, undefined,
        rows, episodes, episodeMembers, effort.classified.high),
    };
    return {
      journeyId: definition.journeyId, name: definition.name, counts: { ...journey.counts },
      population: populationCounts(metric, episodes, rows, evidenceRecords, episodeMembers),
      mapQualification: { status: journey.mapQualification.status, reasons: journey.mapQualification.reasons.map(row => ({ ...row })) },
      sentiment: sentiment.result, effort: effort.result, priority: priority.result,
      highEffortShare: effort.result.buckets.high.share, highPriorityShare: priority.result.buckets.high.share,
      episodeExperience: {
        highEffort: experienceEpisodes(metric, episodes, 'effort', 'high'),
        negativeSentiment: experienceEpisodes(metric, episodes, 'sentiment', 'negative'),
        highPriority: experienceEpisodes(metric, episodes, 'priority', 'high'),
      },
      stages, unclassifiedStage, frictionRankings: frictionRankings(stages),
      frictionObservations: stages.flatMap(stage => {
        const concentration = stage.highEffortConcentration;
        const observationCount = concentration.membership.numerator.memberIds.length;
        return observationCount ? [{
          stageId: stage.referenceStage.stageId, kind: 'highEffortConcentration', observationCount,
          journeyHighEffortCount: concentration.coverage.journeyHighEffortCount, metric: concentration,
        }] : [];
      }),
      paths: observedPaths(metric, pairs, episodes, episodeMembers, definition.referenceStages),
      channelChanges: channelChanges(metric, pairs, episodes),
      assistance: assistedContacts(metric, episodes),
      attempts: attempts(metric, episodes, definition.capabilities.includes('attempts')),
      handoffs: handoffs(metric, episodes),
      outcomes: Object.fromEntries(Object.keys(dimensions).map(dimension => [
        dimension, outcomeDistribution(metric, episodes, dimension, journey.evidence.effectiveCutoff),
      ])),
      outcomeIntersections: outcomeIntersections(metric, episodes),
      timeToResolution: timeToResolution(metric, episodes),
      memberExpressions: expressionMetrics(metric, rows, episodes),
    };
  }

  /**
   * measure(projection) accepts a journey.v2 PD.2Q.3A projection (version 1).
   * Call once per period. It uses only the projection's eligible facts and
   * exclusions, with no date reselection, implicit comparison, or app state.
   * Shares are fractions; signed indices retain full precision; elapsed times
   * use milliseconds. An unavailable result has a reason and no numeric value.
   */
  function measure(projection) {
    if (projection?.datasetNamespace !== 'journey.v2' || projection.schemaVersion !== 2 || projection.projectionVersion !== 1
      || !Array.isArray(projection.journeys) || !Array.isArray(projection.evidenceRecords) || !projection.evidence) {
      throw new TypeError('Expected a version 1 projection of the journey.v2 fixture');
    }
    const scope = detachedScope(projection.evidence);
    const metric = scopedMetrics(scope);
    const evidenceById = new Map(projection.evidenceRecords.map(row => [row.recordId, row]));
    const episodes = projection.journeys.flatMap(row => row.episodes);
    const rows = episodes.flatMap(row => row.interactions);
    const episodeMembers = episodes.map(interactionPathSubject);
    return {
      datasetNamespace: scope.datasetNamespace, fixtureVersion: scope.fixtureVersion, metricVersion: ruleVersion,
      period: scope.period, effectiveCutoff: scope.effectiveCutoff, counts: { ...projection.counts },
      comparisonContext: {
        episodeCutoffs: scope.episodeCutoffs,
        limitations: ['Metrics describe a synthetic cohort observed through its own cutoffs. Review outcome, label, and capture coverage before comparing periods with unequal observation maturity.'],
      },
      population: populationCounts(metric, episodes, rows, projection.evidenceRecords, episodeMembers),
      journeys: projection.journeys.map(journey => measureJourney(journey,
        journey.evidence.membership.eligible.evidenceRecordIds.map(id => evidenceById.get(id)))),
    };
  }

  window.FEEDBACK_JOURNEY_METRICS_V2 = { measure };
})();
