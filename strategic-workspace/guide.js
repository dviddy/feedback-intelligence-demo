/* Read-only workflow projection and draft text. The planning engine owns all decisions. */
(() => {
  const stages = ['Institutional context', 'Opportunity assessment', 'Investigation', 'Initiative development',
    'Measurement planning', 'Leadership approval', 'Roadmap release'];
  const rev = row => row?.revision ?? 0;

  function progress(snapshot, item, domain) {
    const state = snapshot.cases[item.id];
    const context = snapshot.contexts.at(-1);
    const assessment = state.assessments.at(-1);
    const investigation = state.investigations.at(-1);
    const proposal = state.proposals.at(-1);
    const measure = state.measures.at(-1);
    const decision = proposal && state.decisions.find(row => row.proposalRevision === proposal.revision);
    const release = snapshot.releases.at(-1);
    const revision = rev(context);
    const flags = stages.map(() => 'Outstanding');
    const act = (index, label, editor, reason, choice, optional = false) => {
      if (flags[index] === 'Outstanding') flags[index] = 'Current';
      return { stages: stages.map((name, position) => ({ name, status: flags[position], current: Boolean(label) && position === index })),
        next: label ? { label, editor, reason, choice, optional } : null };
    };

    if (!context) return act(0, 'Save institutional context', 'context', 'A saved strategic objective is required before assessing this opportunity.');
    flags[0] = 'Complete';
    const staleAssessment = assessment && assessment.contextRevision !== revision;
    const staleInvestigation = investigation && investigation.contextRevision !== revision;
    const staleDraft = proposal && !decision && (proposal.pin.contextRevision !== revision ||
      proposal.pin.assessmentRevision !== rev(assessment) || proposal.pin.investigationRevision !== rev(investigation));
    if (staleAssessment) flags[1] = 'Review required';
    if (staleInvestigation) flags[2] = 'Review required';
    if (staleDraft) flags[3] = 'Review required';

    // Historical approvals/releases are immutable, but only current approved revisions can be newly released.
    const releaseEligible=snapshot.available.some(row=>row.id===item.id&&row.revision===proposal?.revision);
    if (decision && (decision.action!=='approve'||releaseEligible)) {
      flags[3] = 'Complete';
      flags[4] = decision.measureRevision ? 'Complete' : 'Optional';
      flags[5] = decision.action === 'approve' ? 'Complete' : 'Not applicable';
      flags[6] = decision.action === 'approve'
        ? release?.items.some(row => row.id === item.id && row.revision === proposal.revision) ? 'Complete' : 'Outstanding'
        : 'Not applicable';
      if (decision.action === 'approve') {
        flags[1] = 'Complete';
        flags[2] = state.investigations.find(row => row.revision === proposal.pin.investigationRevision)?.status === 'validated'
          ? 'Complete' : 'Optional';
        if (flags[6] === 'Complete') return act(6, null, null);
        return act(6, 'Release to roadmap', 'release',
          'Leadership approved the initiative. Roadmap release is a separate decision.');
      }
    }
    if (staleAssessment || !assessment) return act(1, staleAssessment ? 'Review assessment in this context' : 'Record assessment',
      'assessment', staleAssessment ? 'The saved context changed. Review strategic relevance before continuing draft work.' :
        'Record the human view of strategic relevance and confirm the assessment.', 'review');

    const action = assessment.action;
    if (['defer', 'reject'].includes(action)) {
      flags[1] = 'Complete';
      for (let i = 2; i < flags.length; i++) if (flags[i] === 'Outstanding') flags[i] = 'Not applicable';
      return act(1, 'Reopen for review', 'assessment', 'The opportunity has a human disposition. Reopen deliberately to continue.', 'review', true);
    }
    if (action === 'review') return act(2, 'Request investigation', 'assessment',
      'Record why this opportunity warrants investigation.', 'investigate');

    if (!investigation || staleInvestigation) return act(2, 'Record investigation', 'investigation',
      'Record observed symptoms and investigation requirements. A controlled pilot or diagnostic can proceed with an open cause.');
    flags[2] = investigation.status === 'validated' ? 'Complete' : 'Optional';
    if (action === 'investigate' || assessment.investigationRevision !== investigation.revision) {
      flags[1] = assessment.investigationRevision && action !== 'investigate' ? 'Review required' : 'Outstanding';
      return act(1, 'Validate organizational relevance', 'assessment',
        'Review the investigation record. This decision concerns organizational relevance.', 'validate');
    }
    if (action === 'validate') {
      if (!item.analysis) return act(1, 'Inspect evidence qualification', 'evidence',
        'Selection requires a qualifying evidence observation for this opportunity.');
      return act(1, 'Select for development', 'assessment',
        'Confirm selection and record why the opportunity warrants development.', 'select');
    }
    flags[1] = 'Complete';

    if (!proposal || staleDraft) return act(3, staleDraft ? 'Review and revise initiative' : 'Develop initiative',
      'proposal', staleDraft ? 'The draft is tied to an earlier context, assessment or investigation.' :
        'Define scope, feasibility, ownership and timing before planning measurement.');
    if (decision) return act(3, 'Develop a new initiative revision', 'proposal',
      'This revision has a leadership disposition. New work requires a new draft.', null, true);

    const gaps = domain.proposalGaps(proposal.data, investigation);
    if (gaps.length) {
      if (gaps.includes('validated cause for intervention')) {
        flags[2] = 'Outstanding';
        return act(2, 'Review root-cause investigation', 'investigation',
          'An intervention requires a validated cause. A limited pilot or diagnostic may proceed with an open cause.');
      }
      return act(3, 'Complete initiative draft', 'proposal', 'Required proposal fields or timing are incomplete.');
    }
    flags[3] = 'Complete';
    if (measure?.proposalRevision !== proposal.revision || measure.contextRevision !== revision) {
      if (measure) flags[4] = 'Review required';
      return act(4, 'Create measurement plan', 'measure', 'Save a measurement plan for the current initiative revision.');
    }
    if (domain.measurementGaps(measure.data).length) return act(4, 'Complete measurement plan', 'measure',
      'Resolve missing definitions or incomplete baseline and target pairs before approval.');
    flags[4] = 'Complete';
    return act(5, 'Review for approval', 'approval', 'An authorized fictional leader must review and explicitly decide on the exact proposal and measurement revisions.');
  }

  function suggestions(item, context, group, receipt) {
    if (!item.analysis) return { entries: [], evidence: [], note: 'Qualifying evidence is unavailable.' };
    const support = item.analysis.observations.slice(0, 5).flatMap(row => row.sources.slice(0, 1));
    const fields = {
      assessment: { assessment: item.impact + ' Assess the relevance to the institution’s objectives.',
        rationale: item.question },
      investigation: { symptoms: item.impact, requirements: item.question },
      proposal: { name: item.title, objective: item.question, scope: item.next,
        alternatives: 'Evaluate the current process and the proposed investigation before selecting an intervention.' },
      measure: { criteria: 'Review evidence coverage and comparability before deciding whether further work is warranted.' }
    };
    return { entries: Object.entries(fields[group] || {}).filter(([,value]) => value),
      evidence: support, provenance: receipt + ' · ' + item.rule + (context ? ' · Context v' + context.revision : ''),
      note: 'Review and edit draft suggestions. Cause, operational data, owners, resources, measures and targets require human input.' };
  }

  window.STRATEGIC_GUIDE = { progress, suggestions };
})();
