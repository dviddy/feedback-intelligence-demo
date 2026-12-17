(() => {
  const mount = document.getElementById('preview');
  const dialog = document.getElementById('opportunity-dialog');
  const dateOptions = { timeZone: 'UTC', month: 'short', day: 'numeric', year: 'numeric' };
  const fullDate = new Intl.DateTimeFormat('en-US', dateOptions);
  const month = new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', month: 'short' });
  const asDate = value => new Date(value);
  const range = ([start, end]) => fullDate.formatRange(asDate(start), asDate(end));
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
  const link = (href, text, className = 'text-link') => node('a', { href, class: className }, text);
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
    const { supportingJourneyCount: episodes, supportingObservationCount: observations } = item.analysis.evidenceStrength;
    return `${countPhrase(observations, 'interaction')} across ${countPhrase(episodes, 'episode')}`;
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
    const labels = ['Identified opportunities', 'Approved leadership actions', 'Scheduled initiatives', 'Deferred proposals'];
    const summary = summaryMetrics(model, snapshot);

    return node('section', { class: 'executive', 'aria-labelledby': 'preview-title' },
      node('div', {},
        node('h1', { id: 'preview-title' }, 'Strategic Intelligence'),
        node('p', { class: 'institution' }, model.context.institution),
        node('p', { class: 'executive-note' }, 'Fictional institution · Simulated leadership decisions')),
      node('dl', { class: 'periods', 'aria-label': 'Reporting periods' },
        field('Current period', range(model.evidenceReceipt.current)),
        field('Comparison period', range(model.evidenceReceipt.comparison))),
      cards(labels.map((label, index) => [label, String(summary[index])]), 'summary-metrics'),
      ...(!snapshot ? [node('details', { class: 'institution-details' },
        node('summary', {}, 'Institution context'),
        fields([['Priorities', model.context.priorities], ['Constraints', model.context.constraints],
          ['Provenance', model.context.provenance]]))] : []));
  }

  function opportunityCards(model, snapshot) {
    return node('section', { id: 'opportunities', 'aria-labelledby': 'opportunities-title' },
      node('div', { class: 'section-heading opportunities-heading' },
        node('h2', { id: 'opportunities-title' }, 'What should leadership consider?'),
        link('#roadmap', snapshot ? 'View strategic roadmap' : 'View approved roadmap')),
      node('div', { class: 'card-grid' }, ...model.cases.map(item => {
        const open = button('Review opportunity', event => openCase(item, model, event.currentTarget),
          { id: `open-${item.id}`, class: 'outline', 'aria-label': `Review opportunity: ${item.label}`, 'aria-haspopup': 'dialog' });
        return node('article', { class: 'opportunity-card', 'data-case': item.id },
          node('div', { class: 'card-top' }, node('p', { class: 'case-label' }, item.label),
            snapshot ? planning.opportunityBadge(item, snapshot) : status(item)),
          node('h3', {}, item.title),
          node('p', { class: 'card-evidence' }, supportSummary(item)),
          node('p', { class: 'card-next' }, snapshot
            ? snapshot.cases[item.id].proposals.at(-1)?.data.name ?? 'Review evidence and record strategic relevance.'
            : item.next),
          open);
      })));
  }

  function roadmap(model) {
    const { plan } = model;
    const jump = (item, label) => button(label, event => openCase(
      model.cases.find(row => row.id === item.id), model, event.currentTarget, 'Initiative'),
    { class: 'text-link', 'aria-haspopup': 'dialog' });
    const scheduled = plan.scheduled.map(row => ({
      ...row, id: row.item.id, title: jump(row.item, row.item.initiative.title), owner: row.item.initiative.owner,
    }));
    const list = (title, items) => node('section', { class: 'plan-list' },
      node('h3', {}, title), ...(items.length ? items.map(item => node('div', { class: 'secondary-plan', 'data-case': item.id },
        jump(item, item.initiative.title),
        node('p', { class: 'muted' }, item.next))) : [paragraph('No items in this section.')]));

    const release = plan.released
      ? `Simulated release by the fictional COO · ${fullDate.format(asDate(model.roadmap.date))}`
      : 'Simulated roadmap release unavailable';
    return node('section', { id: 'roadmap' }, titled('Approved roadmap', release),
      calendar(plan.months, scheduled, plan.totalDays),
      node('div', { class: 'plan-grid' }, list('Approved · unscheduled', plan.unscheduled),
        list('Deferred proposals', plan.deferred)));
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
      ...(rows.length ? rows : [paragraph('No approved windows in the preview calendar.')]));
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
    const analysis = item.analysis;
    const withheld = item.competingExplanation;
    const qualificationRows = [
      ...(analysis?.qualifications ?? []), ...(item.analysisWithheld?.qualifications ?? []),
      ...(withheld?.qualifications ?? []),
    ];
    const qualifications = qualificationRows.flatMap(row => {
      const superseded = row.reason === 'supersededByEligibleEvidence';
      return [
        ...observations([row.observation], superseded ? 'Earlier pending status · excluded from support' : 'Member attribution · withheld'),
        ...observations(row.qualifyingEvidence, superseded ? 'Later eligible callback completion' : 'Counterevidence · same episode'),
      ];
    });
    const receipt = model.evidenceReceipt;
    return [
      block('Exact supporting evidence',
        paragraph(`${range(receipt.current)} · ${supportSummary(item)}`),
        ...(analysis ? observations(analysis.observations, 'Qualifying observation')
          : [paragraph(item.analysisWithheld?.explanation ?? 'No qualifying observations in this evidence view.')])),
      ...(qualifications.length ? [block('Counterevidence and exclusions',
        ...(withheld ? [paragraph(withheld.explanation)] : []), ...qualifications)] : []),
      ...(item.contextEvidence.length ? [block('Related observations',
        ...item.contextEvidence.map(source => journeyQuote(source, source, source.role)))] : []),
      ...(item.feedback ? [mainFeedback(item.feedback, model)] : []),
      ...cohortMetrics(analysis?.descriptiveMetrics),
      block('Limitations', ...(analysis?.limitation ? [paragraph(analysis.limitation)] : []),
        paragraph(model.limitations[0])),
      node('details', { class: 'evidence-disclosure' }, node('summary', {}, 'Methodology'),
        fields([
          ['Evidence receipt', receipt.id],
          ['Linked journey source', `${receipt.journeyNamespace} · fixture ${receipt.journeyVersion}`],
          ['Opportunity rule', `${item.rule} · v${receipt.ruleVersion}`],
          ...(withheld ? [['Withheld rule', withheld.id]] : []),
          ['Projection cutoff', model.journeyCutoff],
          ...(item.feedback ? [['Main feedback fixture revision', receipt.feedbackRevision]] : []),
          ...(analysis?.descriptiveMetrics.length ? [['Native cohort metrics', analysis.descriptiveMetrics.map(metric => metric.metricId).join(', ')]] : []),
        ]),
        paragraph(model.limitations[1])),
    ];
  }

  function openCase(item, model, trigger, initialTab = 'Overview') {
    const analysis = item.analysis;
    const { decision, initiative, measure } = item;
    const interactive = mode === 'planning';
    let dirty = false;
    let destination;
    const workflow = node('div', { class: 'workflow-host' });
    const message = node('p', { class: 'save-notice', role: 'status', tabindex: '-1', hidden: '' });
    const currentBadge = node('span', { id: 'current-decision' });
    function refreshBadge() {
      currentBadge.replaceChildren(interactive ? planning.opportunityBadge(item, planning.snapshot()) : status(item));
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
    const assessment = block('Simulated human assessment',
      paragraph(item.assessment), paragraph(decision.rationale));
    const investigation = () => block(item.investigation, paragraph(item.question));
    const panelContent = {
      Overview: () => [
        block('Observed evidence', paragraph(supportSummary(item)), ...(analysis ? [paragraph(item.impact)] : []),
          button('View exact evidence', () => select('Evidence', true), { class: 'text-link' })),
        block('Simulated leadership decision', status(item), paragraph(decision.rationale),
          paragraph(decisionLine(decision))),
        block('System recommends', paragraph(analysis?.recommendation.proposedImprovement ?? 'Recommendation unavailable in this evidence scope.')),
        investigation(),
      ],
      Evidence: () => evidence(item, model),
      Assessment: () => [
        node('div', { class: 'assessment-grid' },
          block('Observed impact', paragraph(analysis ? item.impact : 'Qualifying evidence unavailable.'),
            paragraph(supportSummary(item))), assessment),
        block('Hypothesis', paragraph(analysis?.potentialContributingFactor.statement ?? 'Hypothesis unavailable in this evidence scope.')),
        investigation(),
        block('Decision authority', paragraph('Institutional priorities, initiative choices and resource commitments require human approval.')),
      ],
      Initiative: () => [
        block(initiative.title,
          cards([
            [decision.disposition === 'deferred' ? 'Review owner' : 'Accountable owner', initiative.owner],
            ['Approval status', decision.status],
            ['Approved timing', decision.window ? range(decision.window)
              : decision.disposition === 'approved-unscheduled' ? 'Unscheduled' : 'Deferred pending review'],
          ]),
          fields([
            ['Revision', initiative.revision], ['Simulated decision', decisionLine(decision)],
            ['Scope', initiative.scope], ['Alternative considered', initiative.alternatives],
            ['Conditions and resources', initiative.constraints], ['Next decision', initiative.gate],
            ['Evidence and context', `${decision.evidenceRevision} · ${decision.contextRevision}`],
          ])),
      ],
      Measurement: () => [
        block(measure.title, paragraph(measure.provenance),
          cards([['Baseline', 'Unavailable', measure.baseline], ['Target', 'Pending', measure.target],
            ['Actual outcome', 'Unavailable', 'Outcome data have yet to be collected.']]),
          fields([
            ['Measurement owner', measure.owner], ['Numerator', measure.numerator], ['Denominator', measure.denominator],
            ['Collection and validation', measure.source], ['Review', measure.review],
          ])),
      ],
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
        node('div', { class: 'case-meta' }, node('p', { class: 'muted' }, `${item.family} · ${item.experience}`),
          currentBadge)), interactive ? node('div', { class: 'dialog-actions' }, expand, close) : close);
    dialog.classList.toggle('planning-dialog', interactive);
    dialog.replaceChildren(heading, tablist, ...(interactive ? [workflow] : []), message, content, ...handles);
    dialog.addEventListener('close', () => {
      dialog.replaceChildren();
      dialog.classList.remove('planning-dialog', 'is-expanded', 'is-resized');
      dialog.style.removeProperty('--dialog-width');
      dialog.style.removeProperty('--dialog-height');
      if (destination) {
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
        ? 'Simulated inputs · Browser memory only · Refresh clears this session'
        : 'Read-only reference · Fixed synthetic evidence periods'),
      ...(interactive ? [node('details', { class: 'reset-session' }, node('summary', {}, 'Reset session'),
        paragraph('Clear all simulated inputs, decisions and releases from this interactive session?'),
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
        interactive ? 'Interactive planning · Fictional decisions in this browser session'
          : 'Read-only preview · Bundled synthetic feedback and authored journey fixtures'));
    announcement.textContent = message;
    if (focus) document.querySelector(focus)?.focus();
  }

  try {
    model = window.STRATEGIC_INTELLIGENCE.build();
    const session = window.STRATEGIC_PLANNING.create(model);
    planning = window.STRATEGIC_PLANNING_VIEW.create({ node, block, paragraph, fields, button, range, cards,
      timeline: planningTimeline }, session, model.evidenceReceipt.id);
    document.title = `Strategic Intelligence | ${model.context.institution}`;
    render();
  } catch (error) {
    mount.replaceChildren(node('h1', {}, 'Strategic Intelligence'),
      node('p', { role: 'alert' }, 'The bundled synthetic preview is unavailable. Check that its source files are present and compatible.'));
    console.error(error);
  }
})();
