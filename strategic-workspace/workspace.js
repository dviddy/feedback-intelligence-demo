/* Public Strategic Intelligence controller adapted to an authorized fabricated snapshot. */
(function(root) {
  root.mountStrategicWorkspace = function(host, snapshot, strategic, {publicDemo = false, reviewExport = null} = {}) {
  const institutional = snapshot.synthetic === false;
  const shadow=host.attachShadow({mode:'open'});
  const owner=host.ownerDocument;
  const style=owner.createElement('link');
  style.rel='stylesheet'; style.href=publicDemo ? './strategic-workspace/preview.css' : '/strategic-workspace/preview.css';
  const body=owner.createElement('div');
  body.className='strategic-body';
  body.innerHTML='<main class="shell"><div id="preview"></div><div id="preview-announcement" class="screen-reader" role="status"></div></main><dialog id="opportunity-dialog" aria-labelledby="case-title"></dialog>';
  shadow.append(style,body);
  const document={getElementById:id=>shadow.getElementById(id),querySelector:selector=>shadow.querySelector(selector),createElement:tag=>owner.createElement(tag)};
  const window=root;
  let printSurface, printTimer;
  function clearPrint() {
    if(printTimer) root.clearTimeout(printTimer);
    printSurface?.remove();
    printSurface=undefined;
    owner.body.removeAttribute('data-fi-strategy-print');
    root.removeEventListener('afterprint',clearPrint);
  }
  function printReport(reportBody) {
    if(institutional || !host.isConnected || !reportBody.isConnected) return;
    clearPrint();
    printSurface=owner.createElement('div');
    printSurface.className='fi-strategy-print';
    printSurface.append(reportBody.cloneNode(true));
    owner.body.append(printSurface);
    owner.body.setAttribute('data-fi-strategy-print','');
    root.addEventListener('afterprint',clearPrint,{once:true});
    printTimer=root.setTimeout(clearPrint,60000);
    try { root.print(); } catch(error) { clearPrint(); throw error; }
  }
  const mount = document.getElementById('preview');
  const dialog = document.getElementById('opportunity-dialog');
  const dateOptions = { timeZone: 'UTC', month: 'short', day: 'numeric', year: 'numeric' };
  const fullDate = new Intl.DateTimeFormat('en-US', dateOptions);
  const month = new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', month: 'short' });
  const asDate = value => new Date(value);
  const range = period => period ? fullDate.formatRange(asDate(period[0]), asDate(period[1])) : 'Unavailable / not selected';
  const percent = new Intl.NumberFormat('en-US', { style: 'percent', maximumFractionDigits: 1 });
  const announcement = document.getElementById('preview-announcement');
  let model;
  let planning;
  let mode = 'walkthrough';
  const tabs = ['Overview', 'Evidence', 'Assessment', 'Initiative', 'Measurement'];

  // All fixture and scenario content enters the DOM as text.
  function node(tag, options = {}, ...children) {
    const element = document.createElement(tag);
    for (const [name, value] of Object.entries(options)) element.setAttribute(name, value);
    element.append(...children);
    return element;
  }

  const block = (title, ...children) => node('section', { class: 'detail-block' }, node('h3', {}, title), ...children);
  const paragraph = text => node('p', {}, text);
  const field = (label, text) => node('div', {}, node('dt', {}, label), node('dd', {}, text));
  const fields = entries => node('dl', { class: 'fields' }, ...entries.map(([label, text]) => field(label, text)));
  const cards = (entries, className = 'status-grid') => node('dl', { class: className },
    ...entries.map(([label, value, detail]) => node('div', { class: 'summary-card' },
      node('dt', {}, label), node('dd', {}, value, ...(detail ? [node('span', {}, detail)] : [])))));
  const link = (href, text, className = 'text-link') => {
    const anchor=node('a',{href,class:className},text);
    anchor.addEventListener('click',event=>{event.preventDefault(); shadow.querySelector(href)?.scrollIntoView?.({block:'start'});});
    return anchor;
  };
  const countPhrase = (count, unit) => `${count} ${unit}${count === 1 ? '' : 's'}`;
  function button(text, handler, options = {}) {
    const element = node('button', { type: 'button', ...options }, text);
    element.addEventListener('click', handler);
    return element;
  }

  function resizeHandle(corner, horizontal, vertical, setExpanded) {
    const handle = node('span', { class: `resize-handle ${corner}`, 'aria-hidden': 'true' });
    handle.addEventListener('pointerdown', event => {
      if (!event.isPrimary || event.button !== 0) return;
      event.preventDefault();
      const { width, height } = dialog.getBoundingClientRect();
      const { clientX, clientY, pointerId } = event;
      const drag = new AbortController();
      const options = { signal: drag.signal };
      handle.setPointerCapture(pointerId);
      window.addEventListener('pointermove', move => {
        if (move.pointerId !== pointerId) return;
        // The dialog stays centered, so each edge moves half the change in size.
        const nextWidth = Math.max(0, width + 2 * horizontal * (move.clientX - clientX));
        const nextHeight = Math.max(0, height + 2 * vertical * (move.clientY - clientY));
        dialog.style.setProperty('--dialog-width', `${nextWidth}px`);
        dialog.style.setProperty('--dialog-height', `${nextHeight}px`);
        dialog.classList.add('is-resized');
        setExpanded(false);
      }, options);
      const end = released => { if (released.pointerId === pointerId) drag.abort(); };
      window.addEventListener('pointerup', end, options);
      window.addEventListener('pointercancel', end, options);
      window.addEventListener('blur', () => drag.abort(), options);
      dialog.addEventListener('close', () => drag.abort(), options);
    });
    return handle;
  }

  const status = item => node('span', { class: 'status', 'data-disposition': item.decision.disposition }, item.decision.status);
  const titled = (title, description) => node('div', { class: 'section-heading' },
    node('h2', {}, title), node('p', { class: 'muted' }, description));
  const decisionLine = decision => `${decision.actor} · ${fullDate.format(asDate(decision.date))}`;

  function supportSummary(item) {
    if (!item.analysis) return 'Qualifying evidence unavailable';
    return item.impact;
  }

  function summaryMetrics(model, snapshot) {
    const { plan } = model;
    if (!snapshot) return [model.cases.length, plan.scheduled.length + plan.unscheduled.length,
      plan.scheduled.length, plan.deferred.length];
    const deferred = Object.values(snapshot.cases).filter(state => {
      const proposal = state.proposals.at(-1);
      const decision = state.decisions.find(row => row.proposalRevision === proposal?.revision);
      return decision?.action === 'defer';
    }).length;
    const scheduled = snapshot.releases.at(-1)?.items.filter(row => row.proposal.timing === 'Scheduled').length ?? 0;
    return [model.cases.length, snapshot.available.length, scheduled, deferred];
  }

  function overview(model, snapshot) {
    const labels = ['Evidence-backed opportunities', institutional ? 'Current draft approvals' : 'Current simulated approvals', 'Scheduled in latest release', 'Deferred proposals'];
    const state = snapshot || planning.snapshot();
    const summary = summaryMetrics(model, state);
    const context = state.contexts.at(-1);

    return node('section', { class: 'executive', 'aria-labelledby': 'preview-title' },
      node('div', {},
        node('h1', { id: 'preview-title' }, 'Strategic Intelligence'),
        node('p', { class: 'institution' }, institutional ? model.context.institution : 'Member Experience Strategic Assessment'),
        node('p', { class: 'executive-note' }, institutional ? 'Institutional feedback · Human-authored planning drafts' : 'Synthetic feedback · Simulated planning decisions')),
      node('dl', { class: 'periods', 'aria-label': 'Reporting periods' },
        field('Fixed evidence period', range(model.evidenceReceipt.current)),
        field('Comparison period', model.evidenceReceipt.comparison ? range(model.evidenceReceipt.comparison) : 'Not used for strategic planning')),
      cards(labels.map((label, index) => [label, String(summary[index])]), 'summary-metrics'),
      ...(!snapshot ? [node('details', { class: 'institution-details' },
        node('summary', {}, 'Institution context'),
        fields([['Strategic objectives', context?.data.objectives || 'Awaiting human input'],
          ['Priorities', context?.data.priorities || model.context.priorities], ['Constraints', context?.data.constraints || model.context.constraints],
          ['Resources', context?.data.resources || 'Awaiting human input'], ['Provenance', context ? (institutional ? 'Human-entered draft context v' : 'Human-entered simulated context v') + context.revision : model.context.provenance]]))] : []));
  }

  function opportunityCards(model, snapshot) {
    return node('section', { id: 'opportunities', 'aria-labelledby': 'opportunities-title' },
      node('div', { class: 'section-heading opportunities-heading' },
        node('h2', { id: 'opportunities-title' }, 'What should leadership consider?'),
        link('#roadmap', 'View strategic roadmap')),
      node('div', { class: 'card-grid' }, ...model.cases.map(item => {
        const open = button('Review opportunity', event => openCase(item, model, event.currentTarget),
          { id: `open-${item.id}`, class: 'outline', 'aria-label': `Review opportunity: ${item.label}`, 'aria-haspopup': 'dialog' });
        return node('article', { class: 'opportunity-card', 'data-case': item.id },
          node('div', { class: 'card-top' }, node('p', { class: 'case-label' }, item.label),
            planning.opportunityBadge(item, snapshot || planning.snapshot())),
          node('h3', {}, item.title),
          node('p', { class: 'card-evidence' }, supportSummary(item)),
          node('p', {class:'card-question'}, item.question),
          node('p', {class:'card-limitation'}, 'Investigation proposed; root cause and business impact remain unvalidated.'),
          node('p', { class: 'card-next' }, snapshot
            ? snapshot.cases[item.id].proposals.at(-1)?.data.name ?? 'Review evidence and record strategic relevance.'
            : item.next),
          open);
      })));
  }

  function roadmap(model) {
    const latest=planning.snapshot().releases.at(-1);
    if(!latest) return node('section',{id:'roadmap'},titled('Strategic roadmap','No roadmap release in this planning session.'),
      paragraph('Human decisions and release are recorded in Interactive Planning.'), button('Begin Interactive Planning',()=>{mode='planning';render('','#mode-planning');},{class:'primary'}));
    const timeline=window.STRATEGIC_PLANNING.timeline(latest.items);
    const unscheduled=latest.items.filter(item=>item.proposal.timing==='Unscheduled');
    return node('section',{id:'roadmap'},titled('Strategic roadmap',(institutional ? 'Read-only view of draft roadmap v' : 'Read-only view of released simulated roadmap v')+latest.revision),
      ...(latest.items.some(item=>!planning.snapshot().available.some(row=>row.id===item.id&&row.revision===item.revision))?[paragraph('Historical release retained. Changed planning inputs require fresh review for a new release.')]:[]),
      ...(timeline.scheduled.length ? [planningTimeline(timeline)] : [paragraph('No scheduled initiatives in this release.')]),
      block('Released · unscheduled',...(unscheduled.length ? unscheduled.map(item=>paragraph(item.proposal.name+' · '+item.proposal.owner)) : [paragraph('No items in this section.')])),
      paragraph('Release decision: '+latest.actor+' · '+latest.rationale));
  }

  function calendar(bands, scheduled, totalDays) {
    const labels = bands.map(entry => {
      const start = month.format(asDate(entry.date));
      const end = entry.end && month.format(asDate(entry.end));
      return node('div', {}, !end || end === start ? start : start + ' – ' + end);
    });
    const axis = node('div', { class: 'months', 'aria-hidden': 'true' }, ...labels);
    axis.style.gridTemplateColumns = bands.map(entry => entry.days + 'fr').join(' ');
    const years = bands.map(entry => asDate(entry.date).getUTCFullYear());
    const year = years[0] === years.at(-1) ? String(years[0]) : years[0] + '–' + years.at(-1);
    const rows = scheduled.map(({ id, title, owner, start, end, offset, days, revision, sequence }) => {
      const label = range([start, end]);
      const bar = node('div', { class: 'timeline-bar' });
      bar.style.setProperty('--offset', `${offset / totalDays * 100}%`);
      bar.style.setProperty('--duration', `${days / totalDays * 100}%`);
      const track = node('div', { class: 'timeline-track', 'aria-hidden': 'true' }, bar);
      track.style.gridTemplateColumns = axis.style.gridTemplateColumns;
      track.prepend(...bands.map(() => node('span', {})));
      return node('div', { class: 'timeline-row', 'data-case': id },
        node('div', { class: 'timeline-title' }, title,
          node('p', { class: 'muted' }, `${label} · ${owner}${revision ? ' · v' + revision + ' · Sequence ' + sequence : ''}`)), track);
    });
    return node('div', { class: 'calendar' },
      node('div', { class: 'timeline-row timeline-header' }, node('h3', {}, 'Scheduled · ' + year), axis),
      ...(rows.length ? rows : [paragraph('No approved windows in the current planning session.')]));
  }

  function planningTimeline(plan) {
    return calendar(plan.bands, plan.scheduled.map(row => ({
      ...row, title: node('strong', {}, row.proposal.name), owner: row.proposal.owner,
      start: row.proposal.start, end: row.proposal.end,
    })), plan.totalDays);
  }

  function quoteCard(comment, role, metadata, id = comment.recordId ?? comment.id) {
    const figure = node('figure', { class: 'quote', 'data-record-id': id });
    if (comment.unavailable) figure.append(paragraph('Source unavailable in this scope.'));
    else figure.append(node('blockquote', {}, comment.text));
    figure.append(node('figcaption', {}, node('strong', {}, role),
      node('details', { class: 'quote-details' }, node('summary', {}, 'Evidence details'),
        node('span', {}, metadata), node('span', { class: 'record-id' }, id))));
    return figure;
  }

  function journeyQuote(source, observation, role) {
    const metadata = [
      source.sourceLabel, observation?.episodeId ?? source.episodeId,
      source.knownAt && `Known ${source.knownAt}`,
      observation?.effectiveCutoff && `Episode cutoff ${observation.effectiveCutoff}`,
      source.diagnosticStatus && `Diagnostic ${source.diagnosticStatus}`,
    ].filter(Boolean).join(' · ');
    return quoteCard(source, role, metadata);
  }

  const observations = (rows, role) => rows.flatMap(row => row.sources.map(source => journeyQuote(source, row, role)));

  function mainFeedback(context, model) {
    const periods = [
      ['Current', model.evidenceReceipt.current, context.currentComments, context.currentDenominatorIds, context.currentPrevalence],
      ['Comparison', model.evidenceReceipt.comparison, context.comparisonComments, context.comparisonDenominatorIds, context.comparisonPrevalence],
    ];
    const max = Math.max(.05, Math.ceil(Math.max(...periods.map(row => row[4])) * 20) / 20);
    return block('Login Failure · analyzed feedback context',
      paragraph('Share of analyzed feedback in each period. The guidance opportunity uses separate linked journey evidence.'),
      node('div', { class: 'period-comparison' }, ...periods.map(([label, , comments, denominatorIds, share]) => {
        const bar = node('span', { class: 'period-bar' });
        bar.style.width = (share / max * 100) + '%';
        return node('div', { class: 'period-measure' }, node('div', {},
          node('strong', {}, label), node('span', {}, `${comments.length} of ${denominatorIds.length} records · ${percent.format(share)}`)),
        node('div', { class: 'period-track', 'aria-hidden': 'true' }, bar));
      }), node('p', { class: 'muted' }, `Shared scale · 0 to ${percent.format(max)} of analyzed feedback`)),
      ...periods.map(([label, period, comments, denominatorIds, share]) => {
        const detail = node('details', { class: 'evidence-disclosure period-comments' },
          node('summary', {}, `${label} · ${comments.length} of ${denominatorIds.length} records · ${percent.format(share)}`),
          node('p', { class: 'muted' }, range(period)));
        detail.addEventListener('toggle', () => {
          if (detail.open && detail.childElementCount === 2) detail.append(...comments.map(row =>
            quoteCard(row, 'Context · Login Failure', `${fullDate.format(asDate(row.date))} · ${row.source} · ${row.touchpoint}`)));
        });
        return detail;
      }));
  }

  function cohortMetrics(metrics) {
    if (!metrics?.length) return [];
    const rows = metrics.map(metric => {
      const num = metric.membership.numerator.memberIds.length;
      const den = metric.membership.denominator?.memberIds.length;
      let value = metric.unavailabilityReason ?? 'Unavailable';
      if (metric.availability === 'available') value = metric.unit === 'share'
        ? `${num} of ${den} (${percent.format(metric.value)})` : String(metric.value);
      return [metric.measure, `${value} · Unit ${metric.populationUnit}`];
    });
    return [block('Descriptive journey metrics', fields(rows),
      paragraph('Counts use the native metric populations. Shares use each metric’s eligible denominator. These metrics describe the cohort separately from opportunity support.'))];
  }

  function evidence(item, model) {
    const analysis=item.analysis;
    function pages(title, rows) {
      const list=node('div',{}), count=node('p',{class:'muted',role:'status'});
      let offset=0;
      const more=button('Load 20 more records', append,{class:'outline'});
      function append() {
        for(const row of rows.slice(offset,offset+20)) {
          const group=node('article',{class:'record-evidence','data-record-id':row.recordId});
          for(const source of row.sources) group.append(quoteCard(source,'Exact supporting passage',
            [source.date,source.sourceLabel,source.touchpoint,source.signalId,'Characters '+source.start+'–'+source.end].filter(Boolean).join(' · ')));
          list.append(group);
        }
        offset=Math.min(rows.length,offset+20);
        count.textContent='Showing '+offset+' of '+rows.length+' distinct feedback records';
        more.hidden=offset>=rows.length;
      }
      const details=node('details',{class:'evidence-disclosure'},node('summary',{},title+' · '+rows.length+' records'),count,list,more);
      more.hidden=true;
      details.addEventListener('toggle',()=>{if(details.open&&!offset) append();});
      return details;
    }
    return [
      block('Observed impact',paragraph(item.impact),paragraph(item.population)),
      block('Exact supporting evidence',pages('Supporting feedback',analysis.observations),pages('Eligible denominator feedback',analysis.denominator)),
      block('Investigation and limitations',paragraph(item.question),paragraph(item.limitations || model.limitations[0]),
        paragraph('No linked episode, outcome, operating cost or root-cause evidence has been established.')) ,
      node('details',{class:'evidence-disclosure'},node('summary',{},'Evidence methodology'),
        fields([['Evidence receipt',model.evidenceReceipt.id],['Opportunity rule',item.rule],['Evidence period',range(model.evidenceReceipt.current)]]),
        paragraph(model.limitations[1]))
    ];
  }

  function openCase(item, model, trigger, initialTab = 'Overview') {
    const analysis = item.analysis;
    const { decision, initiative, measure } = item;
    const interactive = mode === 'planning';
    let dirty = false;
    let destination;
    let switchToPlanning=false;
    const workflow = node('div', { class: 'workflow-host' });
    const message = node('p', { class: 'save-notice', role: 'status', tabindex: '-1', hidden: '' });
    const currentBadge = node('span', { id: 'current-decision' });
    function refreshBadge() {
      currentBadge.replaceChildren(planning.opportunityBadge(item, planning.snapshot()));
    }
    function refreshWorkflow() {
      if (interactive) workflow.replaceChildren(planning.progress(item, planning.snapshot(), navigate));
    }

    function openEditor(container, next) {
      const editor = container.querySelector(`[data-editor="${next.editor}"]`);
      if (!editor) return;
      editor.open = true;
      const form = editor.querySelector('form');
      if (next.choice && form.elements.choice) planning.selectChoice(form, next.choice);
      const target = next.choice ? form.elements.choice : editor.firstElementChild;
      target.focus();
      target.scrollIntoView?.({ block: 'nearest' });
    }

    function navigate(next) {
      if (next.editor === 'context' || next.editor === 'release') {
        destination = next;
        dialog.close();
        return;
      }
      const tab = { assessment: 'Assessment', investigation: 'Assessment', proposal: 'Initiative',
        approval: 'Initiative', measure: 'Measurement', evidence: 'Evidence' }[next.editor];
      select(tab, true);
      if (next.editor !== 'evidence') openEditor(panels.get(tab), next);
    }

    refreshBadge();
    refreshWorkflow();
    function referenceState() {
      const state=planning.snapshot().cases[item.id];
      const proposal=state.proposals.at(-1);
      return {assessment:state.assessments.at(-1),investigation:state.investigations.at(-1),proposal,
        measure:state.measures.filter(row=>row.proposalRevision===proposal?.revision).at(-1),
        decision:state.decisions.find(row=>row.proposalRevision===proposal?.revision)};
    }
    const panelContent = {
      Overview: () => {
        const state=referenceState();
        return [
          block('Observed evidence', paragraph(item.impact), button('View exact evidence',()=>select('Evidence',true),{class:'text-link'})),
          block('Suggested investigation',paragraph(item.next),paragraph(item.question)),
          block('Human authority',paragraph(state.assessment?.rationale || 'Root cause, strategic priorities, initiatives, measures, approval and release require a human decision.')),
          ...(!interactive?[button('Open in Interactive Planning',()=>{switchToPlanning=true;dialog.close();},{class:'primary'})]:[])
        ];
      },
      Evidence:()=>evidence(item,model),
      Assessment:()=> {
        const {assessment,investigation}=referenceState();
        return [
          node('div',{class:'assessment-grid'},block('Observed impact',paragraph(item.impact)),
          block('Human strategic assessment',...(assessment ? [fields([['Strategic relevance',assessment.relevance],['Assessment',assessment.assessment],
            ['Decision rationale',assessment.rationale],['Decision maker',assessment.actor],['Revision','v'+assessment.revision]])] :
            [paragraph('Awaiting human assessment in Interactive Planning.')]))),
          block('Root-cause investigation',...(investigation ? [fields([['Status',investigation.status === 'validated' ? 'Bounded cause validated' : 'Cause open'],
            ['Observed symptoms',investigation.symptoms],['Independent operational source',investigation.operationalSource || 'Unavailable'],
            ['Bounded conclusion',investigation.conclusion || 'Unavailable']])] : [paragraph('No investigation recorded.')]))
        ];
      },
      Initiative:()=> {
        const {proposal,decision}=referenceState();
        return [block('Initiative development',...(proposal ? [fields([['Name',proposal.data.name],['Revision','v'+proposal.revision],
          ['Decision',decision ? decision.action+(institutional ? ' (draft)' : ' (simulated)') : 'Draft; awaiting human approval'],['Objective',proposal.data.objective],
          ['Scope',proposal.data.scope],['Owner',proposal.data.owner],['Resources',proposal.data.resources],['Conditions',proposal.data.conditions],
          ['Timing',proposal.data.timing],['Decision rationale',decision?.rationale || 'Unavailable']])] :
          [paragraph('No initiative draft in this session.')]))];
      },
      Measurement:()=> {
        const {measure,decision}=referenceState();
        return [block('Measurement',...(measure ? [fields([['KPI',measure.data.name],['Definition',measure.data.definition],
          ['Numerator',measure.data.numerator || 'Unavailable'],['Denominator',measure.data.denominator || 'Unavailable'],
          ['Baseline',measure.data.baseline || 'Unavailable'],['Target',measure.data.target || 'Unavailable'],
          ['Target status',measure.data.target ? (decision?.targetApproved ? (institutional ? 'Draft target - review required' : 'Approved (simulated)') : 'Proposed') : 'Unavailable'],
          ['Actual outcome','Unavailable']])] : [paragraph('No human-authored measurement plan in this session.')]))];
      },
    };

    const close = button('Close', () => dialog.close(), { class: 'outline', 'aria-label': 'Close opportunity', autofocus: '' });
    const expand = button('Expand', () => setExpanded(!dialog.classList.contains('is-expanded')), { class: 'outline' });
    function setExpanded(expanded) {
      dialog.classList.toggle('is-expanded', expanded);
      expand.textContent = expanded ? 'Restore size' : 'Expand';
    }
    const handles = interactive ? [
      resizeHandle('top-left', -1, -1, setExpanded), resizeHandle('top-right', 1, -1, setExpanded),
      resizeHandle('bottom-left', -1, 1, setExpanded), resizeHandle('bottom-right', 1, 1, setExpanded),
    ] : [];
    const tablist = node('div', { class: 'tabs', role: 'tablist', 'aria-label': 'Opportunity detail' });
    const tabButtons = new Map();
    const panels = new Map();
    const content = node('div', { class: 'dialog-body' });
    for (const tab of tabs) {
      const key = tab.toLowerCase();
      const tabButton = button(tab, () => select(tab), {
        id: `tab-${key}`, role: 'tab', 'aria-controls': `panel-${key}`, 'aria-selected': 'false', tabindex: '-1',
      });
      const panel = node('div', {
        id: `panel-${key}`, role: 'tabpanel', 'aria-labelledby': tabButton.id, hidden: '', tabindex: '0',
      });
      tabButtons.set(tab, tabButton);
      panels.set(tab, panel);
      tablist.append(tabButton);
      content.append(panel);
    }

    function select(active, focus = false) {
      for (const [tab, tabButton] of tabButtons) {
        const selected = tab === active;
        tabButton.setAttribute('aria-selected', String(selected));
        tabButton.tabIndex = selected ? 0 : -1;
        panels.get(tab).hidden = !selected;
      }
      const panel = panels.get(active);
      if (!panel.firstChild) {
        if (interactive && active !== 'Evidence') {
          panel.append(...planning.panel(active, item, planning.snapshot(), text => {
            dirty = true;
            for (const [tab, tabPanel] of panels) if (tab !== 'Evidence') tabPanel.replaceChildren();
            refreshBadge();
            refreshWorkflow();
            select(active);
            message.textContent = text;
            message.hidden = false;
            message.focus();
          }, () => select('Evidence', true)));
        } else panel.append(...panelContent[active]());
      }
      content.scrollTop = 0;
      if (focus) tabButtons.get(active).focus();
    }

    tablist.addEventListener('keydown', event => {
      const index = tabs.indexOf(event.target.textContent);
      const next = { ArrowLeft: (index + tabs.length - 1) % tabs.length,
        ArrowRight: (index + 1) % tabs.length, Home: 0, End: tabs.length - 1 }[event.key];
      if (index < 0 || typeof next !== 'number') return;
      event.preventDefault();
      select(tabs[next], true);
    });

    const heading = node('div', { class: 'dialog-heading' },
      node('div', {}, node('p', { class: 'case-label' }, item.label),
        node('h2', { id: 'case-title' }, item.title),
        node('div', { class: 'case-meta' }, node('p', { class: 'muted' }, item.family),
          currentBadge)), interactive ? node('div', { class: 'dialog-actions' }, expand, close) : close);
    dialog.classList.toggle('planning-dialog', interactive);
    dialog.replaceChildren(heading, tablist, ...(interactive ? [workflow] : []), message, content, ...handles);
    dialog.addEventListener('close', () => {
      dialog.replaceChildren();
      if(!host.isConnected) return;
      dialog.classList.remove('planning-dialog', 'is-expanded', 'is-resized');
      dialog.style.removeProperty('--dialog-width');
      dialog.style.removeProperty('--dialog-height');
      if(switchToPlanning){mode='planning';render();const next=mount.querySelector('#open-'+item.id);if(next)openCase(item,model,next,'Assessment');}
      else if (destination) {
        if (dirty) render();
        openEditor(mount, destination);
      } else if (dirty) render('', '#' + trigger.id);
      else trigger.focus();
    }, { once: true });
    select(initialTab);
    dialog.showModal();
    close.focus();
  }

  function render(message = '', focus = '') {
    const interactive = mode === 'planning';
    const snapshot = interactive ? planning.snapshot() : null;
    const modeButton = (id, label) => button(label, () => {
      if (mode !== id) {
        mode = id;
        render('', '#mode-' + id);
      }
    }, { id: 'mode-' + id, 'aria-pressed': String(mode === id) });

    const modeBar = node('div', { class: 'mode-bar' },
      node('div', { class: 'mode-selector', role: 'group', 'aria-label': 'Operating mode' },
        modeButton('walkthrough', 'Executive Walkthrough'), modeButton('planning', 'Interactive Planning')),
      node('p', { class: 'muted' }, interactive
        ? (institutional ? 'Human planning drafts · Browser memory only · Session close clears drafts' : 'Simulated inputs · Browser memory only · Refresh clears this session')
        : (institutional ? 'Read-only institutional evidence · Fixed whole-dataset scope' : 'Read-only fabricated evidence · Fixed whole-dataset scope')),
      ...(interactive ? [node('details', { class: 'reset-session' }, node('summary', {}, 'Reset session'),
        paragraph(institutional ? 'Clear all working drafts and decisions from this session?' : 'Clear all simulated inputs, decisions and releases from this interactive session?'),
        node('div', { class: 'form-actions' },
          button('Confirm reset', () => {
            planning.reset();
            render('Interactive planning session cleared.', '#mode-planning');
          }, { class: 'outline' }),
          button('Cancel reset', event => {
            const container = event.currentTarget.closest('details');
            container.open = false;
            container.firstElementChild.focus();
          }, { class: 'text-link' })))] : []));

    mount.replaceChildren(modeBar, ...(message ? [node('p', { class: 'save-notice' }, message)] : []),
      overview(model, snapshot),
      ...(interactive ? [planning.contextSection(snapshot, render)] : []),
      opportunityCards(model, snapshot),
      interactive ? planning.roadmapSection(snapshot, render, model) : roadmap(model),
      node('footer', { class: 'preview-footer' },
        interactive ? (institutional ? 'Interactive planning · Working drafts require institutional approval outside this session' : 'Interactive planning · Fictional decisions in this browser session')
          : (institutional ? 'Read-only preview · Reconciled institutional opportunity evidence' : 'Read-only preview · Reconciled fabricated opportunity evidence')));
    announcement.textContent = message;
    if (focus) shadow.querySelector(focus)?.focus();
  }

  try {
    model = window.STRATEGIC_INTELLIGENCE.build(snapshot,strategic);
    const session = window.STRATEGIC_PLANNING.create(model, { captureActions: institutional });
    planning = window.STRATEGIC_PLANNING_VIEW.create({ node, block, paragraph, fields, button, range, cards,
      timeline: planningTimeline, printReport, institutional, reviewExport }, session, model.evidenceReceipt.id);
    render();
  } catch (error) {
    mount.replaceChildren(node('h1', {}, 'Strategic Intelligence'),
      node('p', { role: 'alert' }, 'Strategic Intelligence could not reconcile the authorized feedback evidence. No planning is available for this result.'));
    console.error(error);
  }
  // Removing the results workspace clears the private planning session and DOM.
  const observer=new root.MutationObserver(()=>{
    if(host.isConnected) return;
    observer.disconnect();
    clearPrint();
    if(dialog.open) dialog.close();
    planning?.reset();
    shadow.replaceChildren();
  });
  observer.observe(owner.documentElement,{childList:true,subtree:true});
  };
})(globalThis);
