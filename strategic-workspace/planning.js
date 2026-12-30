/* In-memory governance for the synthetic planning session. */
(() => {
  const leadership = 'Simulated executive approver';
  const analyst = 'Simulated investigation reviewer';
  const strategy = 'Simulated strategy reviewer';
  const contextFields = ['objectives', 'priorities', 'constraints', 'resources', 'horizon', 'considerations'];
  const investigationFields = ['symptoms', 'attribution', 'hypotheses', 'corroboration', 'operationalSource',
    'conflicts', 'reconciliation', 'requirements', 'conclusion'];
  const proposalFields = ['name', 'objective', 'kind', 'outcome', 'scope', 'alternatives', 'owner',
    'departments', 'resources', 'dependencies', 'risks', 'conditions', 'timing', 'start', 'end'];
  const measureFields = ['name', 'purpose', 'definition', 'unit', 'calculation', 'numerator', 'denominator',
    'population', 'source', 'methodology', 'owner', 'baseline', 'baselineProvenance', 'target',
    'targetDate', 'cadence', 'criteria'];
  const requiredProposal = proposalFields.filter(key => !['start', 'end'].includes(key));
  const requiredMeasure = measureFields.filter(key =>
    !['numerator', 'denominator', 'baseline', 'baselineProvenance', 'target', 'targetDate'].includes(key));

  const clean = value => typeof value === 'string' ? value.trim() : '';
  const pick = (fields, input) => Object.fromEntries(fields.map(key => [key, clean(input[key])]));
  const missing = (data, fields) => fields.filter(key => !data[key]);
  function requireThat(condition, message) {
    if (!condition) throw new Error(message);
  }
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const day = 86400000;
  const utc = date => Date.parse(date + 'T00:00:00Z');
  const dateOK = date => /^\d{4}-\d{2}-\d{2}$/.test(date) && Number.isFinite(utc(date))
    && new Date(utc(date)).toISOString().slice(0, 10) === date;
  const latest = list => list.at(-1);
  const clone = data => JSON.parse(JSON.stringify(data));

  function proposalGaps(proposal, cause) {
    const gaps = missing(proposal, requiredProposal);
    if (proposal.timing === 'Scheduled' && (!dateOK(proposal.start) || !dateOK(proposal.end)
      || proposal.start > proposal.end)) gaps.push('valid schedule dates');
    if (proposal.timing === 'Unscheduled' && (proposal.start || proposal.end)) gaps.push('clear dates for unscheduled work');
    if (proposal.timing && !['Scheduled', 'Unscheduled'].includes(proposal.timing)) gaps.push('valid timing');
    if (proposal.kind && !['Diagnostic review', 'Limited pilot', 'Intervention'].includes(proposal.kind)) gaps.push('valid scope type');
    if (proposal.kind === 'Intervention' && cause?.status !== 'validated') gaps.push('validated cause for intervention');
    return gaps;
  }

  function measurementGaps(data) {
    const gaps = missing(data, requiredMeasure);
    if (data.calculation === 'Ratio') gaps.push(...missing(data, ['numerator', 'denominator']));
    if (data.calculation && !['Ratio', 'Other'].includes(data.calculation)) gaps.push('valid calculation type');
    if (Boolean(data.baseline) !== Boolean(data.baselineProvenance)) gaps.push('baseline assumption and provenance together');
    if (Boolean(data.target) !== Boolean(data.targetDate) || (data.targetDate && !dateOK(data.targetDate))) {
      gaps.push('proposed target and valid target date together');
    }
    return gaps;
  }

  function interval(start, end) {
    const first = new Date(utc(start));
    first.setUTCDate(1);
    const stop = new Date(utc(end));
    stop.setUTCMonth(stop.getUTCMonth() + 1, 1);
    const months = (stop.getUTCFullYear() - first.getUTCFullYear()) * 12 + stop.getUTCMonth() - first.getUTCMonth();
    const step = Math.ceil(months / 12);
    const bands = [];
    for (const cursor = new Date(first); cursor < stop;) {
      const date = cursor.toISOString().slice(0, 10);
      const time = cursor.getTime();
      cursor.setUTCMonth(cursor.getUTCMonth() + step, 1);
      const next = Math.min(cursor.getTime(), stop.getTime());
      bands.push({ date, end: new Date(next - day).toISOString().slice(0, 10), days: (next - time) / day });
    }
    return { start: first.getTime(), totalDays: (stop - first) / day, bands };
  }

  function timeline(items) {
    const scheduled = items.map((item, index) => ({ ...item, sequence: index + 1 }))
      .filter(item => item.proposal.timing === 'Scheduled');
    if (!scheduled.length) return { scheduled: [], bands: [], totalDays: 0 };
    const start = scheduled.map(row => row.proposal.start).sort()[0];
    const end = scheduled.map(row => row.proposal.end).sort().at(-1);
    const { start: origin, totalDays, bands } = interval(start, end);
    return {
      bands, totalDays,
      scheduled: scheduled.map(item => ({
        ...item, offset: (utc(item.proposal.start) - origin) / day,
        days: (utc(item.proposal.end) - utc(item.proposal.start)) / day + 1,
      })),
    };
  }

  function create(reference, { captureActions = false } = {}) {
    const receipt = reference.evidenceReceipt.id;
    const evidence = new Map(reference.cases.map(item => [item.id, {
      rule: item.rule, qualified: Boolean(item.analysis),
      recordIds: [...new Set(item.analysis?.observations.flatMap(row => row.sources.map(source => source.recordId)) ?? [])],
      denominatorIds: [...new Set(item.analysis?.denominator.map(row => row.recordId) ?? [])],
      population: item.population, impact: item.impact, title: item.title,
    }]));
    let contexts, cases, releases, serial;
    function reset() {
      contexts = [];
      cases = Object.fromEntries([...evidence.keys()].map(id => [id, {
        assessments: [], investigations: [], proposals: [], decisions: [], measures: [],
      }]));
      releases = [];
      serial = 0;
    }
    reset();

    const currentContext = () => latest(contexts)?.revision ?? 0;
    const caseFor = id => {
      requireThat(evidence.has(id), 'Unknown opportunity.');
      return cases[id];
    };
    function authored(input, role) {
      const actor = clean(input.actor);
      const rationale = clean(input.rationale);
      requireThat(input.role === role && actor && rationale && input.confirm === true,
        'Confirm the decision and supply a simulated name, authorized role and rationale.');
      return { actor, role, rationale, simulated: true, sequence: ++serial };
    }
    function bind(input) {
      requireThat(currentContext() > 0 && input.contextRevision === currentContext(),
        'Save or review the current institutional context before continuing.');
      return { contextRevision: currentContext(), evidenceRevision: receipt };
    }
    const currentAssessment = state => latest(state.assessments);
    const currentInvestigation = state => latest(state.investigations);
    const currentProposal = state => latest(state.proposals);
    const currentMeasure = state => latest(state.measures);
    const applicable = row => row && row.contextRevision === currentContext();
    const decisionFor = (state, revision) => state.decisions.find(row => row.proposalRevision === revision);

    function saveContext(input) {
      requireThat((input.contextRevision ?? 0) === currentContext(), 'Review the latest context revision.');
      const data = pick(contextFields, input);
      requireThat(data.objectives, 'Enter a simulated strategic objective.');
      if (latest(contexts) && same(latest(contexts).data, data)) return clone(latest(contexts));
      const record = { revision: currentContext() + 1, data };
      contexts.push(record);
      return clone(record);
    }

    function assess(id, input) {
      const state = caseFor(id);
      const binding = bind(input);
      const prior = currentAssessment(state);
      const previousAction = applicable(prior) ? prior.action : undefined;
      requireThat((prior?.revision ?? 0) === input.assessmentRevision, 'Review the latest opportunity assessment.');
      const action = input.action;
      const relevance = clean(input.relevance);
      const assessment = clean(input.assessment);
      requireThat(relevance && assessment, 'Record strategic relevance and your human assessment.');
      const allowed = {
        review: true, investigate: true,
        validate: ['investigate', 'validate', 'select'].includes(previousAction) && applicable(currentInvestigation(state)),
        select: previousAction === 'validate' && evidence.get(id).qualified
          && prior.investigationRevision === currentInvestigation(state)?.revision,
        defer: true, reject: true,
      };
      requireThat(Object.hasOwn(allowed, action) && allowed[action], 'Review or investigate the opportunity before taking this decision.');
      if (['defer', 'reject'].includes(previousAction)) {
        requireThat(['review', 'investigate'].includes(action), 'Explicitly reopen the opportunity for review or investigation.');
      }
      if (action === 'defer') requireThat(clean(input.revisit), 'Record when or why to reconsider the deferral.');
      const result = {
        ...binding, ...authored(input, strategy), revision: state.assessments.length + 1,
        action, relevance, assessment, revisit: clean(input.revisit),
        investigationRevision: currentInvestigation(state)?.revision ?? 0,
      };
      state.assessments.push(result);
      return clone(result);
    }

    function investigate(id, input) {
      const state = caseFor(id);
      const binding = bind(input);
      const assessment = currentAssessment(state);
      requireThat(applicable(assessment) && ['investigate', 'validate', 'select'].includes(assessment.action),
        'Record an investigation request in the current context first.');
      requireThat((currentInvestigation(state)?.revision ?? 0) === input.investigationRevision, 'Review the latest investigation.');
      const data = pick(investigationFields, input);
      requireThat(data.symptoms && data.requirements, 'Record observed symptoms and investigation requirements.');
      const status = input.validate === true ? 'validated' : 'open';
      let confirmation;
      if (status === 'validated') {
        requireThat(!missing(data, ['corroboration', 'operationalSource', 'conflicts', 'reconciliation', 'conclusion']).length
          && input.independent === true && input.sufficient === true,
        'Validation requires an independent operational source, sufficient corroboration, reconciled conflicts and a bounded conclusion.');
        confirmation = authored(input, analyst);
      }
      const record = { ...binding, ...data, status, confirmation, revision: state.investigations.length + 1 };
      state.investigations.push(record);
      return clone(record);
    }

    function ensureSelected(state) {
      const selection = currentAssessment(state);
      requireThat(applicable(selection) && selection.action === 'select'
        && selection.investigationRevision === currentInvestigation(state)?.revision,
      'Select this opportunity for development after reviewing the current context and investigation.');
      return selection;
    }

    function saveProposal(id, input) {
      const state = caseFor(id);
      const binding = bind(input);
      const selection = ensureSelected(state);
      const prior = currentProposal(state);
      requireThat((prior?.revision ?? 0) === input.proposalRevision, 'Review the latest initiative revision.');
      const data = pick(proposalFields, input);
      requireThat(data.name, 'Enter an initiative name to save a draft.');
      const pin = {
        ...binding, assessmentRevision: selection.revision, investigationRevision: currentInvestigation(state)?.revision ?? 0,
        evidence: evidence.get(id),
      };
      if (prior && same(prior.data, data) && same(prior.pin, pin) && !decisionFor(state, prior.revision)) return clone(prior);
      requireThat(!prior || !same(prior.data, data) || !same(prior.pin, pin) || input.newRevision === true,
        'Choose to create a new draft revision before changing an existing decision.');
      const result = { revision: state.proposals.length + 1, data, pin };
      state.proposals.push(result);
      return clone(result);
    }

    function activeProposal(state, input) {
      const selection = ensureSelected(state);
      const proposal = currentProposal(state);
      requireThat(proposal && proposal.revision === input.proposalRevision && !decisionFor(state, proposal.revision),
        'Review the exact current draft initiative revision.');
      requireThat(applicable(proposal.pin) && proposal.pin.assessmentRevision === selection.revision
        && proposal.pin.investigationRevision === (currentInvestigation(state)?.revision ?? 0),
      'Context, assessment or investigation changed. Save a reviewed initiative revision.');
      return proposal;
    }

    function saveMeasure(id, input) {
      const state = caseFor(id);
      const binding = bind(input);
      const proposal = activeProposal(state, input);
      const prior = currentMeasure(state);
      requireThat((prior?.revision ?? 0) === input.measureRevision, 'Review the latest measurement plan.');
      const data = pick(measureFields, input);
      requireThat(data.name, 'Enter a KPI name to save the measurement plan.');
      if (prior && prior.proposalRevision === proposal.revision && same(prior.data, data)) return clone(prior);
      const record = { ...binding, revision: state.measures.length + 1, proposalRevision: proposal.revision, data };
      state.measures.push(record);
      return clone(record);
    }

    function decide(id, input) {
      const state = caseFor(id);
      const binding = bind(input);
      const proposal = activeProposal(state, input);
      requireThat(['approve', 'defer', 'reject'].includes(input.action) && input.reviewed === true,
        'Review this exact proposal and choose a leadership disposition.');
      const measure = currentMeasure(state);
      requireThat((measure?.revision ?? 0) === input.measureRevision, 'Review the latest measurement plan before deciding.');
      const linkedMeasure = measure?.proposalRevision === proposal.revision && applicable(measure) ? measure : null;
      if (input.action === 'approve') {
        const gaps = proposalGaps(proposal.data, currentInvestigation(state));
        requireThat(!gaps.length, 'Complete initiative fields: ' + gaps.join(', ') + '.');
        requireThat(linkedMeasure, 'Save a measurement plan against this initiative revision.');
        const measureGaps = measurementGaps(linkedMeasure.data);
        requireThat(!measureGaps.length, 'Complete measurement fields: ' + measureGaps.join(', ') + '.');
        requireThat(input.conditions === true, 'Confirm review of resources, conditions and dependencies.');
        requireThat(input.approveTarget !== true || linkedMeasure.data.target, 'Enter a valid proposed target before approving it.');
      } else {
        requireThat(input.approveTarget !== true, 'A deferred or rejected proposal cannot approve a target.');
      }
      const decision = {
        ...binding, ...authored(input, leadership), action: input.action, proposalRevision: proposal.revision,
        measureRevision: linkedMeasure?.revision ?? null, targetApproved: input.approveTarget === true,
      };
      state.decisions.push(decision);
      return clone(decision);
    }

    function candidates() {
      return Object.entries(cases).flatMap(([id, state]) => {
        const proposal = currentProposal(state), assessment = currentAssessment(state), investigation = currentInvestigation(state);
        const decision = proposal && decisionFor(state, proposal.revision);
        const measure = currentMeasure(state);
        const current = decision?.action === 'approve' && applicable(decision) &&
          applicable(proposal.pin) && applicable(assessment) && assessment.action === 'select' &&
          assessment.revision === proposal.pin.assessmentRevision &&
          applicable(investigation) && investigation.revision === proposal.pin.investigationRevision &&
          assessment.investigationRevision === investigation.revision &&
          applicable(measure) && measure.proposalRevision === proposal.revision && measure.revision === decision.measureRevision;
        return current ? [{ id, revision: proposal.revision }] : [];
      });
    }
    function release(input) {
      const binding = bind(input);
      requireThat((latest(releases)?.revision ?? 0) === input.releaseRevision && same(input.available, candidates()),
        'Approved revisions changed. Review the current roadmap candidates.');
      requireThat(input.reviewed === true && Array.isArray(input.items) && input.items.length > 0,
        'Review the exact roadmap membership, sequence and approved windows.');
      requireThat(new Set(input.items.map(row => row?.id)).size === input.items.length, 'Choose each initiative at most once.');
      const available = candidates();
      const items = input.items.map(row => {
        requireThat(row && available.some(candidate => candidate.id === row.id && candidate.revision === row.revision),
          'Only exact approved initiative revisions can be released.');
        const state = caseFor(row.id);
        const proposal = state.proposals.find(item => item.revision === row.revision);
        const decision = decisionFor(state, row.revision);
        return { id: row.id, revision: row.revision, proposal: proposal.data, pin: proposal.pin, decision };
      });
      const record = {
        ...binding, ...authored(input, leadership), revision: releases.length + 1, items,
      };
      releases.push(record);
      return clone(record);
    }

    const operations = { saveContext, assess, investigate, saveProposal, saveMeasure, decide, release };
    const actions = [];
    const session = { ...operations, reset, snapshot: () => clone({ contexts, cases, releases, available: candidates() }) };
    if (captureActions) {
      for (const [name, operation] of Object.entries(operations)) {
        session[name] = (...args) => {
          const result = operation(...args);
          actions.push({ name, args: clone(args) });
          return result;
        };
      }
      session.reset = () => { reset(); actions.length = 0; };
      session.actions = () => clone(actions);
    }
    return session;
  }

  const api = { create, leadership, analyst, strategy, proposalGaps, measurementGaps, timeline };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else window.STRATEGIC_PLANNING = api;
})();
