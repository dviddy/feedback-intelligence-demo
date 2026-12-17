/* Executive reporting reads exact released planning revisions. */
(() => {
  function reportFor(snapshot, revision) {
    const release = snapshot.releases.find(row => row.revision === revision);
    if (!release) return null;
    return {
      release,
      items: release.items.map((item, index) => {
        const state = snapshot.cases[item.id];
        const measurement = state.measures.find(row => row.revision === item.decision.measureRevision
          && row.proposalRevision === item.revision && row.contextRevision === item.pin.contextRevision);
        const investigation = state.investigations.find(row => row.revision === item.pin.investigationRevision);
        const context = snapshot.contexts.find(row => row.revision === item.pin.contextRevision);
        return {
          ...item, sequence: index + 1, measurement, investigation, context,
          targetStatus: !measurement?.data.target ? 'Unavailable'
            : item.decision.targetApproved ? 'Approved (simulated)' : 'Proposed',
        };
      }),
    };
  }

  function csvCell(value) {
    const text = String(value ?? '');
    // Quoting alone does not prevent a spreadsheet from evaluating a formula.
    const safe = /^[\t\r\n]|^\s*[=+\-@＝＋－＠]/u.test(text) ? "'" + text : text;
    return `"${safe.replaceAll('"', '""')}"`;
  }

  function csv(report) {
    const rows = [[
      'Scenario', 'Roadmap release', 'Release decision maker', 'Sequence', 'Opportunity', 'Initiative',
      'Initiative revision', 'Context revision', 'Timing', 'Start date', 'End date', 'Owner', 'Approval conditions',
      'Initiative approver', 'Measurement revision', 'KPI', 'Baseline (fictional assumption)', 'Target',
      'Target status', 'Target date', 'Actual outcome', 'Evidence revision',
    ]];
    for (const item of report.items) {
      const { proposal, pin, decision, measurement } = item;
      const kpi = measurement?.data;
      rows.push([
        'Synthetic', report.release.revision, report.release.actor, item.sequence, item.id, proposal.name,
        item.revision, pin.contextRevision, proposal.timing, proposal.start, proposal.end, proposal.owner,
        proposal.conditions, decision.actor, measurement?.revision, kpi?.name, kpi?.baseline, kpi?.target,
        item.targetStatus, kpi?.targetDate, 'Unavailable', pin.evidenceRevision,
      ]);
    }
    return '\uFEFF' + rows.map(row => row.map(csvCell).join(',')).join('\r\n') + '\r\n';
  }

  function view({ node, button, range }, snapshot, model) {
    const reportBody = node('div', { class: 'report-body' });
    const feedback = node('p', { class: 'screen-reader', role: 'status' });
    const versions = node('select', { 'aria-label': 'Roadmap release to report' },
      ...snapshot.releases.toReversed().map(release => node('option', { value: release.revision }, `Roadmap v${release.revision}`)));
    const fields = entries => node('dl', { class: 'report-fields' }, ...entries.map(([label, value]) =>
      node('div', {}, node('dt', {}, label), node('dd', {}, value || 'Unavailable'))));
    const current = () => reportFor(snapshot, Number(versions.value));
    const author = decision => `${decision.actor} · ${decision.role}`;
    const rows = (title, entries) => node('section', { class: 'report-detail' }, node('h5', {}, title), fields(entries));

    function initiative(item) {
      const { proposal, pin, measurement, decision, investigation, context } = item;
      const kpi = measurement?.data;
      const schedule = proposal.timing === 'Scheduled' ? range([proposal.start, proposal.end]) : 'Unscheduled';
      return node('article', { class: 'report-initiative' },
        node('p', { class: 'report-label' }, `Sequence ${item.sequence} · Initiative v${item.revision}`),
        node('h4', {}, proposal.name),
        fields([['Accountable owner', proposal.owner], ['Approved timing', schedule], ['Scope type', proposal.kind]]),
        rows('Scope and conditions', [
          ['Objective', proposal.objective], ['Expected outcome', proposal.outcome], ['Scope', proposal.scope],
          ['Approval conditions', proposal.conditions], ['Dependencies', proposal.dependencies], ['Risks', proposal.risks],
        ]),
        rows(measurement ? `Measurement plan v${measurement.revision}` : 'Measurement plan', [
          ['KPI', kpi?.name], ['Definition', kpi?.definition], ['Measurement owner', kpi?.owner],
          ['Eligible population', kpi?.population], ['Collection source', kpi?.source], ['Review cadence', kpi?.cadence],
          ...(kpi?.calculation === 'Ratio' ? [['Numerator', kpi.numerator], ['Denominator', kpi.denominator]] : []),
          ['Collection methodology', kpi?.methodology], ['Decision criteria', kpi?.criteria],
          ['Baseline', kpi?.baseline ? `${kpi.baseline} · Fictional assumption` : 'Unavailable'],
          ...(kpi?.baseline ? [['Baseline provenance', kpi.baselineProvenance]] : []),
          ['Target', kpi?.target ? `${kpi.target} · ${item.targetStatus} · ${kpi.targetDate}` : 'Unavailable'],
          ['Actual outcome', 'Unavailable'],
        ]),
        rows('Approval and evidence', [
          ['Initiative approval', author(decision)], ['Approval rationale', decision.rationale],
          [`Strategic objective · Context v${pin.contextRevision}`, context?.data.objectives],
          ['Evidence revision', pin.evidenceRevision], ['Supporting record IDs', pin.evidence.recordIds.join(', ')],
          ['Investigation', investigation ? `v${investigation.revision} · ${investigation.status === 'validated' ? 'Bounded cause validated' : 'Cause open'}` : 'Unavailable'],
        ]));
    }

    function render() {
      const { release, items } = current();
      reportBody.replaceChildren(
        node('header', { class: 'report-cover' },
          node('p', { class: 'report-label' }, 'Synthetic executive report'),
          node('h3', {}, `Strategic roadmap v${release.revision}`),
          node('p', {}, model.context.institution),
          fields([['Evidence period', range(model.evidenceReceipt.current)],
            ['Released initiatives', String(items.length)], ['Release decision', author(release)], ['Release rationale', release.rationale]])),
        ...items.map(initiative));
      feedback.textContent = '';
    }

    function downloadCsv() {
      const report = current();
      const url = URL.createObjectURL(new Blob([csv(report)], { type: 'text/csv;charset=utf-8' }));
      const link = node('a', { href: url, download: `strategic-roadmap-v${report.release.revision}.csv` });
      document.body.append(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 10000);
      feedback.textContent = `Roadmap v${report.release.revision} CSV prepared.`;
    }

    versions.addEventListener('change', render);
    render();
    return node('details', { class: 'planning-disclosure strategic-report' },
      node('summary', {}, 'Executive report and export'),
      node('div', { class: 'report-tools' }, versions,
        button('Print / save PDF', () => window.print(), { class: 'primary' }),
        button('Download roadmap CSV', downloadCsv, { class: 'outline' }), feedback), reportBody);
  }

  window.STRATEGIC_REPORT = { view };
})();
