(() => {
  const domain = window.STRATEGIC_PLANNING;
  const actions = {
    review: 'Under review', investigate: 'Investigation requested', validate: 'Organizational relevance validated',
    select: 'Selected for development', defer: 'Deferred', reject: 'Rejected',
  };
  const disposition = { approve: 'Approved', defer: 'Deferred', reject: 'Rejected' };
  const contextFields = [
    ['objectives', 'Strategic objectives'], ['priorities', 'Organizational priorities'],
    ['constraints', 'Operational constraints'], ['resources', 'Resource availability'],
    ['horizon', 'Planning horizon'], ['considerations', 'Relevant institutional considerations'],
  ];
  const investigationFields = [
    ['symptoms', 'Observed symptoms'], ['attribution', 'Member attribution'], ['hypotheses', 'Hypotheses'],
    ['conflicts', 'Conflicting evidence'], ['requirements', 'Investigation requirements'],
    ['operationalSource', 'Independent operational source or test reference'],
    ['corroboration', 'Operational corroboration'], ['reconciliation', 'How conflicts were reconciled'],
    ['conclusion', 'Bounded conclusion'],
  ];
  const proposalGroups = [
    ['Purpose and approach', [
      ['name', 'Initiative name', 'text'], ['kind', 'Scope type', ['Diagnostic review', 'Limited pilot', 'Intervention']],
      ['objective', 'Objective'], ['outcome', 'Expected outcome'], ['scope', 'Scope'], ['alternatives', 'Alternatives'],
    ]],
    ['Ownership and feasibility', [
      ['owner', 'Accountable owner', 'text'], ['departments', 'Supporting departments'],
      ['resources', 'Resources'], ['dependencies', 'Dependencies'], ['risks', 'Risks'], ['conditions', 'Approval conditions'],
    ]],
    ['Schedule', [
      ['timing', 'Proposed timing', ['Scheduled', 'Unscheduled']],
      ['start', 'Proposed start', 'date'], ['end', 'Proposed end', 'date'],
    ]],
  ];
  const measurementGroups = [
    ['KPI and eligibility', [
      ['name', 'KPI name', 'text'], ['unit', 'Unit', 'text'], ['purpose', 'Purpose'], ['definition', 'Definition'],
      ['calculation', 'Calculation type', ['Ratio', 'Other']], ['population', 'Eligible population'],
      ['numerator', 'Numerator (for ratios)'], ['denominator', 'Denominator (for ratios)'],
    ]],
    ['Collection and review', [
      ['source', 'Collection source'], ['methodology', 'Collection methodology'], ['owner', 'Measurement owner', 'text'],
      ['cadence', 'Review cadence'], ['criteria', 'Decision criteria'],
    ]],
    ['Baseline and proposed target', [
      ['baseline', 'Fictional baseline assumption (optional)', 'text'], ['baselineProvenance', 'Baseline provenance'],
      ['target', 'Proposed target (optional)', 'text'], ['targetDate', 'Proposed target date', 'date'],
    ]],
  ];
  const latest = rows => rows.at(-1);
  const rev = row => row?.revision ?? 0;
  const decisionFor = (state, revision) => state.decisions.find(row => row.proposalRevision === revision);

  function create(h, session, receipt) {
    const guide = window.STRATEGIC_GUIDE;
    let remembered = {};
    const { node, block, paragraph, fields, button, range, cards, timeline } = h;
    const details = (title, ...children) => node('details', { class: 'planning-disclosure' }, node('summary', {}, title), ...children);
    const note = text => node('p', { class: 'muted' }, text);
    const status = (text, tone = '') => node('span', { class: 'status', 'data-disposition': tone }, text);
    const badge = (state, context) => {
      const last = latest(state.assessments);
      if (last && last.contextRevision !== rev(context)) return status('Context review required', 'deferred');
      if (last?.action === 'select' && last.investigationRevision !== rev(latest(state.investigations))) {
        return status('Investigation review required', 'deferred');
      }
      const decision = decisionFor(state, rev(latest(state.proposals)));
      if (last?.action === 'select' && decision) {
        return status('Initiative ' + disposition[decision.action].toLowerCase() + (h.institutional ? ' (draft)' : ' (simulated)'),
          decision.action === 'approve' ? 'approved-scheduled' : 'deferred');
      }
      return status(actions[last?.action] ?? 'Awaiting human review', last?.action === 'defer' ? 'deferred' : '');
    };

    function opportunityBadge(item, snapshot) {
      const state = snapshot.cases[item.id];
      const proposal = latest(state.proposals);
      const approved=proposal&&decisionFor(state,proposal.revision)?.action==='approve';
      const eligible=snapshot.available.some(row=>row.id===item.id&&row.revision===proposal?.revision);
      const released=latest(snapshot.releases)?.items.find(row=>row.id===item.id);
      if(released && released.revision===proposal?.revision && eligible) return status(h.institutional?'Roadmap draft':'Released (simulated)', 'approved-scheduled');
      if(approved&&!eligible)return status(released?'Historical release · review required':'Historical approval · review required','deferred');
      return badge(state, latest(snapshot.contexts));
    }

    function control([name, label, type], saved) {
      let input;
      if (Array.isArray(type)) {
        input = node('select', { name }, node('option', { value: '' }, 'Choose…'),
          ...type.map(value => node('option', { value }, h.institutional && name === 'role' ? value.replace(/^Simulated /, '') : value)));
      } else if (type) {
        input = node('input', { name, type });
      } else {
        input = node('textarea', { name, rows: '2' });
      }
      if (input.tagName === 'SELECT') {
        for (const option of input.options) option.defaultSelected = option.value === (saved ?? '');
      } else {
        input.defaultValue = saved ?? '';
      }
      input.value = saved ?? '';
      return node('label', { class: 'input-field' }, node('span', {}, h.institutional && name === 'baseline' ? 'Human-supplied baseline (optional)' : label), input);
    }

    const inputs = (schema, saved = {}) => node('div', { class: 'planning-fields' },
      ...schema.map(spec => control(spec, saved[spec[0]])));
    const labeledValues = (schema, data) => fields(schema.filter(([key]) => data[key])
      .map(([key, label]) => [label, data[key]]));
    const check = (name, label) => node('label', { class: 'check-field' },
      node('input', { type: 'checkbox', name }), node('span', {}, label));
    const identity = role => [
      inputs([['actor', h.institutional ? 'Draft author' : 'Simulated decision maker', 'text'], ['role', h.institutional ? 'Draft role' : 'Simulated role', [role]], ['rationale', 'Decision rationale']],
        { actor: remembered.actor, role: remembered.role === role ? role : '' }),
      check('remember', h.institutional ? 'Remember this name and role for this draft session' : 'Remember this fictional name and role for this session'),
      check('confirm', h.institutional ? 'I confirm this human-authored planning draft. Institutional approval is required separately.' : 'I verified the applicable role and confirm this simulated human decision.'),
    ];
    const checked = (data, key) => data[key] === 'on';

    function assistance(item, context, group) {
      const draft = guide.suggestions(item, context, group, receipt);
      const feedback = node('p', { role: 'status', class: 'muted' });
      const accept = button('Use suggestion', event => {
        const form = event.currentTarget.closest('form');
        let applied = 0;
        for (const [name, value] of draft.entries) {
          const input = form.elements.namedItem(name);
          if (!input || input.value.trim()) continue;
          if (name === 'rationale' && form.elements.choice.value !== actions.investigate) continue;
          input.value = value;
          applied++;
        }
        feedback.textContent = applied ? `${applied} draft fields filled. Review and edit them before saving.`
          : 'No eligible empty fields. Your existing text is unchanged.';
      }, { class: 'outline', 'data-use-draft': group });
      const labels = { relevance: 'Strategic relevance', assessment: 'Human assessment', rationale: 'Investigation rationale',
        symptoms: 'Observed symptoms', attribution: 'Member attribution', hypotheses: 'Hypotheses',
        conflicts: 'Conflicting evidence', requirements: 'Investigation requirements',
        name: 'Initiative name', objective: 'Objective', outcome: 'Expected outcome', scope: 'Scope',
        alternatives: 'Alternatives', risks: 'Risks', dependencies: 'Dependencies', definition: 'KPI definition',
        population: 'Eligible population', numerator: 'Numerator', denominator: 'Denominator',
        methodology: 'Collection methodology', criteria: 'Review considerations' };
      return details('Draft assistance',
        note('Preview local drafting suggestions. Accept to fill empty fields only.'),
        ...(draft.entries.length ? [fields(draft.entries.map(([name, value]) => [labels[name], value])),
          details('Suggestion evidence', note(draft.provenance),
            ...draft.evidence.map(row => node('figure', { class: 'quote' }, node('blockquote', {}, row.text),
              node('figcaption', {}, row.recordId)))),
          accept, feedback] : []), note(draft.note));
    }

    function editor(title, groups, submitLabel, run, key) {
      const alert = node('p', { class: 'form-error', role: 'alert' });
      const form = node('form', { class: 'planning-form', novalidate: '' }, ...groups, alert);
      const disclosure = details(title, form);
      disclosure.dataset.editor = key;
      const cancel = button('Cancel', () => {
        form.reset();
        alert.textContent = '';
        disclosure.open = false;
        disclosure.firstElementChild.focus();
      }, { class: 'outline' });
      form.append(node('div', { class: 'form-actions' },
        node('button', { type: 'submit', class: 'primary' }, submitLabel), cancel));
      form.addEventListener('submit', event => {
        event.preventDefault();
        alert.textContent = '';
        const values = Object.fromEntries(new FormData(form));
        const previous = remembered;
        if (checked(values, 'remember') && checked(values, 'confirm') && values.actor?.trim() && values.role) {
          remembered = { actor: values.actor.trim(), role: values.role };
        }
        try {
          run(values);
        } catch (error) {
          remembered = previous;
          alert.textContent = error.message;
        }
      });
      return disclosure;
    }

    const authorInput = data => ({ ...data, confirm: checked(data, 'confirm') });
    const decisionInfo = record => fields([
      [h.institutional ? 'Draft author' : 'Simulated decision maker', record.actor], ['Authority', h.institutional ? record.role.replace(/^Simulated /, '') : record.role],
      ['Decision rationale', record.rationale], ['Decision sequence', String(record.sequence)],
      ['Context and evidence', `Context v${record.contextRevision} · ${record.evidenceRevision}`],
    ]);

    function contextSection(snapshot, done) {
      const context = latest(snapshot.contexts);
      const setup=inputs(contextFields,context?.data);
      const suggestions={objectives:'Example: Reduce member effort and improve digital reliability',priorities:'Example: Digital experience and service resolution',constraints:'Example: Vendor release windows or staffing capacity',resources:'Example: Existing staff, cross-functional support, or dedicated resources',horizon:'Example: 12 months',considerations:'Example: Regulatory review, existing initiatives, dependencies'};
      for(const [name,placeholder] of Object.entries(suggestions)){const field=setup.querySelector('[name="'+name+'"]');if(field)field.placeholder=placeholder;}
      const example={objectives:'Reduce member effort and improve digital reliability.',priorities:'Digital experience improvement and operational efficiency.',constraints:'Existing staffing capacity and vendor release windows.',resources:'Cross-functional support; project resources to be confirmed.',horizon:'12 months',considerations:'Validate transaction outcomes and privacy requirements before intervention.'};
      const sample=!h.institutional?button('Load fictional credit union example',()=>{for(const [name,value] of Object.entries(example)){const input=setup.querySelector('[name="'+name+'"]');if(input&&!input.value.trim())input.value=value;}},{class:'outline'}):null;
      return node('section', { class: 'planning-section', id: 'planning-context' },
        node('h2', {}, 'Define strategic objectives'),
        paragraph(h.institutional ? 'Enter institution-specific inputs for human review. These remain working drafts.' : 'Enter fictional institutional inputs for this planning session.'),
        ...(context ? [
          note(`Current context v${context.revision}`),
          details('Review current context', labeledValues(contextFields, context.data)),
        ] : [note('Save a strategic objective to begin assessment.')]),
        editor(context ? 'Revise strategic objectives' : 'Enter institutional context', [
          ...(sample?[note('Optional example fills only empty fields; review before saving.'),sample]:[]), setup,
        ], 'Save strategic objectives', data => {
          const saved = session.saveContext({ ...data, contextRevision: rev(context) });
          done(`Context v${saved.revision} saved. Earlier drafts require review if their context changed.`, '#planning-context summary');
        }, 'context'));
    }

    function assessmentPanel(item, state, context, done, jumpEvidence) {
      const prior = latest(state.assessments);
      const investigation = latest(state.investigations);
      const applicable = prior?.contextRevision === rev(context);
      const investigationCurrent = investigation?.contextRevision === rev(context);
      const choices = ['review', 'investigate'];
      if (applicable && !['defer', 'reject'].includes(prior.action)) {
        if (investigationCurrent && ['investigate', 'validate', 'select'].includes(prior.action)) choices.push('validate');
        if (prior.action === 'validate' && prior.investigationRevision === rev(investigation)) choices.push('select');
        choices.push('defer', 'reject');
      } else if (!applicable) choices.push('defer', 'reject');

      return [
        node('div', { class: 'assessment-grid' },
          block('Observed impact', paragraph(item.analysis ? item.impact : 'Qualifying evidence unavailable.'),
            button('Inspect exact evidence', jumpEvidence, { class: 'text-link' })),
          block('Human strategic assessment', badge(state, context),
            ...(prior ? [paragraph(prior.relevance), paragraph(prior.assessment),
              note(`Assessment v${prior.revision} · Context v${prior.contextRevision}`)]
              : [note('Strategic relevance awaits a human assessment.')]))),
        block('Opportunity decisions',
          ...(context ? [editor('Record assessment and decision', [
            inputs([['relevance', 'Strategic relevance'], ['assessment', 'Human assessment'],
              ['choice', 'Opportunity decision', choices.map(action => actions[action])],
              ['revisit', 'Review trigger or open timing (for deferral)']], prior),
            assistance(item, context, 'assessment'),
            ...identity(domain.strategy),
          ], 'Confirm opportunity decision', data => {
            const action = choices.find(key => actions[key] === data.choice);
            const result = session.assess(item.id, {
              ...authorInput(data), action, contextRevision: rev(context), assessmentRevision: rev(prior),
            });
            done(`${actions[result.action]} · assessment v${result.revision} saved.`);
          }, 'assessment')] : [note('Save institutional context to record a decision.')]),
          ...(state.assessments.length ? [details('Opportunity decision history', ...state.assessments.toReversed().map(row =>
            details(`v${row.revision} · ${actions[row.action]}`, paragraph(row.relevance), paragraph(row.assessment),
              ...(row.revisit ? [paragraph(row.revisit)] : []), decisionInfo(row))))] : [])),
        block('Root-cause investigation',
          investigation ? status(investigation.status === 'validated' ? 'Bounded cause validated' : 'Cause open') : note('No investigation record yet.'),
          ...(investigation && !investigationCurrent ? [note(`Investigation v${investigation.revision} requires review in the current context.`)] : []),
          note('Feedback can identify a symptom or member attribution. Validation requires sufficient operational corroboration and a human decision.'),
          ...(applicable && ['investigate', 'validate', 'select'].includes(prior.action) ? [
            editor('Record investigation', [
              inputs(investigationFields.slice(0, 5), investigation),
              assistance(item, context, 'investigation'),
              details('Operational corroboration and conclusion', inputs(investigationFields.slice(5), investigation)),
              details('Confirm a bounded root cause', check('validate', 'Validate this bounded cause.'),
                check('independent', 'The operational source is independent of member feedback.'),
                check('sufficient', 'I reviewed corroboration and reconciled the conflicting evidence.'),
                ...identity(domain.analyst)),
            ], 'Save investigation', data => {
              const result = session.investigate(item.id, {
                ...authorInput(data), validate: checked(data, 'validate'), independent: checked(data, 'independent'),
                sufficient: checked(data, 'sufficient'), contextRevision: rev(context), investigationRevision: rev(investigation),
              });
              done(`Investigation v${result.revision} saved · cause ${result.status}.`);
            }, 'investigation'),
          ] : [note('Request investigation in the opportunity decision to start a record.')]),
          ...(state.investigations.length ? [details('Investigation history', ...state.investigations.toReversed().map(row =>
            details(`v${row.revision} · Context v${row.contextRevision} · Cause ${row.status}`,
              labeledValues(investigationFields, row), ...(row.confirmation ? [decisionInfo({ ...row, ...row.confirmation })] : []))))] : [])),
      ];
    }

    function proposalReview(proposal, decision) {
      const { pin, data, revision } = proposal;
      return [
        cards([
          ['Accountable owner', data.owner || 'Awaiting input'],
          ['Approval status', decision ? disposition[decision.action] : 'Draft'],
          [decision?.action === 'approve' ? 'Approved timing' : 'Proposed timing',
            data.start && data.end && data.start <= data.end && Number.isFinite(Date.parse(data.start))
              && Number.isFinite(Date.parse(data.end)) ? range([data.start, data.end]) : data.timing || 'Awaiting input'],
        ]),
        note(`Initiative v${revision} · Context v${pin.contextRevision} · Assessment v${pin.assessmentRevision} · Investigation v${pin.investigationRevision}`),
        details('Scope, feasibility and linked evidence', ...proposalGroups.map(([title, schema]) =>
          block(title, labeledValues(schema, data))),
        note(`${pin.evidenceRevision} · ${pin.evidence.rule}`),
        ...(pin.evidence.recordIds.length ? [fields([['Exact supporting records', pin.evidence.recordIds.join(', ')]])] : [])),
        ...(decision ? [details('Review decision provenance', decisionInfo(decision),
          note(`Reviewed initiative v${decision.proposalRevision} · ${decision.measureRevision ? 'Measurement v' + decision.measureRevision : 'Measurement unavailable'}`))] : []),
      ];
    }

    function initiativePanel(item, state, context, done) {
      const proposal = latest(state.proposals);
      const assessment = latest(state.assessments);
      const investigation = latest(state.investigations);
      const measure = latest(state.measures);
      const decision = decisionFor(state, rev(proposal));
      const ready = assessment?.action === 'select' && assessment.contextRevision === rev(context)
        && assessment.investigationRevision === rev(investigation);
      const current = ready && proposal?.pin.contextRevision === rev(context)
        && proposal.pin.assessmentRevision === rev(assessment) && proposal.pin.investigationRevision === rev(investigation);
      const currentMeasure = measure?.proposalRevision === rev(proposal) && measure.contextRevision === rev(context) ? measure : null;
      const gaps = proposal && !decision ? domain.proposalGaps(proposal.data, investigation) : [];
      const linkedGaps = currentMeasure ? domain.measurementGaps(currentMeasure.data) : [];
      return [
        block(proposal?.data.name ?? 'Initiative development',
          ...(proposal ? proposalReview(proposal, decision) : [note('No proposal in this session.')]),
          ...(proposal && !current && !decision ? [note('Review the latest context, assessment and investigation, then save a reviewed draft revision.')] : []),
          ...(ready ? [editor(proposal ? 'Revise proposal' : 'Develop initiative', [
            assistance(item, context, 'proposal'), ...proposalGroups.map(([title, schema], index) =>
              index === 0 ? inputs(schema, proposal?.data) : details(title, inputs(schema, proposal?.data)))],
          proposal ? 'Save reviewed draft revision' : 'Save initiative draft', data => {
            const saved = session.saveProposal(item.id, {
              ...data, contextRevision: rev(context), proposalRevision: rev(proposal), newRevision: Boolean(decision),
            });
            done(`Initiative v${saved.revision} saved as a draft.`);
          }, 'proposal')] : [note('Validate organizational relevance and select this opportunity in Assessment to develop an initiative.')]),
          ...(proposal && !decision ? [
            ...(gaps.length ? [note(`Outstanding initiative fields: ${gaps.join(', ')}.`)] : []),
            ...(!currentMeasure ? [note('Save a measurement plan for this initiative revision before approval.')]
              : linkedGaps.length ? [note(`Outstanding measurement fields: ${linkedGaps.join(', ')}.`)] : []),
          ] : [])),
        ...(current && !decision ? [block('Leadership decision',
          editor(`Review and decide initiative v${proposal.revision}`, [
            note(`Exact review · initiative v${proposal.revision} · ${currentMeasure ? 'measurement v' + currentMeasure.revision : 'measurement unavailable'} · context v${rev(context)}`),
            inputs([['choice', 'Leadership disposition', ['Approve', 'Defer', 'Reject']]]),
            check('reviewed', 'I reviewed this exact proposal and its linked measurement plan, if present.'),
            check('conditions', 'I reviewed the resources, dependencies, risks and approval conditions.'),
            ...(currentMeasure?.data.target ? [check('approveTarget', `Approve the proposed target: ${currentMeasure.data.target} by ${currentMeasure.data.targetDate}.`)] : []),
            ...identity(domain.leadership),
          ], 'Confirm leadership decision', data => {
            const result = session.decide(item.id, {
              ...authorInput(data), action: data.choice?.toLowerCase(), reviewed: checked(data, 'reviewed'),
              conditions: checked(data, 'conditions'), approveTarget: checked(data, 'approveTarget'),
              contextRevision: rev(context), proposalRevision: rev(proposal), measureRevision: rev(measure),
            });
            done(`Initiative v${result.proposalRevision} · ${disposition[result.action].toLowerCase()}.`);
          }, 'approval'))] : []),
        ...(state.proposals.length > 1 ? [block('Initiative revision history',
          ...state.proposals.slice(0, -1).reverse().map(row => details(
            `v${row.revision} · ${row.data.name} · ${disposition[decisionFor(state, row.revision)?.action] ?? 'Draft'}`,
            ...proposalReview(row, decisionFor(state, row.revision)))))] : []),
      ];
    }

    function measureReview(measure, approval) {
      const data = measure?.data;
      const targetApproved = approval?.action === 'approve' && approval.targetApproved && approval.measureRevision === measure?.revision;
      return [
        cards([
          ['Baseline', data?.baseline || 'Unavailable', data?.baseline ? (h.institutional ? 'Human-supplied assumption' : 'Fictional assumption') : ''],
          ['Target', data?.target || 'Unavailable', data?.target ? `${targetApproved ? (h.institutional ? 'Draft target · review required' : 'Approved · simulated') : 'Proposed'}${data.targetDate ? ' · ' + data.targetDate : ''}` : ''],
          ['Actual outcome', 'Unavailable'],
        ]),
        ...(data ? [
          note(`Measurement v${measure.revision} · Initiative v${measure.proposalRevision} · Context v${measure.contextRevision}`),
          details('Definition, collection and provenance', ...measurementGroups.map(([title, schema]) =>
            block(title, labeledValues(schema, data)))),
          ...(targetApproved ? [details('Target approval provenance', decisionInfo(approval))] : []),
        ] : []),
      ];
    }

    function measurementPanel(item, state, context, done) {
      const proposal = latest(state.proposals);
      const prior = latest(state.measures);
      const current = prior?.proposalRevision === rev(proposal) ? prior : null;
      const decision = decisionFor(state, rev(proposal));
      const assessment = latest(state.assessments);
      const edit = proposal && !decision && proposal.pin.contextRevision === rev(context)
        && proposal.pin.assessmentRevision === rev(assessment) && assessment.action === 'select'
        && proposal.pin.investigationRevision === rev(latest(state.investigations));
      return [
        block(current?.data.name ?? 'Measurement planning', ...measureReview(current, decision),
          ...(edit ? [editor(current ? 'Revise measurement plan' : 'Develop measurement plan',
            [assistance(item, context, 'measure'), ...measurementGroups.map(([title, schema], index) =>
              index === 0 ? inputs(schema, prior?.data) : details(title, inputs(schema, prior?.data)))],
            'Save measurement plan', data => {
              const saved = session.saveMeasure(item.id, {
                ...data, contextRevision: rev(context), proposalRevision: rev(proposal), measureRevision: rev(prior),
              });
              done(`Measurement v${saved.revision} saved for initiative v${saved.proposalRevision}.`);
            }, 'measure')] : [note('Measurement changes require a current draft initiative. Approve a proposed target explicitly during leadership review.')]),
          ...(state.measures.some(row => row !== current) ? [details('Earlier measurement revisions',
            ...state.measures.filter(row => row !== current).toReversed().map(row =>
              details(`v${row.revision} · ${row.data.name}`, ...measureReview(row, decisionFor(state, row.proposalRevision)))))] : [])),
      ];
    }

    function roadmapSection(snapshot, done, model) {
      const context = latest(snapshot.contexts);
      const released = latest(snapshot.releases);
      const ordered = new Map(released?.items.map((row, index) => [row.id, index + 1]));
      const schedule = proposal => proposal.timing === 'Scheduled' ? range([proposal.start, proposal.end]) : 'Unscheduled';
      const itemList = (title, items) => node('section', { class: 'plan-list' }, node('h3', {}, title),
        ...(items.length ? items : [note('No items in this section.')]));
      const approvedDetails = row => details(`${row.proposal.name} · v${row.revision}`,
        paragraph(`${row.proposal.owner} · ${schedule(row.proposal)}${row.sequence ? ' · Sequence ' + row.sequence : ''}`), decisionInfo(row.decision),
        fields([['Conditions', row.proposal.conditions], ['Dependencies', row.proposal.dependencies]]));
      const releaseDetails = plan => details(`${h.institutional ? 'Roadmap draft' : 'Released roadmap'} v${plan.revision}`,
        decisionInfo(plan), ...plan.items.map((row, index) => details(`Sequence ${index + 1}`, approvedDetails(row))));
      const scheduled = released?.items.filter(row => row.proposal.timing === 'Scheduled') ?? [];
      const unscheduled = released?.items.map((row, index) => ({ ...row, sequence: index + 1 }))
        .filter(row => row.proposal.timing === 'Unscheduled') ?? [];
      const unreleased = snapshot.available.filter(row =>
        !released?.items.some(item => item.id === row.id && item.revision === row.revision));
      const other = Object.entries(snapshot.cases).flatMap(([id,state]) => {
        const proposal = latest(state.proposals);
        if (!proposal) return [];
        const decision = decisionFor(state, proposal.revision);
        return [{ proposal, decision, historical:decision?.action==='approve'&&!snapshot.available.some(row=>row.id===id&&row.revision===proposal.revision) }];
      });
      const candidates = snapshot.available.map(({ id, revision }) => {
        const state = snapshot.cases[id];
        const { data: proposal, pin } = state.proposals.find(row => row.revision === revision);
        const order = ordered.get(id);
        return details(`${proposal.name} · v${revision} · ${schedule(proposal)}`,
          note(`Approved against context v${pin.contextRevision} · ${pin.evidenceRevision}`),
          fields([['Owner', proposal.owner], ['Conditions', proposal.conditions], ['Dependencies', proposal.dependencies]]),
          check('include-' + id, 'Include this exact approved revision'),
          inputs([['order-' + id, 'Release sequence (1, 2, …)', 'number']], { ['order-' + id]: order ?? '' }));
      });

      return node('section', { id: 'roadmap', class: 'planning-section' },
        node('h2', {}, 'Strategic roadmap'),
        released ? paragraph(h.institutional ? `Roadmap draft v${released.revision} · Prepared by ${released.actor}` : `Released roadmap v${released.revision} · Simulated release by ${released.actor}`)
          : note('No roadmap release in this session. Approval and release are separate decisions.'),
        ...(released && h.institutional ? [h.reviewExport ? window.STRATEGIC_REPORT.view({ node, button, range, reviewExport: revision => h.reviewExport({ kind: 'strategic', revision, actions: session.actions() }) }, snapshot, model) : note('Use the authenticated reviewed report delivery workflow.')] : []),
        ...(released && !h.institutional ? [window.STRATEGIC_REPORT.view({ node, button, range, printReport: h.printReport }, snapshot, model)] : []),
        ...(released && released.items.some(item=>!snapshot.available.some(row=>row.id===item.id&&row.revision===item.revision)) ? [note('Historical release preserved. One or more released revisions need fresh review before inclusion in a new release.')] : []),
        ...(scheduled.length ? [timeline(domain.timeline(released.items))] : []),
        ...(other.length||released?[node('div', { class: 'plan-grid' },
          itemList('Released · unscheduled', unscheduled.map(approvedDetails)),
          itemList('Approved · awaiting release', unreleased.map(({ id, revision }) => {
            const state = snapshot.cases[id];
            return approvedDetails({
              revision, proposal: state.proposals.find(row => row.revision === revision).data,
              decision: decisionFor(state, revision),
            });
          })),
          itemList('Historical approvals · review required', other.filter(row=>row.historical).map(({proposal})=>note(`${proposal.data.name} · v${proposal.revision} · not eligible for a new release`))),
          itemList('Drafts awaiting approval', other.filter(row => !row.decision)
            .map(({ proposal }) => note(`${proposal.data.name} · v${proposal.revision}`))),
          itemList('Deferred or rejected proposals', other.filter(row => row.decision && row.decision.action !== 'approve')
            .map(({ proposal, decision }) => note(`${proposal.data.name} · v${proposal.revision} · ${disposition[decision.action]}`))))]:[cards([['Opportunities',String(model.cases.length)],['Draft initiatives','0'],['Approved','0'],['Released','0']]),note('Start by defining strategic objectives and reviewing an opportunity. Approval and release are separate decisions.')]),
        ...(snapshot.available.length && context ? [
          editor(released ? 'Review a new roadmap release' : 'Review first roadmap release', [
            paragraph('Select approved revisions and assign consecutive sequence numbers to the included items.'),
            ...candidates,
            check('reviewed', 'I reviewed the exact revisions, approved windows, conditions and release sequence.'),
            ...identity(domain.leadership),
          ], 'Confirm roadmap release', data => {
            const orderedItems = snapshot.available.filter(row => checked(data, 'include-' + row.id))
              .map(row => ({ row, order: Number(data['order-' + row.id]) })).sort((a, b) => a.order - b.order);
            if (orderedItems.some((entry, index) => entry.order !== index + 1)) {
              throw new Error('Enter consecutive sequence numbers for included initiatives beginning with 1.');
            }
            const saved = session.release({
              ...authorInput(data), reviewed: checked(data, 'reviewed'), contextRevision: rev(context),
              releaseRevision: rev(released), available: snapshot.available, items: orderedItems.map(entry => entry.row),
            });
            done(`Roadmap v${saved.revision} released.`, '#roadmap summary');
          }, 'release'),
        ] : []),
        ...(snapshot.releases.length ? [details('Released roadmap history',
          ...snapshot.releases.toReversed().map(releaseDetails))] : []));
    }

    function panel(tab, item, snapshot, done, jumpEvidence) {
      const state = snapshot.cases[item.id];
      const context = latest(snapshot.contexts);
      if (tab === 'Assessment') return assessmentPanel(item, state, context, done, jumpEvidence);
      if (tab === 'Initiative') return initiativePanel(item, state, context, done);
      if (tab === 'Measurement') return measurementPanel(item, state, context, done);
      return [block('Planning status', opportunityBadge(item, snapshot),
        button('View exact evidence', jumpEvidence, { class: 'text-link' }),
        paragraph(h.institutional ? 'Record the draft assessment in Assessment to begin planning.' : 'Record the simulated assessment in Assessment to begin planning.'),
        note(h.institutional ? 'The supporting evidence comes from the approved extract. Decisions and releases in this session remain working drafts pending institutional approval.' : 'The supporting evidence comes from the bundled walkthrough fixtures. All institutional decisions in this session are fictional inputs.'))];
    }

    function progress(item, snapshot, navigate) {
      const workflow = guide.progress(snapshot, item, domain);
      const current = latest(snapshot.contexts);
      return node('section', { class: 'workflow', 'aria-label': 'Planning progress' },
        node('ol', { class: 'workflow-stages', role: 'list' }, ...workflow.stages.map(row =>
          node('li', { 'data-state': row.status, ...(row.current ? { 'aria-current': 'step' } : {}) },
            node('span', { class: 'workflow-marker', 'aria-hidden': 'true' }, row.status === 'Complete' ? '✓' : ''),
            node('strong', {}, row.name), node('span', {
              class: ['Optional', 'Review required'].includes(row.status) ? 'workflow-status' : 'screen-reader',
            }, row.status)))),
        ...(workflow.next ? [node('div', { class: 'workflow-next' },
          button(workflow.next.label, () => navigate(workflow.next), { class: workflow.next.optional ? 'outline' : 'primary', 'data-next': workflow.next.editor }),
          note(workflow.next.reason))] : [note('Latest approved initiative is on the released roadmap.')]),
        ...(current ? [details(`Review saved context v${current.revision}`, labeledValues(contextFields, current.data))] : []));
    }

    return { panel, contextSection, roadmapSection, opportunityBadge, progress, snapshot: session.snapshot,
      selectChoice(form, choice) { form.elements.choice.value = actions[choice]; },
      reset() { remembered = {}; session.reset(); } };
  }

  window.STRATEGIC_PLANNING_VIEW = { create };
})();
