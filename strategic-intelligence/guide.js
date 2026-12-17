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

    // Existing approvals and releases remain complete even while institutional inputs are reviewed.
    if (decision) {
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

  const drafts = {
    'sign-in': {
      scope: 'Compare existing recovery wording with a clearer, security-reviewed next step in a controlled scenario.',
      outcome: 'Learn whether eligible participants can identify the approved next step after rejected sign-in.',
      risks: 'Recovery wording could reveal account or credential validity.',
      dependencies: 'Review recovery language and the controlled scenarios with the applicable security reviewers.',
      hypothesis: 'Recovery wording may leave members unsure what they can safely correct.',
      requirements: 'Compare displayed wording and simulated authentication traces across equivalent browser scenarios.',
      numerator: 'Eligible participants identifying the approved next step',
      denominator: 'Eligible participants completing the assigned scenario, by variant',
      definition: 'Share of eligible participants who identify the approved recovery step in their assigned scenario.',
      population: 'Participants who complete the assigned recovery scenario.',
      methodology: 'Use equivalent scenarios and eligibility rules for each variant and preserve the control results for comparison.',
    },
    callback: {
      scope: 'Review links among callback requests, documented promised windows and eligible completion records.',
      outcome: 'Determine whether callback status and promised-window coverage can be evaluated.',
      risks: 'An open request at cutoff could be mistaken for a missed promise.',
      dependencies: 'Confirm simulated access to request, promised-window and completion records.',
      hypothesis: 'Clearer status could help members understand what to expect while waiting.',
      requirements: 'Reconcile requests and later eligible completions, and check whether promised windows were recorded.',
      numerator: 'Eligible requests fulfilled within their documented promised window',
      denominator: 'Evaluable requests whose documented promised window elapsed',
      definition: 'Share of evaluable eligible requests fulfilled within the documented promised window.',
      population: 'Requests with an elapsed documented window and evaluable status.',
      methodology: 'Match request and completion records and report missing windows or unevaluable outcomes separately.',
    },
    card: {
      scope: 'Compare a possible agent confirmation step with a processor status message subject to disclosure review.',
      outcome: 'Learn whether original-card usability can be confirmed after assisted recovery.',
      risks: 'An alternative payment could be mistaken for restored use of the original card.',
      dependencies: 'Confirm authorized processor status access and applicable disclosure requirements.',
      hypothesis: 'A completed purchase can leave the original card’s usability uncertain.',
      requirements: 'Check authorized status records and which status wording can be disclosed.',
      numerator: 'Eligible assisted cases with explicitly confirmed original-card status',
      denominator: 'Eligible assisted cases with observable original-card status',
      definition: 'Share of eligible assisted cases with explicitly confirmed original-card status.',
      population: 'Assisted cases where original-card status is observable.',
      methodology: 'Review separately whether a purchase completed and whether original-card use was explicitly confirmed.',
    },
  };

  function suggestions(item, context, group, receipt) {
    const draft = drafts[item.id];
    if (!draft || !item.analysis) return { entries: [], evidence: [], note: 'Qualifying evidence is unavailable. Document the human input and its source.' };
    const support = item.analysis.observations.flatMap(row => row.sources);
    const qualifications = [...item.analysis.qualifications, ...(item.competingExplanation?.qualifications ?? [])];
    const attribution = qualifications.find(row => row.reason === 'conflictingEvidence')?.observation.sources[0];
    const contrast = [...qualifications.flatMap(row => row.qualifyingEvidence.flatMap(entry => entry.sources)),
      ...item.contextEvidence.filter(row => !row.unavailable)];
    const evidence = [...new Map([...support, ...(attribution ? [attribution] : []), ...contrast]
      .map(row => [row.recordId, row])).values()];
    const exact = rows => rows.map(row => '“' + row.text + '”').join(' ');
    const contextLabel = context?.data.objectives;
    const fields = {
      assessment: {
        relevance: contextLabel ? 'Assess how ' + item.label.toLowerCase() + ' relates to the simulated objective “' + contextLabel + '”.' : '',
        assessment: item.impact + ' ' + draft.outcome + ' Confirm institutional fit during human review.',
        rationale: 'A bounded investigation could clarify this opportunity. ' + draft.requirements,
      },
      investigation: {
        symptoms: item.impact, attribution: attribution ? exact([attribution]) : '',
        hypotheses: draft.hypothesis, conflicts: exact(contrast), requirements: draft.requirements,
      },
      proposal: {
        name: item.label + ' review', objective: 'Evaluate the proposed approach to ' + item.label.toLowerCase() + ' in a bounded synthetic review.', outcome: draft.outcome,
        scope: draft.scope, alternatives: 'Keep the current process while the evidence and feasibility are reviewed.',
        risks: draft.risks, dependencies: draft.dependencies,
      },
      measure: {
        definition: draft.definition, population: draft.population, numerator: draft.numerator,
        denominator: draft.denominator, methodology: draft.methodology,
        criteria: 'Review coverage and comparability before deciding whether further work is warranted.',
      },
    };
    const notes = {
      assessment: 'Review relevance and write the rationale for the specific decision you are confirming.',
      investigation: 'Supply any missing attribution, operational corroboration and bounded conclusion through human investigation.',
      proposal: 'Supply the owner, departments, resources, conditions and any proposed dates.',
      measure: 'Supply the KPI name, owner, collection source, cadence and any sourced baseline or proposed target.',
    };
    return { entries: Object.entries(fields[group] ?? {}).filter(([, value]) => value),
      evidence, note: notes[group], provenance: receipt + ' · ' + item.rule + (context ? ' · Context v' + context.revision : '') };
  }

  window.STRATEGIC_GUIDE = { progress, suggestions };
})();
