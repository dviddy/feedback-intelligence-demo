/* Offline improvement intelligence for the existing journey.v2 projection and metrics. */
(() => {
  const namespace = 'journey.v2';
  const ruleVersion = 1;
  const feedback = (stage, passage) => ({ stage, sourceType: 'syntheticFeedback', passage });
  const diagnostic = (stage, passage) => ({ stage, sourceType: 'syntheticDiagnostic', passage });
  const expression = (stage, kind, passage) => ({ ...feedback(stage, passage), expression: kind });
  const signal = (stage, field, passage) => ({ ...feedback(stage, passage), signal: field });
  const success = (label, metricPath) => ({ label, metricPath });

  // Each passage is a contiguous source excerpt. Stage numbers refer to the
  // versioned fixture's stable stage IDs, not the position of an interaction.
  const catalog = [
    {
      id: 'login.authentication-recovery-guidance', journey: 'login-failure',
      support: [
        feedback(3, /the second try gave me no hint about what to fix/i),
        expression(2, 'expectation', /I expected the page to tell me what to correct when it sent me back to sign-in/i),
      ],
      factor: 'Recovery prompts may leave some members unsure what they can correct after a rejected sign-in.',
      limitation: 'A reported expectation is evidence of a member need. Neither an expectation nor a reported guidance gap identifies why sign-in failed.',
      action: 'Test clearer, security-safe sign-in messages and an obvious path to verified recovery.',
      owner: 'Digital Banking', stakeholders: ['Identity and Access Management', 'Information Security', 'Contact Center'],
      validation: ['Review authentication logs and displayed error messages for the matched flows.', 'Test recovery usability without exposing account or credential validity.'],
      measures: [success('Repeat attempts', ['attempts', 'repeated']), success('Assisted contacts', ['assistance', 'distinctContacts']),
        success('High-effort share', ['highEffortShare'])],
    },
    {
      id: 'login.browser-specific-rejection', journey: 'login-failure', minimumJourneys: 2,
      support: [feedback(2, /I thought the browser update caused the rejection/i)],
      counter: [feedback(3, /the same error appeared on an older browser too/i),
        diagnostic(4, /sign-in rejection reproduced on both browser versions\. The trigger was not identified/i)],
      factor: 'A browser-version interaction might contribute to some sign-in rejections.',
      action: 'Validate cross-version reproducibility before considering a browser-specific change.',
      owner: 'Digital Banking', stakeholders: ['Web Engineering', 'Identity and Access Management'],
      validation: ['Reproduce the same sign-in scenario across versions and compare authentication traces.'],
      measures: [success('Share of reproduced failures isolated to one browser version')],
    },
    {
      id: 'password-reset.unusable-link-guidance', journey: 'password-reset-failure',
      support: [feedback(3, /(?:said it had expired|said it was no longer valid|I was confused about which message I could use)/i)],
      factor: 'Expired or ambiguous reset messages may make the next recovery step unclear.',
      action: 'Test a clear expired-link message, a safe way to request a replacement, and guidance on which message to use.',
      owner: 'Digital Banking', stakeholders: ['Identity and Access Management', 'Member Communications'],
      validation: ['Check which links and codes were valid at the interaction time.', 'Test expiry and multiple-message scenarios in the recovery flow.'],
      measures: [success('Repeat reset attempts', ['attempts', 'repeated']), success('Successful recovery on a replacement link')],
    },
    {
      id: 'password-reset.assisted-recovery-continuity', journey: 'password-reset-failure',
      support: [
        signal(4, 'handoff', /explicitly transferred my recovery case to a phone specialist who called me/i),
        feedback(5, /On the callback I completed verified recovery, changed the password, and agreed to close the case/i),
      ],
      factor: 'Assisted recovery can depend on continuity across contacts. The matched accounts document a transfer or completed callback, without establishing a broken handoff.',
      action: 'Validate how recovery context and closure status carry across assisted contacts before standardizing the handoff.',
      owner: 'Contact Center', stakeholders: ['Digital Banking', 'Identity and Access Management'],
      validation: ['Review whether the receiving agent can see verification and prior steps.', 'Trace referral, callback, and recovery confirmation in the same case.'],
      measures: [success('Confirmed assisted recoveries'), success('Recorded assisted contacts', ['assistance', 'distinctContacts'])],
    },
    {
      id: 'password-reset.message-not-sent', journey: 'password-reset-failure', minimumJourneys: 2,
      support: [expression(3, 'thought', /I thought the credit union never sent it/i)],
      counter: [diagnostic(4, /the receiving gateway accepted the reset message\. Inbox placement could not be confirmed/i)],
      factor: 'A dispatch issue could contribute to a missing reset message.',
      action: 'Reconcile dispatch, gateway acceptance, and inbox placement before changing the sending process.',
      owner: 'Digital Banking', stakeholders: ['Messaging Operations', 'Identity and Access Management'],
      validation: ['Trace message submission, gateway acceptance, and actual receipt separately.'],
      measures: [success('Reset message dispatch and receipt, tracked separately')],
    },
    {
      id: 'card.decline-explanation', journey: 'card-decline',
      support: [feedback(2, /a decline without a reason/i), feedback(5, /I did not find out why the card was declined/i),
        diagnostic(4, /a generic decline and no reason detail/i)],
      factor: 'Limited decline detail may leave members without an explanation they can act on.',
      limitation: 'A synthetic authorization trace can show what detail was captured. It does not show what the member was told.',
      action: 'Review which decline messages or support explanations can safely include a meaningful next step.',
      owner: 'Card Services', stakeholders: ['Payments Operations', 'Fraud and Risk', 'Contact Center'],
      validation: ['Compare the member-facing message with authorized reason detail and support scripts.', 'Validate which details are safe to disclose.'],
      measures: [success('Decline messages with a safe next step'), success('Assisted contacts', ['assistance', 'distinctContacts'])],
    },
    {
      id: 'card.original-card-confirmation', journey: 'card-decline',
      support: [
        feedback(5, /I do not know whether the card will work|I cannot say if the issue cleared/i),
        expression(4, 'expectation', /I expected the next test to show whether the card would go through after the verification/i),
      ],
      factor: 'Original-card usability can remain uncertain after verification or an alternative payment.',
      action: 'Test a clear way to confirm original-card status and distinguish it from completing the purchase.',
      owner: 'Card Services', stakeholders: ['Payments Operations', 'Contact Center'],
      validation: ['Compare case closure, verification, and the next successful authorization on the original card.'],
      measures: [success('Cases with original-card status confirmed'), success('Issue resolution share', ['outcomes', 'issueResolution', 'buckets', 'resolved', 'share'])],
    },
    {
      id: 'transfer.field-level-correction', journey: 'transfer-recipient-setup-failure',
      support: [
        feedback(3, /a general warning without a field name|the message did not name a field/i),
        expression(3, 'expectation', /I expected the warning to tell me which field I needed to correct/i),
      ],
      factor: 'Generic validation messages may make it harder to identify the recipient field that needs correction.',
      action: 'Prototype field-level warnings and examples of valid entries.',
      owner: 'Digital Payments', stakeholders: ['Digital Banking', 'UX', 'Payments Operations'],
      validation: ['Review the rendered error alongside the validation result.', 'Test whether members can identify and correct the indicated field.'],
      measures: [success('Successful correction on the next attempt'), success('Repeat setup attempts', ['attempts', 'repeated'])],
    },
    {
      id: 'service.wait-expectations', journey: 'service-wait-time',
      support: [
        feedback(2, /a longer wait than expected|heard the same recorded message repeatedly/i),
        feedback(3, /well past the first estimate/i),
      ],
      factor: 'Queue estimates or repeated messages may leave members unsure what to expect while waiting.',
      action: 'Test clearer wait updates and a visible callback option when estimates change.',
      owner: 'Contact Center Operations', stakeholders: ['Workforce Management', 'Digital Service'],
      validation: ['Compare estimates with queue and pickup timestamps.', 'Test whether callers understand updated estimates and callback options.'],
      measures: [success('Accuracy of wait estimates'), success('Queue exits before assistance')],
    },
    {
      id: 'service.callback-status', journey: 'service-wait-time',
      support: [signal(3, 'callbackRequested', /my support request was still open|the request remained open|the request was still open and no one had called|the queue record still has the request open at cutoff/i)],
      supersession: [signal(4, 'callbackCompleted', /.+/)],
      factor: 'Open callbacks may benefit from clear status and next-contact expectations. An open request at cutoff does not establish a missed promise.',
      action: 'Test callback status updates and a clear expected contact window for pending requests.',
      owner: 'Contact Center Operations', stakeholders: ['Workforce Management', 'Telephony'],
      validation: ['Match each request to an eligible callback event.', 'Check promised windows and evidence availability before classifying late or missed callbacks.'],
      measures: [success('Callbacks fulfilled within the promised window'), success('Repeat contacts about pending callbacks')],
    },
    {
      id: 'login.recovery-rejection', journey: 'login-failure', minimumJourneys: 2,
      support: [feedback(3, /still rejected my sign-in/i)],
      factor: 'Some reported sign-in attempts remained unsuccessful after recovery guidance.',
      limitation: 'The reported repeated rejection does not identify an authentication failure mechanism.',
      action: 'Review the recovery flow with the responsible digital and security teams.',
      owner: 'Digital Banking', stakeholders: ['Information Security', 'Contact Center'],
      validation: ['Review approved authentication diagnostic evidence before selecting an intervention.'],
      measures: [success('Issue resolution share', ['outcomes', 'issueResolution', 'buckets', 'resolved', 'share'])],
    },
    {
      id: 'transfer.status-uncertainty', journey: 'transfer-failure', minimumJourneys: 2,
      support: [feedback(3, /still couldn.t find the transfer in the history|saw a pending entry but could not tell whether it would complete/i)],
      factor: 'Some feedback reports uncertainty about transfer completion after assisted contact.',
      limitation: 'Uncertain status does not establish a failed or duplicate transfer.',
      action: 'Evaluate clearer transfer status and safe next-step guidance.',
      owner: 'Payments', stakeholders: ['Digital Banking', 'Contact Center'],
      validation: ['Compare member-facing status with approved transaction status evidence.'],
      measures: [success('Known objective completion', ['outcomes', 'objectiveCompletion', 'buckets', 'achieved', 'share'])],
    },
    {
      id: 'callback.status-uncertainty', journey: 'callback', minimumJourneys: 2,
      support: [feedback(2, /still waiting for the callback and did not know whether the request was pending/i)],
      factor: 'Some feedback reports uncertainty about pending callback requests.',
      limitation: 'The comments do not establish a missed promised deadline.',
      action: 'Evaluate how callback status and next steps are communicated.',
      owner: 'Contact Center', stakeholders: ['Workforce Management'],
      validation: ['Verify callback request and fulfillment records and communicated expectations.'],
      measures: [success('Known objective completion', ['outcomes', 'objectiveCompletion', 'buckets', 'achieved', 'share'])],
    },
  ];

  const journeyId = key => `journey-${key}`;
  const stageId = (rule, criterion) => `${rule.journey}-s${criterion.stage}`;
  const minimum = rule => ({ observations: 1, distinctJourneys: rule.minimumJourneys ?? 1, recurringDistinctJourneys: 2 });
  const criteria = rule => [...rule.support, ...(rule.counter ?? []), ...(rule.supersession ?? [])];
  const policy = rule => ({
    id: rule.id, journeyId: journeyId(rule.journey),
    stageIds: [...new Set(rule.support.map(criterion => stageId(rule, criterion)))],
    minimumEvidence: minimum(rule),
  });
  const ownerProposal = rule => ({
    classification: 'proposedRecommendation', proposedImprovement: rule.action, suggestedBusinessOwner: rule.owner,
    suggestedStakeholders: [...rule.stakeholders], suggestedValidationActivities: [...rule.validation],
    suggestedSuccessMeasures: rule.measures.map(measure => ({ label: measure.label })),
  });

  function rules() {
    return catalog.map(rule => ({
      ...policy(rule),
      evidenceCriteria: Object.entries({ support: rule.support, contradicts: rule.counter ?? [], supersedes: rule.supersession ?? [] })
        .flatMap(([role, entries]) => entries.map(({ sourceType, passage, expression: kind, signal: field, ...criterion }) => ({
          role, stageId: stageId(rule, criterion), sourceType, passagePattern: passage.source, patternFlags: passage.flags,
          ...(kind ? { expressionKind: kind } : {}), ...(field ? { requiredSignal: field } : {}),
        }))),
      potentialContributingFactor: { classification: 'hypothesis', statement: rule.factor },
      recommendation: ownerProposal(rule),
    }));
  }

  function sameIds(left, right) {
    if (!Array.isArray(left) || !Array.isArray(right) || left.length !== right.length) return false;
    const members = new Set(left);
    return members.size === left.length && new Set(right).size === right.length && right.every(id => members.has(id));
  }

  function verifyInputs(projection, metrics) {
    if (projection?.datasetNamespace !== namespace || projection.schemaVersion !== 2 || projection.projectionVersion !== 1
      || !Array.isArray(projection.journeys) || !Array.isArray(projection.evidenceRecords)) {
      throw new TypeError('Expected a version 1 projection of the journey.v2 fixture');
    }
    const memberKeys = [['episodes', 'episodeIds'], ['interactions', 'interactionIds'], ['evidenceRecords', 'evidenceRecordIds']];
    const matchesPopulation = (eligible, populations) => memberKeys.every(([name, key]) =>
      sameIds(eligible?.[key], populations?.[name]?.membership?.numerator?.memberIds));
    const matchedScope = metrics?.datasetNamespace === namespace && metrics.metricVersion === 1
      && metrics.fixtureVersion === projection.fixtureVersion && metrics.effectiveCutoff === projection.effectiveCutoff
      && metrics.period?.startDate === projection.period?.startDate && metrics.period?.endDate === projection.period?.endDate
      && Array.isArray(metrics.journeys) && metrics.journeys.length === projection.journeys.length
      && matchesPopulation(projection.evidence?.membership?.eligible, metrics.population);
    if (!matchedScope) throw new TypeError('Expected metrics from the same eligible journey projection');
    const byJourney = new Map(metrics.journeys.map(journey => [journey.journeyId, journey]));
    const cutoffByEpisode = new Map(metrics.comparisonContext?.episodeCutoffs?.map(row => [row.episodeId, row.effectiveCutoff]));
    for (const journey of projection.journeys) {
      const observed = byJourney.get(journey.definition.journeyId);
      if (!matchesPopulation(journey.evidence?.membership?.eligible, observed?.population)
        || journey.episodes.some(episode => episode.effectiveCutoff !== cutoffByEpisode.get(episode.episodeId))) {
        throw new TypeError('Expected metrics from the same eligible journey projection');
      }
    }
    return byJourney;
  }

  function references(interaction, criterion) {
    if (criterion.expression) return interaction.expressions.filter(item => item.kind === criterion.expression)
      .flatMap(item => item.evidenceRefs);
    if (criterion.signal === 'handoff') return interaction.handoff?.evidenceRefs ?? [];
    if (criterion.signal) return interaction.event?.kind === criterion.signal ? interaction.event.evidenceRefs : [];
    return interaction.evidenceRefs;
  }

  function matches(rule, selectors, rows, records, eligible, episode) {
    const observations = [];
    for (const row of rows) {
      const excerpts = new Map();
      for (const criterion of selectors) {
        if (row.stageId !== stageId(rule, criterion)) continue;
        for (const ref of references(row, criterion)) {
          const source = records.get(ref.recordId);
          if (ref.datasetNamespace !== namespace || source?.sourceType !== criterion.sourceType
            || source.episodeId !== episode.episodeId || !eligible.has(ref.recordId) || !source.text
            || !(Date.parse(source.knownAt) <= Date.parse(episode.effectiveCutoff))) continue;
          const offset = ref.span?.start ?? 0;
          const slice = source.text.slice(offset, ref.span?.end);
          const match = criterion.passage.exec(slice);
          if (!match) continue;
          const start = offset + match.index;
          const end = start + match[0].length;
          excerpts.set(`${ref.recordId}:${start}:${end}`, {
            classification: 'observedEvidence', datasetNamespace: namespace, recordId: ref.recordId,
            sourceType: source.sourceType, sourceLabel: source.sourceLabel, knownAt: source.knownAt,
            text: source.text, quote: source.text.slice(start, end), span: { start, end },
            ...(ref.span ? { authoredSpan: { ...ref.span } } : {}),
            ...(criterion.expression ? { expressionKind: criterion.expression } : {}),
            ...(criterion.signal ? { requiredSignal: criterion.signal } : {}),
            ...(source.diagnosticStatus ? { diagnosticStatus: source.diagnosticStatus } : {}),
          });
        }
      }
      if (excerpts.size) {
        observations.push({
          classification: 'observedEvidence', journeyId: journeyId(rule.journey), episodeId: episode.episodeId,
          interactionId: row.interactionId, stageId: row.stageId, sequence: row.sequence, occurredAt: row.occurredAt,
          effectiveCutoff: episode.effectiveCutoff, sources: [...excerpts.values()],
        });
      }
    }
    return observations;
  }

  function assess(rule, journey, records) {
    let eligibleInteractionCount = 0;
    const observations = [];
    const qualifications = [];
    const rulePolicy = policy(rule);
    const { episodeIds, interactionIds, evidenceRecordIds } = journey.evidence.membership.eligible;
    const eligibleEpisodes = new Set(episodeIds);
    const eligibleInteractions = new Set(interactionIds);
    const eligibleSources = new Set(evidenceRecordIds);
    const stageIds = new Set(criteria(rule).map(criterion => stageId(rule, criterion)));
    for (const episode of journey.episodes) {
      if (!eligibleEpisodes.has(episode.episodeId) || episode.journeyId !== rulePolicy.journeyId) continue;
      const eligible = episode.evidence.membership.eligible;
      const localInteractions = new Set(eligible.interactionIds);
      const localSources = new Set(eligible.evidenceRecordIds.filter(id => eligibleSources.has(id)));
      const rows = episode.interactions.filter(row => stageIds.has(row.stageId) && row.episodeId === episode.episodeId
        && eligibleInteractions.has(row.interactionId) && localInteractions.has(row.interactionId)
        && Date.parse(row.knownAt) <= Date.parse(episode.effectiveCutoff)
        && (row.occurredAt === undefined || Date.parse(row.occurredAt) <= Date.parse(episode.effectiveCutoff)));
      eligibleInteractionCount += rows.filter(row => rulePolicy.stageIds.includes(row.stageId)).length;
      const support = matches(rule, rule.support, rows, records, localSources, episode);
      if (!support.length) continue;
      const contrary = matches(rule, rule.counter ?? [], rows, records, localSources, episode);
      const later = matches(rule, rule.supersession ?? [], rows, records, localSources, episode);
      for (const observation of support) {
        const superseding = later.filter(item => item.sequence > observation.sequence);
        if (contrary.length || superseding.length) {
          qualifications.push({
            reason: contrary.length ? 'conflictingEvidence' : 'supersededByEligibleEvidence',
            observation, qualifyingEvidence: contrary.length ? contrary : superseding,
          });
        } else {
          observations.push(observation);
        }
      }
    }

    const counts = {
      classification: 'deterministicDerivedIntelligence',
      supportingJourneyCount: new Set(observations.map(row => row.episodeId)).size,
      supportingObservationCount: observations.length,
    };
    return { observations, qualifications, counts, eligibleInteractionCount };
  }

  function metricContexts(rule, metrics) {
    return rule.measures.flatMap(({ label, metricPath }) => {
      const metric = metricPath?.reduce((value, key) => value?.[key], metrics);
      if (!metric) return [];
      const { metricId, populationUnit, unit, availability, value, unavailabilityReason, membership } = metric;
      const copy = members => Object.fromEntries(Object.entries(members).map(([key, ids]) => [key, [...ids]]));
      return [{
        classification: 'deterministicDerivedIntelligence', measure: label, metricId, populationUnit, unit, availability,
        ...(availability === 'available' ? { value } : { unavailabilityReason }),
        membership: { numerator: copy(membership.numerator), ...(membership.denominator ? { denominator: copy(membership.denominator) } : {}) },
      }];
    });
  }

  const reasons = {
    noEligibleInteractions: 'No eligible interactions at the applicable stages in this view.',
    noMatchingEvidence: 'No eligible source passage meets the rule criteria in this view.',
    conflictingEvidence: 'Eligible evidence challenges the attribution in the same member journey.',
    supersededByEligibleEvidence: 'A later eligible event supersedes the matched pending status.',
    belowEvidenceMinimum: 'Eligible support does not meet the rule minimum for distinct member journeys.',
  };

  /**
   * Evaluate a version 1 journey.v2 projection and its matching V2 metrics.
   * No dates are selected here. One observation is one eligible interaction,
   * even if several passages within it match. A recurring result requires at
   * least two distinct projected member journeys. Metrics provide descriptive
   * cohort context only and are never used as support or causal evidence.
   */
  function evaluate(projection, metrics) {
    const metricByJourney = verifyInputs(projection, metrics);
    const records = new Map(projection.evidenceRecords.filter(row => row.datasetNamespace === namespace)
      .map(row => [row.recordId, row]));
    const journeyById = new Map(projection.journeys.map(row => [row.definition.journeyId, row]));
    const opportunities = [];
    const withheld = [];
    for (const rule of catalog) {
      const scope = policy(rule);
      const journey = journeyById.get(scope.journeyId);
      if (!journey) continue;
      const { observations, qualifications, counts, eligibleInteractionCount } = assess(rule, journey, records);
      const base = {
        ...scope, effectiveCutoff: journey.evidence.effectiveCutoff, observations, qualifications, evidenceStrength: counts,
      };
      if (counts.supportingJourneyCount < scope.minimumEvidence.distinctJourneys
        || counts.supportingObservationCount < scope.minimumEvidence.observations) {
        const reason = observations.length ? 'belowEvidenceMinimum'
          : qualifications.some(row => row.reason === 'conflictingEvidence') ? 'conflictingEvidence'
            : qualifications.length ? 'supersededByEligibleEvidence'
              : eligibleInteractionCount ? 'noMatchingEvidence' : 'noEligibleInteractions';
        withheld.push({ ...base, status: 'withheld', reason, explanation: reasons[reason] });
        continue;
      }
      opportunities.push({
        ...base, status: 'qualified',
        evidenceScope: counts.supportingJourneyCount >= scope.minimumEvidence.recurringDistinctJourneys ? 'recurring' : 'individualObservation',
        potentialContributingFactor: { classification: 'hypothesis', statement: rule.factor },
        recommendation: ownerProposal(rule),
        descriptiveMetrics: metricContexts(rule, metricByJourney.get(scope.journeyId)),
        ...(rule.limitation ? { limitation: rule.limitation } : {}),
      });
    }
    // Stable sort keeps catalog order when both support measures are equal.
    opportunities.sort((a, b) => b.evidenceStrength.supportingJourneyCount - a.evidenceStrength.supportingJourneyCount
      || b.evidenceStrength.supportingObservationCount - a.evidenceStrength.supportingObservationCount);
    return {
      datasetNamespace: namespace, fixtureVersion: projection.fixtureVersion, ruleVersion,
      period: projection.period ? { ...projection.period } : null, effectiveCutoff: projection.effectiveCutoff,
      limitations: [
        'Synthetic evidence describes the eligible observations. Excerpt matching supports evaluation of proposed improvements without establishing root cause, prevalence, ROI, or expected improvement.',
        'Descriptive metrics represent their original eligible cohorts. Their numerators and denominators do not describe the effect of a matched contributing factor.',
      ],
      journeys: projection.journeys.map(({ definition }) => ({
        journeyId: definition.journeyId, name: definition.name,
        opportunityIds: opportunities.filter(item => item.journeyId === definition.journeyId).map(item => item.id),
        withheldRuleIds: withheld.filter(item => item.journeyId === definition.journeyId).map(item => item.id),
      })),
      opportunities, withheld,
    };
  }

  window.FEEDBACK_JOURNEY_IMPROVEMENT_V2 = { rules, evaluate };
})();
