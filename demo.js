/* Lightweight presentation only. All feedback and intelligence figures are precomputed synthetic fixtures. */
const fixture = window.FEEDBACK_DEMO_DATA;
const languageConfig = window.FEEDBACK_RECURRING_LANGUAGE;
const presentation = window.FEEDBACK_DEMO_PRESENTATION;
function latestWindow(days = 90) {
  const dates = fixture.records.map(row => row.date).filter(value => {
    try { presentation.validateScope({ current: [value, value], comparison: null }); return true; } catch { return false; }
  }).sort();
  if (!dates.length) return null;
  const end = dates[dates.length - 1];
  return [new Date(Date.parse(`${end}T00:00:00Z`) - (days - 1) * 86400000).toISOString().slice(0, 10), end];
}
function defaultScope() {
  const current = latestWindow();
  return { current, comparison: current ? presentation.previous(current) : null };
}
let scope = defaultScope();
let data = presentation.project(fixture, languageConfig, scope);
let records = data.records;
const journeyFixture = window.FEEDBACK_JOURNEY_PROVENANCE;
const journeyModel = window.FEEDBACK_JOURNEY_MODEL;
const byId = new Map([...fixture.records, ...journeyFixture.records].map(record => [record.id, record]));
const dateLabel = range => range ? `${range[0]} – ${range[1]}` : `${fixture.meta.startDate} – ${fixture.meta.endDate} · All Data`;
const currentContext = () => `${dateLabel(scope.current)} · selected synthetic feedback`;
const comparisonContext = () => `${dateLabel(scope.comparison)} · comparison synthetic feedback`;
const movementGroups = item => [
  { label: 'Current', recordIds: item.currentRecordIds, context: currentContext() },
  { label: 'Comparison', recordIds: item.comparisonRecordIds, context: comparisonContext(), comparison: true }
];
const format = value => new Intl.NumberFormat('en-US').format(value);
const percent = (numerator, denominator, digits = 0) => denominator ? `${(100 * numerator / denominator).toFixed(digits)}%` : '—';
function el(tag, content, className) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (content !== undefined && content !== null) node.textContent = String(content);
  return node;
}
function add(parent, ...children) { parent.append(...children); return parent; }
function feedbackCard(record) {
  const card = el('article', undefined, 'feedback-card');
  add(card, el('h3', record.id), el('p', `${record.date} · Feedback Source: ${record.source} · Experience Touchpoint: ${record.touchpoint}`, 'row-meta'),
    el('p', record.text), el('p', `${record.sentiment} sentiment · ${record.effort} effort · ${record.priority} priority${record.trend ? ` · ${record.trend}` : ''}`, `row-meta feedback-status sentiment-${record.sentiment.toLowerCase()}`));
  return card;
}
let selectedEvidence = [];
let evidenceShown = 0;
let evidenceSource = null;
function showEvidenceBatch() {
  const list = document.getElementById('evidenceList');
  for (const id of selectedEvidence.slice(evidenceShown, evidenceShown + 20)) add(list, feedbackCard(byId.get(id)));
  evidenceShown = Math.min(evidenceShown + 20, selectedEvidence.length);
  document.getElementById('evidenceCount').textContent = `Showing ${evidenceShown} of ${selectedEvidence.length} synthetic comments`;
  document.getElementById('moreEvidence').hidden = evidenceShown >= selectedEvidence.length;
}
function selectEvidenceGroup(group, buttons) {
  const allowed = new Set((group.journey ? journeyModel.project(journeyFixture, scope.current).records : group.comparison ? fixture.records.filter(row => scope.comparison && row.date >= scope.comparison[0] && row.date <= scope.comparison[1]) : records).map(row => row.id));
  selectedEvidence = [...new Set(group.recordIds)].filter(id => allowed.has(id));
  evidenceShown = 0;
  document.getElementById('evidenceList').replaceChildren();
  document.getElementById('evidenceContext').textContent = `${format(selectedEvidence.length)} supporting ${selectedEvidence.length === 1 ? 'record' : 'records'} · ${group.context}`;
  if (!selectedEvidence.length) add(document.getElementById('evidenceList'), el('p', 'No feedback evidence observed in this selected period.', 'panel-intro'));
  showEvidenceBatch();
  if (buttons) for (const [button, item] of buttons) button.setAttribute('aria-pressed', String(item === group));
}
function openEvidence(title, groups, source) {
  evidenceSource = source;
  const panel = document.getElementById('evidencePanel');
  document.getElementById('evidenceHeading').textContent = `Supporting feedback for: ${title}`;
  const choices = document.getElementById('evidenceChoices');
  choices.replaceChildren();
  choices.hidden = groups.length < 2;
  const buttons = [];
  if (groups.length > 1) for (const group of groups) {
    const button = el('button', `${group.label} · ${format(new Set(group.recordIds).size)}`);
    button.type = 'button';
    button.addEventListener('click', () => selectEvidenceGroup(group, buttons));
    buttons.push([button, group]); add(choices, button);
  }
  panel.hidden = false;
  selectEvidenceGroup(groups[0], buttons);
  if (typeof panel.scrollIntoView === 'function') panel.scrollIntoView({ behavior: 'smooth', block: 'start' });
  document.getElementById('closeEvidence').focus();
}
function closeEvidence(restoreFocus = true) {
  document.getElementById('evidencePanel').hidden = true;
  document.getElementById('evidenceList').replaceChildren();
  selectedEvidence = []; evidenceShown = 0;
  if (restoreFocus) (evidenceSource?.isConnected ? evidenceSource :
    document.querySelector('[data-visual][aria-pressed="true"]'))?.focus();
}
function evidenceAction(label, title, groups) {
  const button = el('button', label, 'evidence-action');
  button.type = 'button';
  button.addEventListener('click', () => openEvidence(title, groups, button));
  return button;
}
const oneGroup = (ids, context) => [{ label: 'Supporting feedback', recordIds: ids, context }];
function evidenceList(ids, {summary, renderCard = feedbackCard} = {}) {
  const details = el('details');
  add(details, summary || el('summary', `Supporting evidence · ${ids.length} sample ${ids.length === 1 ? 'record' : 'records'}`));
  details.addEventListener('toggle', () => {
    if (!details.open || details.dataset.loaded) return;
    const list = el('div', undefined, 'evidence');
    for (const id of ids) add(list, renderCard(byId.get(id)));
    add(details, list); details.dataset.loaded = 'true';
  });
  return details;
}
function renderExecutiveKpis(prior) {
  const target = document.getElementById('executiveKpis'); target.replaceChildren();
  const available = Boolean(records.length && prior.length);
  const movements = [];
  for (const [label, field, value, positive] of [
    ['Negative sentiment', 'sentiment', 'Negative', false], ['High effort', 'effort', 'High', false],
    ['High priority', 'priority', 'High', false], ['Positive sentiment', 'sentiment', 'Positive', true]
  ]) {
    const currentRows = records.filter(row => row[field] === value), previousRows = prior.filter(row => row[field] === value);
    const currentShare = records.length ? 100 * currentRows.length / records.length : null;
    const previousShare = prior.length ? 100 * previousRows.length / prior.length : null;
    const delta = available ? currentShare - previousShare : null;
    // Whole-percent values and whole-pp deltas: suppress arrows below display precision.
    const stable = available && (Math.abs(delta) < 0.5 || currentShare.toFixed(0) === previousShare.toFixed(0));
    const favorable = available && !stable && (positive ? delta > 0 : delta < 0);
    const movement = !available ? 'Comparison unavailable' : stable ? 'Stable at displayed precision' : `${delta > 0 ? 'Up' : 'Down'} ${Math.abs(delta).toFixed(0)} pp · ${favorable ? 'Favorable' : 'Unfavorable'}`;
    const card = el('article', undefined, 'executive-kpi'); card.dataset.kpi = label;
    add(card, el('h2', label), el('p', currentShare === null ? '—' : `${currentShare.toFixed(0)}%`, 'executive-value'),
      el('p', movement, `executive-delta ${!available || stable ? 'neutral' : favorable ? 'favorable' : 'unfavorable'}`),
      el('p', available ? `From ${previousShare.toFixed(0)}% · ${previousRows.length} previous comments` : 'Previous share unavailable', 'row-meta'),
      el('p', `${currentRows.length} current comments`, 'row-meta'),
      evidenceAction(`View ${label.toLowerCase()} supporting feedback`, label, [
        {label:'Current period',recordIds:currentRows.map(row => row.id),context:`Current period · ${currentContext()} · ${label}`},
        ...(available ? [{label:'Previous period',recordIds:previousRows.map(row => row.id),context:`Previous period · ${comparisonContext()} · ${label}`,comparison:true}] : [])
      ]));
    target.append(card);
    if (available && !stable) movements.push({label, delta, favorable});
  }
  renderExecutivePerspective(available, movements);
}
function renderExecutivePerspective(available, movements) {
  const narrative = document.getElementById('executiveHeadline');
  const supporting = document.getElementById('executiveSupporting');
  supporting.textContent = '';
  const evidence = document.getElementById('executivePerspectiveEvidence');
  evidence.replaceChildren();
  if (!records.length) {
    narrative.textContent = 'No analyzed feedback in the selected period.';
    supporting.textContent = 'Choose another date range to review feedback.';
    return;
  }
  const sentences = [];
  if (!available) {
    sentences.push('A period comparison is unavailable, so the shares below describe the selected feedback only.');
  } else if (!movements.length) {
    sentences.push('All four feedback shares remained stable at displayed precision.');
  } else {
    movements.sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta));
    const lead = movements.find(row => !row.favorable) || movements[0];
    const direction = row => row.label === 'High effort' && row.delta > 0 ?
      'High effort increased compared with the previous period' : `${row.label} share ${row.delta > 0 ? 'rose' : 'fell'}`;
    sentences.push(`${direction(lead)}.`);

  }
  const trend = data.topTrends[0];
  if (trend) {
    sentences.push(`${trend.name} is the leading Established Trend in the selected feedback.`);
    evidence.append(evidenceAction(`View supporting feedback for ${trend.name}`, trend.name,
      oneGroup(trend.recordIds, currentContext() + ' · Established Trend')));
  } else if (sentences.length < 3) {
    sentences.push('Use the measures below to review supporting feedback.');
  }
  narrative.textContent = sentences[0];
  supporting.textContent = sentences.slice(1).join(' ');
}
function setSummary(prior) {
  renderExecutiveKpis(prior);
  const summary = data.summary;
  const metrics = [
    ['Feedback Analyzed', format(summary.total), 'Synthetic feedback', records.map(r => r.id)],
    ['Negative Share', percent(summary.sentiment.Negative, summary.total), `${format(summary.sentiment.Negative)} records`, records.filter(r => r.sentiment === 'Negative').map(r => r.id)],
    ['High Effort', format(summary.effort.High), `${percent(summary.effort.High, summary.total)} of selected feedback`, records.filter(r => r.effort === 'High').map(r => r.id)],
    ['High Priority', format(summary.priority.High), `${percent(summary.priority.High, summary.total)} of selected feedback`, records.filter(r => r.priority === 'High').map(r => r.id)],
    ['Established Trends', summary.established, 'Observed identities', data.establishedPresence.flatMap(r => r.recordIds)],
    ['Emerging Experiences', summary.emerging, 'Provisional identities', data.emerging.flatMap(r => r.recordIds)],
    ['Needs More Evidence', 'Not available', 'Withheld signals absent from fixture', null],
    ['Digital → Assisted', percent(summary.migrated, summary.eligibleDigital, 1), `${summary.migrated} of ${summary.eligibleDigital} eligible records`,
      null, [
        { label: 'Eligible', recordIds: data.migration.origins.flatMap(r => r.eligibleRecordIds), context: currentContext() + ' · eligible digital friction' },
        { label: 'Assisted contact', recordIds: data.migration.destinations.flatMap(r => r.recordIds), context: currentContext() + ' · validated assisted contact' }
      ]]
  ];
  for (const [label, value, context, ids, groups] of metrics) {
    const card = el('div', undefined, 'metric'); card.dataset.metric = label;
    add(card, el('div', label, 'metric-label'), el('div', value, 'metric-value'), el('div', context, 'metric-context'));
    if (ids || groups) add(card, evidenceAction(groups ? 'View eligible and assisted evidence' : `View ${format(ids.length)} comments`,
      label, groups || oneGroup(ids, currentContext())));
    add(document.getElementById('summaryMetrics'), card);
  }
  renderBreakdowns(document.getElementById('distribution'));
  renderPositiveSignals();
}
// All shares display existing counts; unrounded fractions determine visual widths.
function renderBreakdowns(target, chartControls = false) {
  const total = data.summary.total;
  add(target, el('p', `Each bar represents all ${format(total)} selected-period analyzed feedback records. Percentages are rounded to one decimal; totals may differ slightly. Select a label to inspect its evidence.`, 'chart-note'));
  const list = el('div', undefined, 'feedback-breakdowns');
  for (const [field, title, labels] of [['sentiment','Sentiment',['Positive','Neutral','Negative']], ['effort','Effort',['Low','Medium','High']], ['priority','Priority',['Low','Medium','High']]]) {
    const group = el('section', undefined, 'feedback-breakdown'); group.dataset.dimension = field;
    add(group, el(chartControls ? 'h3' : 'h4', title));
    if (chartControls) {
      const category = field === 'sentiment' ? 'Negative' : 'High';
      const label = field === 'sentiment' ? 'negative sentiment' : field === 'effort' ? 'high effort' : 'high priority';
      const headline = el('p', undefined, 'dimension-headline');
      add(headline, el('strong', percent(data.summary[field][category], total, 1)), el('span', label));
      add(group, headline);
    }
    const track = el('div', undefined, 'stacked-track'); track.setAttribute('role', 'img');
    track.setAttribute('aria-label', `${title}: ` + labels.map(label => `${label}, ${data.summary[field][label]} records, ${percent(data.summary[field][label], total, 1)} of selected-period analyzed feedback`).join('; '));
    const choices = el('div', undefined, 'breakdown-choices');
    for (const [i,label] of labels.entries()) {
      const count = data.summary[field][label];
      const tone = field === 'sentiment' ? ['positive','neutral','negative'][i] : field === 'priority' ? ['neutral','warning','negative'][i] : ['positive','warning','negative'][i];
      const segment = el('span', undefined, `share-segment tone-${tone}`); segment.dataset.category = label; segment.setAttribute('aria-hidden', 'true');
      segment.style.width = `${total ? count / total * 100 : 0}%`; add(track, segment);
      const button = el('button', undefined, `breakdown-choice${chartControls ? ' chart-row' : ''}`); button.type = 'button';
      button.dataset.category = label; button.dataset.count = count;
      button.setAttribute('aria-label', field === 'sentiment' ? `View ${count} ${label} comments` : `View ${count} ${label} ${field} comments`);
      button.setAttribute('aria-description', `${percent(count, total, 1)} of selected-period analyzed feedback`);
      const name = el('span', undefined, 'breakdown-name'); add(name, el('i', undefined, `share-key tone-${tone}`), el('span', label));
      name.firstChild.setAttribute('aria-hidden', 'true');
      add(button, name, el('span', `${format(count)} · ${percent(count, total, 1)}`, 'breakdown-value'));
      button.addEventListener('click', () => openEvidence(`${label} ${field}`, oneGroup(records.filter(r => r[field] === label).map(r => r.id), currentContext() + ` · ${field} classification`), button));
      add(choices, button);
    }
    add(group, track, choices); add(list, group);
  }
  add(target, list);
  if (!total) add(target, el('p', 'No selected-period feedback; shares are unavailable.', 'empty-state'));
}
function renderPositiveSignals() {
  const target = document.getElementById('positiveSignals'); target.replaceChildren();
  const heading = el('h3', 'Positive Experience Signals'); heading.id = 'positiveSignalsHeading';
  add(target, heading);
  if (!data.summary.total) { add(target, el('p', 'No selected-period feedback; positive signals are unavailable.', 'row-meta')); return; }
  const list = el('div', undefined, 'positive-signal-list');
  for (const [label,field,value] of [['Positive Sentiment','sentiment','Positive'],['Low Effort','effort','Low']]) {
    const count = data.summary[field][value]; if (!count) continue;
    const item = el('div', undefined, 'positive-signal'); item.dataset.signal = field;
    add(item, el('h4', label), el('strong', `${format(count)} records · ${percent(count, data.summary.total, 1)}`), el('span', 'of selected-period feedback', 'row-meta'),
      evidenceAction('View supporting feedback', label, oneGroup(records.filter(r => r[field] === value).map(r => r.id), currentContext() + ` · ${label}`)));
    add(list, item);
  }
  if (!list.children.length) add(list, el('p', 'No Positive sentiment or Low effort records observed in this period.', 'row-meta'));
  add(target, list);
}
function movementHighlights() {
  if (!data.comparisonAvailable) return [];
  return ['Increasing','Decreasing'].map(label => data.movement.filter(row => row.label === label && Number.isFinite(row.percentageChange))
    .sort((a,b) => Math.abs(b.percentageChange) - Math.abs(a.percentageChange) || b.currentCount - a.currentCount || a.name.localeCompare(b.name))[0]).filter(Boolean);
}
function renderMovementSignals() {
  const target = document.getElementById('movementSignals'); target.replaceChildren();
  const highlights = movementHighlights();
  document.getElementById('movementMethodology').hidden = !highlights.length;
  if (!data.comparisonAvailable) {
    add(target, el('p', 'Select two nonoverlapping periods with feedback to evaluate movement.', 'row-meta')); return;
  }
  if (!highlights.length) add(target, el('p', 'No increasing or decreasing trends in this comparison. Explore the descriptive states below.', 'row-meta'));
  for (const row of highlights) {
    const item = el('div', undefined, `movement-signal ${row.label.toLowerCase()}`); item.dataset.experience = row.name; item.dataset.state = row.label;
    const increasing = row.label === 'Increasing';
    const action = evidenceAction('Compare supporting evidence', row.name, movementGroups(row));
    action.setAttribute('aria-label', `Compare supporting evidence for ${row.name}`);
    add(item, el('h3', increasing ? 'Strongest increase' : 'Strongest decrease', 'signal-label'),
      el('strong', row.name),
      el('p', `${increasing ? '+' : ''}${row.percentageChange.toFixed(1)}%`, 'signal-change'),
      el('p', `${format(row.currentCount)} current · ${format(row.comparisonCount)} prior`, 'signal-counts'),
      action);
    add(target, item);
  }
}

function installToggles() {
  for (const button of document.querySelectorAll('.module-toggle')) button.addEventListener('click', () => {
    const panel = document.getElementById(button.getAttribute('aria-controls'));
    const expanded = button.getAttribute('aria-expanded') === 'true';
    button.setAttribute('aria-expanded', String(!expanded));
    panel.hidden = expanded;
    button.textContent = expanded ? button.dataset.closed : button.dataset.open;
  });
  for (const button of document.querySelectorAll('.module-toggle')) {
    button.dataset.closed = button.textContent;
    button.dataset.open = button.textContent.replace(/^Explore/, 'Hide').replace(/^View/, 'Hide');
  }
}
function renderSummaryExperiences() {
  const target = document.getElementById('summaryExperiences'); target.replaceChildren();
  for (const [label, rows] of [['Leading Established Trends', data.topTrends], ['Emerging Experiences', data.emerging.filter(row => row.count >= 2).sort((a,b) => b.count-a.count || a.name.localeCompare(b.name))]]) {
    const section = el('section', undefined, 'summary-experience-group');
    section.dataset.kind = label === 'Leading Established Trends' ? 'established' : 'emerging';
    const heading = el('h2', label); heading.id = `summary-${section.dataset.kind}-heading`;
    section.setAttribute('aria-labelledby', heading.id);
    add(section, heading, el('p', section.dataset.kind === 'established' ?
      'Known patterns with selected-period evidence' : 'Provisional experiences with selected-period evidence', 'summary-group-description'));
    for (const row of rows.slice(0, 3)) {
      const item = el('div', undefined, 'summary-experience');
      const name = el('div', undefined, 'summary-experience-heading');
      const count = el('span', format(row.count), 'summary-count');
      count.setAttribute('aria-label', `${row.count} supporting records`);
      add(name, el('strong', row.name), count);
      const action = evidenceAction('View supporting feedback', row.name, oneGroup(row.recordIds, currentContext() + ' · ' + label));
      action.setAttribute('aria-label', `View ${row.count} supporting records for ${row.name}`);
      add(item, name, action);
      add(section, item);
    }
    if (!rows.length) add(section, el('p', 'No recurring experiences in this selected period.', 'row-meta'));
    add(target, section);
  }
}
function investigationPreviewRecord(record) {
  const card = el('article', undefined, 'established-record');
  const date = el('time', record.date);
  date.dateTime = record.date;
  const metadata = add(el('header'), el('h4', record.id), date);
  const attributes = el('ul', undefined, 'established-record-attributes');
  for (const [dimension, value] of [
    ['sentiment', record.sentiment], ['effort', record.effort], ['priority', record.priority]
  ]) {
    const attribute = el('li', `${value} ${dimension}`);
    attribute.dataset.dimension = dimension;
    attribute.dataset.value = value;
    add(attributes, attribute);
  }
  add(card, metadata,
    el('p', `Feedback Source: ${record.source} · Experience Touchpoint: ${record.touchpoint}`, 'row-meta'),
    el('p', record.text, 'established-record-text'), attributes);
  if (record.trend) add(card, el('p', `Pain point: ${record.trend}`, 'row-meta'));
  return card;
}
function investigationRow(trend, identity, supportingCount, context, {leading, priority} = {}) {
  const row = el('li', undefined, 'data-row established-experience');
  if (leading) row.classList.add('established-leading');
  const count = add(el('p', undefined, 'established-count'), el('strong', format(supportingCount)), ' Supporting records');
  const measures = add(el('div', undefined, 'established-measures'), count);
  if (priority !== undefined) add(measures, el('p', `${format(priority)} high priority`, 'established-priority'));
  const previewCount = trend.evidenceIds.length;
  let preview = el('p', 'Supporting-record preview unavailable.', 'row-meta');
  if (previewCount) {
    const summary = add(el('summary'),
      el('span', `Preview ${format(previewCount)} supporting ${previewCount === 1 ? 'record' : 'records'}`, 'established-preview-open'),
      el('span', 'Hide supporting record preview', 'established-preview-close'));
    preview = evidenceList(trend.evidenceIds, {summary, renderCard: investigationPreviewRecord});
    preview.className = 'established-preview';
  }
  const viewAll = evidenceAction(`View all ${format(supportingCount)} supporting comments`, trend.name,
    oneGroup(trend.recordIds, context));
  viewAll.setAttribute('aria-label', `${viewAll.textContent} for ${trend.name}`);
  return add(row, add(el('div', undefined, 'established-row-heading'), identity, measures), preview, viewAll);
}
function makeTrendRow(trend, leading = false) {
  const identity = add(el('div'), el('h3', trend.name),
    el('p', trend.domain || 'Outside controlled taxonomy', 'established-domain'));
  return investigationRow(trend, identity, trend.count, currentContext() + ' · Established Trend',
    {leading, priority: trend.highPriorityCount});
}
function setTrends() {
  const sorted = data.topTrends;
  document.getElementById('establishedIdentityCount').textContent = format(data.establishedPresence.length);
  document.getElementById('establishedRecurringCount').textContent = format(sorted.length);
  const panel = document.getElementById('trendsPanel');
  const heading = el('h2', 'Established Trends');
  heading.id = 'trendsInvestigationHeading';
  add(panel, add(el('header', undefined, 'established-investigation-header'), heading,
    el('p', 'Governed, stable experience identities with recurring feedback evidence.'),
    el('p', 'Rankings require two selected-period comments; identity presence includes single observations.', 'panel-intro')));
  const list = el('ol', undefined, 'data-list');
  for (const [index, trend] of sorted.slice(0, 3).entries()) add(list, makeTrendRow(trend, index === 0));
  add(panel, list);
  if (!sorted.length) add(panel, el('p', 'No Established Trends have recurring evidence in this period.', 'empty-state'));
  const more = el('div'); more.hidden = true;
  const moreList = el('ol', undefined, 'data-list');
  moreList.start = 4;
  for (const trend of sorted.slice(3)) add(moreList, makeTrendRow(trend));
  add(more, moreList);
  const button = el('button', 'View all recurring experiences', 'small-action');
  button.type = 'button'; button.setAttribute('aria-expanded', 'false');
  more.id = 'allTrends'; button.setAttribute('aria-controls', more.id);
  button.addEventListener('click', () => { more.hidden = !more.hidden; button.setAttribute('aria-expanded', String(!more.hidden));
    button.textContent = more.hidden ? 'View all recurring experiences' : 'Show top 3 only'; });
  add(panel, button, more);
}
function movementRow(item) {
  const row = el('li', undefined, 'data-row movement-row');
  row.dataset.movement = item.label;
  const identity = add(el('div'), el('h3', item.name), el('span', item.label, 'movement-classification'));
  const change = el('div', undefined, 'movement-record-change');
  if (item.percentageChange === null) {
    add(change, el('p', 'Percentage change unavailable without comparison observations', 'row-meta'));
  } else {
    const value = `${item.percentageChange > 0 ? '+' : ''}${item.percentageChange.toFixed(1)}%`;
    add(change, el('strong', value), el('span', 'Record-count change'));
  }
  const measures = el('dl', undefined, 'movement-period-measures');
  for (const [label, count, prevalence] of [
    ['Current period', item.currentCount, item.currentPrevalence],
    ['Comparison period', item.comparisonCount, item.comparisonPrevalence]
  ]) {
    const measure = add(el('div'), el('dt', label), el('dd', `${format(count)} ${count === 1 ? 'record' : 'records'}`, 'movement-period-count'),
      el('dd', `${(prevalence * 100).toFixed(1)}% of analyzed feedback`, 'movement-period-share'));
    add(measures, measure);
  }
  const action = evidenceAction('Compare period evidence', item.name, movementGroups(item));
  action.setAttribute('aria-label', `Compare period evidence for ${item.name}`);
  add(row, add(el('div', undefined, 'movement-row-title'), identity, change), measures, action);
  return row;
}
function setMovement() {
  const counts = data.movement.reduce((map, item) => { map[item.label] = (map[item.label] || 0) + 1; return map; }, {});
  const note = scope.comparison ? 'No comparison available for these periods' : 'Choose dates and enable comparison to see movement';
  const summary = document.getElementById('movementSummary');
  summary.replaceChildren();
  if (data.comparisonAvailable) {
    const list = el('ul', undefined, 'intelligence-movement-counts');
    for (const [label, classification] of [
      ['Increasing', 'Increasing'], ['Stable', 'Stable'], ['Decreasing', 'Decreasing'],
      ['New', 'New in selected comparison window'], ['No longer observed', 'No longer observed in selected current period']
    ]) {
      const indicator = el('li');
      indicator.dataset.state = classification;
      add(list, add(indicator, el('strong', format(counts[classification] || 0)), ' ', el('span', label)));
    }
    add(summary, list);
  } else {
    add(summary, el('p', 'Comparison unavailable', 'intelligence-note'));
  }
  renderMovementSignals();
  document.getElementById('movementPeriod').hidden = !scope.comparison;
  document.getElementById('movementPeriod').textContent = scope.comparison ? `Current: ${dateLabel(scope.current)} · Comparison: ${dateLabel(scope.comparison)}` : 'Comparison is off';
  const panel = document.getElementById('movementPanel');
  const heading = el('h2', 'Trend Movement');
  heading.id = 'movementInvestigationHeading';
  const comparisonTotal = scope.comparison ?
    `Comparison period: ${format(data.periodTotals.comparison)} analyzed records` : 'Comparison is off';
  add(panel, add(el('header', undefined, 'movement-investigation-header'), heading,
    el('p', 'Investigate how individual experience patterns have changed between selected periods.'),
    add(el('div', undefined, 'movement-investigation-totals'),
      el('span', `Current period: ${format(data.periodTotals.current)} analyzed records`), el('span', comparisonTotal)),
    el('p', 'Percentage changes are relative to comparison-period record counts. Feedback shares use each period’s analyzed feedback total. Decreasing counts or zero observations do not establish experience improvement or resolution.', 'panel-intro')));
  if (!data.comparisonAvailable) add(panel, el('p', note + '. Select two nonoverlapping periods with feedback.', 'empty-state'));
  const list = el('ol', undefined, 'data-list');
  for (const item of data.movement) add(list, movementRow(item));
  add(panel, list, el('p', 'Movement is descriptive: increasing, decreasing, stable, new or no longer observed. Stable means a count difference of one or less, or a change of 10% or less. It does not imply statistical significance. Emerging identities are not compared.', 'chart-note'));
}
function setEmerging() {
  const panel = document.getElementById('emergingPanel');
  document.getElementById('emergingExperienceCount').textContent = format(data.emerging.length);
  const heading = el('h2', 'Emerging Experiences');
  heading.id = 'emergingInvestigationHeading';
  add(panel, add(el('header', undefined, 'established-investigation-header'), heading,
    el('p', 'Provisional experience signals that reveal gaps in existing analytical coverage.'),
    el('p', 'Provisional recurring experiences from the static fixture. A single selected-period observation indicates presence only, not fresh confirmation. Nothing is promoted automatically.', 'panel-intro')));
  const list = el('ul', undefined, 'data-list');
  if (!data.emerging.length) add(panel, el('p', 'No Emerging Experiences are observed in this period. Feedback remains available in Detailed Feedback.', 'empty-state'));
  for (const [index, candidate] of data.emerging.entries()) {
    const gap = el('span', candidate.gap, 'emerging-gap');
    gap.dataset.gap = candidate.gap;
    // The fixture authors Specificity Gap coverage as “domain / established experience”.
    const [coverageDomain, associated] = candidate.gap === 'Specificity Gap' ?
      candidate.coverage.split(' / ', 2) : [candidate.coverage];
    const identity = add(el('div'), gap, el('h3', candidate.name),
      el('p', candidate.domain || coverageDomain, 'established-domain'));
    if (associated) add(identity, el('p', `Associated established experience: ${associated}`, 'emerging-association'));
    if (candidate.count < 2) add(identity, el('p', 'Presence only in this period', 'row-meta'));
    add(list, investigationRow(candidate, identity, candidate.supportingRecordCount,
      currentContext() + ' · provisional experience', {leading: index === 0}));
  }
  add(panel, list);
}
function setNeedsEvidence() {
  const panel = document.getElementById('needsPanel');
  const heading = el('h2', 'Needs More Evidence');
  heading.id = 'needsInvestigationHeading';
  add(panel, add(el('header'), heading,
    el('p', 'Preserves signals that need stronger support before confirmed trend reporting.')),
    add(el('section'), el('h3', 'Analytical purpose'),
      el('p', 'This category retains signals for analyst review. They are not discarded feedback or confirmed trends.')),
    add(el('section', undefined, 'needs-demo-availability'), el('h3', 'Data availability in this demo'),
      el('p', 'This synthetic fixture contains no withheld-signal assignments. Counts and supporting evidence are unavailable.'),
      el('p', 'General feedback without a grouped experience has not been reclassified into this category.')));
}
function setMigration() {
  const migration = data.migration;
  const rate = document.getElementById('intelligenceMigrationRate');
  rate.hidden = !migration.eligible;
  rate.textContent = percent(migration.migrated, migration.eligible, 1);
  const indicator = document.getElementById('intelligenceMigrationIndicator');
  indicator.hidden = !migration.eligible;
  indicator.max = migration.eligible || 1;
  indicator.value = migration.migrated;
  document.getElementById('intelligenceMigrationCount').textContent = migration.eligible ?
    `${format(migration.migrated)} of ${format(migration.eligible)} eligible digital-friction records include validated assisted contact.` :
    'Rate unavailable without eligible digital-friction feedback.';
  const panel = document.getElementById('migrationPanel');
  const heading = el('h2', 'Digital → Assisted Investigation');
  heading.id = 'migrationInvestigationHeading';
  add(panel, add(el('header', undefined, 'migration-investigation-header'), heading,
    el('p', 'Investigate where digital friction is observed and where validated assisted contact occurs.')));
  add(panel, add(el('dl', undefined, 'migration-investigation-totals'),
    migrationMeasure('Eligible digital-friction records', migration.eligible),
    migrationMeasure('Records with validated assisted contact', migration.migrated, 'migration-validated')));
  add(panel, el('p', 'Eligible digital friction and validated assisted-service contact are recorded in the same synthetic comment. Records with validated assisted contact are a subset of eligible digital-friction records. Digital origins include Mobile App, Online Banking, Public Website and ATM. Card / Point of Sale is excluded. This is not a causal or population-wide migration measure.', 'panel-intro'));
  if (!migration.eligible) add(panel, el('p', 'No eligible digital-friction evidence in this period; a rate is unavailable.', 'empty-state'));
  else if (!migration.migrated) add(panel, el('p', 'No validated assisted contact observed among selected eligible records.', 'empty-state'));

  const origins = el('ul', undefined, 'data-list');
  for (const row of migration.origins) {
    const action = evidenceAction(`View ${format(row.eligible)} eligible records`, `${row.name} digital origin`, [
      { label: 'Eligible', recordIds: row.eligibleRecordIds, context: currentContext() + ' · eligible digital friction' },
      { label: 'Migrated', recordIds: row.migratedRecordIds, context: currentContext() + ' · validated assisted contact' }
    ]);
    action.setAttribute('aria-label', `${action.textContent} for ${row.name}`);
    add(origins, add(el('li', undefined, 'data-row migration-investigation-row'), el('h4', row.name),
      add(el('dl', undefined, 'migration-origin-measures'), migrationMeasure('Eligible records', row.eligible),
        migrationMeasure('Migrated records', row.migrated, 'migration-validated')), action));
  }
  add(panel, add(el('section', undefined, 'migration-investigation-origins'),
    el('h3', 'Digital-friction origins'), el('p', 'Investigate eligible and migrated feedback by originating touchpoint.', 'panel-intro'), origins));

  const destinations = el('ul', undefined, 'data-list');
  for (const row of migration.destinations) {
    const action = evidenceAction(`View ${format(row.migrated)} migrated comments`, `${row.name} assisted destination`,
      oneGroup(row.recordIds, currentContext() + ' · validated assisted contact'));
    action.setAttribute('aria-label', `${action.textContent} for ${row.name}`);
    add(destinations, add(el('li', undefined, 'data-row migration-investigation-row'), el('h4', row.name),
      add(el('dl'), migrationMeasure('Migrated records', row.migrated, 'migration-validated')), action));
  }
  add(panel, add(el('section', undefined, 'migration-investigation-destinations'),
    el('h3', 'Assisted destinations'), el('p', 'Where feedback records document validated assisted contact.', 'panel-intro'), destinations));

  const associated = add(el('section', undefined, 'migration-investigation-experiences'),
    el('h3', 'Experiences associated with assisted contact'),
    el('p', 'Up to three recorded experience identities with the most records containing validated assisted contact.', 'panel-intro'));
  if (migration.drivers.length) {
    const list = el('ul', undefined, 'data-list');
    for (const item of migration.drivers) {
      add(list, add(el('li', undefined, 'data-row migration-investigation-row'), el('h4', item.name),
        add(el('dl'), migrationMeasure('Records', item.migrated))));
    }
    add(associated, list);
  } else add(associated, el('p', 'No associated experience identities in the selected feedback.', 'row-meta'));
  add(panel, associated);
}
function migrationMeasure(label, value, className) {
  return add(el('div', undefined, className), el('dt', label), el('dd', format(value)));
}

function showJourney(journey, target) {
  target.replaceChildren();
  add(target, el('h4', journey.name), el('p', `${journey.supportingRecordCount} selected-period synthetic records. These are evidenced friction themes within a journey, not a reconstructed individual sequence. No owner or outcome is inferred.`, 'panel-intro'));
  const list = el('ol', undefined, 'data-list');
  for (const stage of journey.stages) {
    const row = el('li', undefined, 'data-row');
    add(row, el('h4', stage.label), el('p', `${stage.recordIds.length} records · ${stage.negative} negative · ${stage.highEffort} high effort · ${stage.highPriority} high priority`, 'row-meta'));
    if (!stage.evidenceIds.length) add(row, el('p', 'No feedback evidence observed', 'row-meta'));
    else {
      const first = byId.get(stage.evidenceIds[0]);
      add(row, el('p', `Current-state observation · ${first.text}`, 'row-meta'),
        el('p', `Evidence source · ${first.source} · ${first.touchpoint} · ${first.date} · ${first.id}`, 'row-meta'),
        evidenceList(stage.evidenceIds), evidenceAction(`View ${stage.recordIds.length} comments`,
          `${journey.name} / ${stage.label}`, oneGroup(stage.recordIds, currentContext() + ' · current-state journey evidence')));
    }
    add(list, row);
  }
  add(target, list);
}
function showJourneyMap(journey, target) {
  target.replaceChildren();
  add(target, el('h4', `${journey.name} — Current-State Journey Friction Map`),
    el('p', `${journey.supportingRecordCount} supporting synthetic records · ${dateLabel(scope.current)}`, 'row-meta'),
    el('p', 'An evidence view across current-state friction themes, not a reconstructed individual sequence. Lifecycle stages, member actions and emotions are not included in this demo.', 'panel-intro'));
  const scroll = el('div', undefined, 'journey-map-scroll');
  scroll.tabIndex = 0; scroll.setAttribute('role', 'region'); scroll.setAttribute('aria-label', `${journey.name} journey matrix; scroll horizontally to review columns`);
  const table = el('table', undefined, 'journey-map-matrix');
  add(table, el('caption', 'Current-state experience · Supporting detail and evidence on demand'));
  const head = el('thead'); const headings = el('tr');
  const corner = el('th', 'Journey evidence'); corner.scope = 'col'; add(headings, corner);
  for (const stage of journey.stages) {
    const cell = el('th'); cell.scope = 'col'; cell.className = 'journey-map-stage';
    add(cell, el('h4', stage.label), el('span', `${stage.recordIds.length} supporting records`, 'row-meta')); add(headings, cell);
  }
  add(head, headings); add(table, head);
  const body = el('tbody');
  const row = (label, render) => {
    const tr = el('tr'); const heading = el('th', label); heading.scope = 'row'; add(tr, heading);
    for (const stage of journey.stages) { const cell = el('td'); render(stage, cell); add(tr, cell); }
    add(body, tr);
  };
  row('Pain Point', (stage, cell) => add(cell, el('p', stage.label)));
  row('Touchpoint / Channel', (stage, cell) => {
    const touchpoints = [...new Set(stage.recordIds.map(id => byId.get(id).touchpoint))];
    add(cell, el('p', touchpoints.length ? touchpoints.join(' · ') : 'Not represented in this period'));
  });
  row('Member Effort', (stage, cell) => add(cell, el('span', `High · ${stage.highEffort} records`, 'journey-level effort-high'),
    el('p', 'Existing high-effort evidence count', 'row-meta')));
  row('Priority', (stage, cell) => add(cell, el('span', `High · ${stage.highPriority} records`, 'journey-level priority-high'),
    el('p', 'Existing high-priority evidence count', 'row-meta')));
  row('Current-State Insight', (stage, cell) => add(cell, el('p', `${stage.negative} negative feedback records among ${stage.recordIds.length} supporting observations.`, 'journey-observation')));
  row('Supporting Evidence', (stage, cell) => {
    if (!stage.evidenceIds.length) { add(cell, el('p', 'No feedback evidence observed in this period.', 'row-meta')); return; }
    const details = el('details'); add(details, el('summary', 'Inspect synthetic evidence'));
    add(details, evidenceList(stage.evidenceIds), evidenceAction(`View ${stage.recordIds.length} comments`,
      `${journey.name} / ${stage.label}`, oneGroup(stage.recordIds, currentContext() + ' · current-state journey evidence')));
    add(cell, details);
  });
  add(table, body); add(scroll, table); add(target, scroll);
}
function renderMemberJourney(journey, target) {
  add(target, el('p', `${dateLabel(scope.current)} · Predominant sentiment: ${journey.predominantSentiment} · Touchpoints: ${journey.touchpoints.join(' · ')}. Journey evidence is separate from the analysis totals.`, 'member-journey-context'));
  const scroll = el('div', undefined, 'journey-map-scroll'); scroll.tabIndex = 0; scroll.setAttribute('role', 'region');
  scroll.setAttribute('aria-label', `${journey.painPoint} ordered journey; scroll horizontally to review stages`);
  const table = el('table', undefined, 'journey-map-matrix lifecycle-matrix');
  const head = el('thead'); const headings = el('tr'); const first = el('th', 'Member journey'); first.scope = 'col'; add(headings, first);
  for (const stage of journey.stages) {
    const cell = el('th'); cell.scope = 'col'; cell.dataset.stage = stage.stageId;
    cell.className = 'member-stage';
    if (stage.sentiment.Negative > stage.sentiment.Neutral && stage.sentiment.Negative > stage.sentiment.Positive) cell.classList.add('stage-negative');
    else if (stage.sentiment.Positive > stage.sentiment.Neutral && stage.sentiment.Positive > stage.sentiment.Negative) cell.classList.add('stage-positive');
    add(cell, el('span', `Stage ${stage.sequence}${stage.sequence < journey.stages.length ? ' →' : ''}`, 'row-meta'), el('h4', stage.stageLabel)); add(headings, cell);
  }
  add(head, headings); add(table, el('caption', 'Ordered member interactions · Synthetic journey evidence'), head);
  const body = el('tbody');
  const row = (label, render) => {
    const tr = el('tr'); const heading = el('th', label); heading.scope = 'row'; add(tr, heading);
    for (const stage of journey.stages) { const cell = el('td'); render(stage, cell); add(tr, cell); } add(body, tr);
  };
  row('Member Action', (stage, cell) => add(cell, el('p', stage.memberAction)));
  row('Touchpoint / Channel', (stage, cell) => add(cell, el('p', stage.touchpoints.join(' · '))));
  const distribution = (field, labels, cell, stage) => {
    for (const label of labels) if (stage[field][label]) add(cell, el('span', `${label} · ${stage[field][label]}`, `journey-level ${field}-${label.toLowerCase()}`));
  };
  row('Member Sentiment', (stage, cell) => distribution('sentiment', ['Positive', 'Neutral', 'Negative'], cell, stage));
  row('Member Effort', (stage, cell) => distribution('effort', ['Low', 'Medium', 'High'], cell, stage));
  row('Priority', (stage, cell) => distribution('priority', ['Low', 'Medium', 'High'], cell, stage));
  row('Supporting Evidence', (stage, cell) => {
    const details = el('details'); add(details, el('summary', `Insight & evidence · ${stage.recordIds.length} comments`),
      el('p', stage.currentStateObservation, 'journey-observation'),
      evidenceAction(`View ${stage.recordIds.length} journey comments`, `${journey.painPoint} / ${stage.stageLabel}`, [{
        label: 'Synthetic journey evidence', journey: true, recordIds: stage.recordIds,
        context: `${currentContext()} · authored synthetic journey evidence, separate from analysis totals`
      }])); add(cell, details);
  });
  add(table, body); add(scroll, table); add(target, scroll);
}
function setJourneySelection(panel, frictionTarget, frictionChoices) {
  // Rank recurring experiences before checking lifecycle eligibility; never silently substitute.
  const candidates = [...data.established, ...data.emerging.filter(row => row.count >= 2)]
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
  const pickerCandidates = [...data.establishedPresence, ...data.emerging]
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
  const preview = window.DemoJourneyPreview;
  const provenance = preview ? null : journeyModel.project(journeyFixture, scope.current);
  const appliedRange = scope.current;
  let previewScope;
  let previewFailed = false;
  const limitedEvidence = preview ? el('div') : null;
  function preparePreview() {
    try { previewScope = preview.prepare(appliedRange); }
    catch { previewFailed = true; }
  }
  if (preview?.isReady()) preparePreview();
  const eligibilityFor = experience => {
    if (preview) return previewScope?.eligibility(experience.id) ?? {
      supported: false, reason: previewFailed ? 'Journey evidence could not load.' : 'Loading journey evidence…',
    };
    return provenance.byExperience.get(experience.name);
  };
  const isSupported = experience => eligibilityFor(experience)?.supported;
  function previewAvailability(experience, eligibility) {
    const coverage = previewScope?.coverage(experience.id);
    const reason = el('p', eligibility.reason, 'row-meta');
    if (!coverage) return reason;
    const details = el('details', undefined, 'journey-eligibility-detail');
    return add(el('div'), reason, add(details, el('summary', 'See available evidence'), coverage));
  }
  let mode = '3'; let selected = new Set(); let search = '';
  const section = el('section', undefined, preview ? 'journey-selection journey-v2-selection' : 'journey-selection'); section.setAttribute('aria-label', 'Pain-point journey selection');
  add(section, el('h3', preview ? 'Create Member Journey Maps' : 'Create Journey Maps From'));
  if (!preview) add(section, el('p', 'Choose your focus. Only experiences with supported interaction evidence can generate a journey map.', 'panel-intro'));
  const controls = el('div', undefined, 'journey-modes'); controls.setAttribute('role', 'group'); controls.setAttribute('aria-label', 'Journey selection mode');
  const content = el('div'); content.id = 'painPointSelection';
  const modeButtons = [];
  const status = el('p', undefined, 'row-meta'); status.setAttribute('role', 'status');
  const generate = el('button', 'Generate Journey Maps →', 'pain-point-generate'); generate.type = 'button'; generate.disabled = true;
  generate.setAttribute('aria-describedby', 'journeyEligibilityNote');
  const note = el('p', 'Supported experiences use separate synthetic journey evidence. Analysis rankings and totals are unchanged. Unavailable experiences remain visible and are not replaced.', 'panel-intro'); note.id = 'journeyEligibilityNote';
  const count = el('p', undefined, 'row-meta'); count.id = 'journeySelectionCount';
  if (preview) count.setAttribute('aria-live', 'polite');
  const output = el('section', undefined, 'generated-member-journeys'); output.id = 'painPointJourneyOutput'; output.hidden = true; output.setAttribute('aria-label', 'Generated Journey Maps');
  generate.setAttribute('aria-controls', output.id); generate.setAttribute('aria-expanded', 'false');
  const selection = () => mode === 'custom' ? pickerCandidates.filter(row => selected.has(row.id)) : candidates.slice(0, Number(mode));
  const reset = () => {
    output.replaceChildren(); output.hidden = true; generate.setAttribute('aria-expanded', 'false');
    frictionTarget.replaceChildren();
    for (const choice of frictionChoices.children) choice.setAttribute('aria-pressed', 'false');
    closeEvidence(false);
  };
  const update = () => {
    const amount = mode === 'custom' ? selected.size : Math.min(Number(mode), candidates.length);
    count.textContent = mode === 'custom' ? `Selected: ${amount} of 5` : `${amount} highest-ranked pain points · selected-period evidence`;
    const supportedCount = selection().filter(isSupported).length;
    if (preview) count.textContent = mode === 'custom'
      ? `${supportedCount} selected · Choose up to 5 available experiences`
      : `${supportedCount} of ${amount} ranked experiences available to map`;
    generate.textContent = `Generate ${supportedCount} ${preview ? 'Member ' : ''}Journey Map${supportedCount === 1 ? '' : 's'}${preview ? '' : ' →'}`;
    generate.disabled = !supportedCount;
    if (limitedEvidence) limitedEvidence.replaceChildren(...(previewScope?.limitedEvidence(pickerCandidates.map(row => row.id)) ?? []));
    note.textContent = preview
      ? (previewFailed ? 'Journey evidence could not load.' : previewScope
        ? (supportedCount ? 'Generated journeys are included in the Executive Report.'
          : mode === 'custom' ? 'Select an available experience to generate a map.' : 'No ranked experiences can be mapped in this period.')
        : 'Loading journey evidence…')
      : `${supportedCount} selected experiences have supported journeys. Journey evidence is separate from analysis totals; unavailable experiences are not replaced.`;
  };
  const card = (experience, custom = false, rank = null) => {
    const qualification = eligibilityFor(experience);
    const available = qualification?.supported;
    const availabilityLabel = available ? (preview ? 'Available to map' : 'Journey Supported')
      : (preview ? 'Unavailable' : 'Insufficient Journey Evidence');
    if (!custom) {
      const row = el('tr', undefined, 'pain-point-candidate'); row.dataset.experience = experience.name;
      const rankCell = el('td', rank, 'pain-point-rank');
      const name = el('th'); name.scope = 'row'; add(name, el('strong', experience.name));
      const amount = el('td', undefined, 'pain-point-records');
      const evidence = evidenceAction(`View ${experience.count} supporting comments`, experience.name,
        oneGroup(experience.recordIds, currentContext() + ' · selected pain-point evidence'));
      evidence.setAttribute('aria-label', evidence.textContent); evidence.textContent = 'View comments';
      add(amount, el('strong', format(experience.count)), evidence);
      const status = el('td'); add(status, el('span', experience.kind === 'Established' ? 'Established Trend' : 'Emerging Experience', 'pain-point-status'));
      const domain = el('td', experience.domain || 'Outside controlled taxonomy');
      const eligibility = el('td'); add(eligibility,
        el('span', availabilityLabel, available ? 'journey-supported' : 'journey-unavailable'));
      if (available) add(eligibility, el('span', preview
        ? `${qualification.counts.episodeCount} linked journeys · ${qualification.counts.interactionCount} recorded interactions`
        : `${qualification.count} synthetic journey records · 5 stages`, 'row-meta'));
      else if (preview) add(eligibility, previewAvailability(experience, qualification));
      else add(eligibility, add(el('details', undefined, 'journey-eligibility-detail'), el('summary', 'Why unavailable?'), el('p', 'Not enough interaction evidence to construct a reliable journey.', 'row-meta')));
      if (preview) return add(row, rankCell, name, amount, eligibility);
      add(name, el('span', `High effort: ${experience.recordIds.filter(id => byId.get(id).effort === 'High').length} · High priority: ${experience.highPriorityCount}`, 'row-meta'));
      return add(row, rankCell, name, amount, status, domain, eligibility);
    }
    const article = el('article', undefined, 'pain-point-candidate'); article.dataset.experience = experience.name;
    const title = custom ? el('label', undefined, 'pain-point-label') : el('h4', `${rank}. ${experience.name}`);
    if (custom) {
      const checkbox = el('input'); checkbox.type = 'checkbox'; checkbox.value = experience.id;
      checkbox.checked = selected.has(experience.id);
      if (preview && !available) checkbox.dataset.unavailable = 'true';
      checkbox.disabled = checkbox.dataset.unavailable === 'true' || (selected.size >= 5 && !checkbox.checked);
      checkbox.setAttribute('aria-label', `Select ${experience.name}`);
      checkbox.addEventListener('change', () => {
        if (checkbox.checked && selected.size >= 5) { checkbox.checked = false; status.textContent = 'Select up to five pain points.'; return; }
        checkbox.checked ? selected.add(experience.id) : selected.delete(experience.id);
        status.textContent = selected.size === 5 ? 'Five selected. Deselect an experience to choose another.' : '';
        reset(); update();
        for (const input of content.querySelectorAll('input[type=checkbox]')) {
          input.disabled = input.dataset.unavailable === 'true' || (selected.size >= 5 && !input.checked);
        }
      });
      add(title, checkbox, el('strong', experience.name));
    }
    add(article, title, el('p', preview ? `${experience.count} supporting feedback records`
      : `${experience.kind === 'Established' ? 'Established Trend' : 'Emerging Experience'} · ${experience.count} supporting records · ${experience.domain || 'Outside controlled taxonomy'}`, 'row-meta'));
    if (!preview) add(article, el('p', `High effort: ${experience.recordIds.filter(id => byId.get(id).effort === 'High').length} records · High priority: ${experience.highPriorityCount} records`, 'row-meta'));
    add(article, el('p', availabilityLabel, available ? 'journey-supported' : 'journey-unavailable'),
      preview && !available ? previewAvailability(experience, qualification) : el('p', available
        ? (preview ? `${qualification.counts.episodeCount} linked journeys · ${qualification.counts.interactionCount} recorded interactions`
          : `${qualification.count} synthetic journey records across five ordered stages`)
        : 'Not enough interaction evidence to construct a reliable journey.', 'row-meta'),
      evidenceAction(`View ${experience.count} supporting comments`, experience.name,
        oneGroup(experience.recordIds, currentContext() + ' · selected pain-point evidence')));
    return article;
  };
  const renderList = () => {
    const list = content.querySelector('.pain-point-list'); list.replaceChildren();
    if (mode !== 'custom') {
      const scroll = el('div', undefined, 'pain-point-table-scroll'); scroll.tabIndex = 0; scroll.setAttribute('role', 'region'); scroll.setAttribute('aria-label', 'Ranked pain points; scroll horizontally to review columns');
      const table = el('table', undefined, 'pain-point-table'); add(table, el('caption', 'Ranked selected-period pain points'));
      const head = el('thead'); const headings = el('tr');
      const columns = preview ? ['Rank', 'Experience', 'Supporting Feedback', 'Map Availability']
        : ['Rank', 'Pain Point', 'Supporting Records', 'Status', 'Domain', 'Journey Map / Availability'];
      for (const label of columns) { const cell = el('th', label); cell.scope = 'col'; add(headings, cell); }
      const body = el('tbody');
      for (const [i, experience] of candidates.slice(0, Number(mode)).entries()) add(body, card(experience, false, i + 1));
      add(head, headings); add(table, head, body); add(scroll, table); add(list, scroll);
      if (!candidates.length) add(list, el('p', 'No recurring experiences are represented in this period.', 'empty-state'));
    } else {
      const matches = pickerCandidates.filter(row => `${row.name} ${row.domain || ''}`.toLowerCase().includes(search.toLowerCase()));
      for (const kind of ['Established', 'Emerging']) {
        const group = el('section'); group.setAttribute('aria-label', `${kind} experiences`);
        add(group, el('h4', kind === 'Established' ? 'Established Trends' : 'Emerging Experiences'));
        const rows = matches.filter(row => row.kind === kind);
        for (const experience of rows) add(group, card(experience, true));
        if (!rows.length) add(group, el('p', 'No matching experiences.', 'row-meta'));
        add(list, group);
      }
    }
  };
  const render = () => {
    content.replaceChildren();
    if (mode === 'custom') {
      const label = el('label', 'Filter experiences', 'experience-filter'); const input = el('input'); input.type = 'search'; input.value = search;
      input.setAttribute('aria-label', 'Filter experiences');
      input.addEventListener('input', () => { search = input.value; renderList(); }); add(label, input); add(content, label);
    }
    content.dataset.mode = mode;
    const list = el('div', undefined, 'pain-point-list');
    if (mode === 'custom') { list.tabIndex = 0; list.setAttribute('role', 'region'); list.setAttribute('aria-label', 'Experience choices; scroll to review all established and emerging experiences'); }
    add(content, list); renderList(); update();
  };
  for (const [value, label] of [['3', 'Top 3 Pain Points'], ['5', 'Top 5 Pain Points'], ['custom', 'Select Your Own']]) {
    const button = el('button', preview && value !== 'custom' ? `Top ${value}` : label); button.type = 'button'; button.setAttribute('aria-controls', content.id);
    button.setAttribute('aria-pressed', String(value === mode));
    button.addEventListener('click', () => {
      mode = value; selected = new Set(); search = ''; status.textContent = ''; reset();
      for (const item of modeButtons) item.button.setAttribute('aria-pressed', String(item.value === mode)); render();
    });
    modeButtons.push({ value, button }); add(controls, button);
  }
  generate.addEventListener('click', () => {
    output.replaceChildren(); const chosen = selection();
    if (preview) {
      const qualified = chosen.filter(isSupported);
      previewScope.render(qualified.map(row => row.id), output, dateLabel(appliedRange));
      output.hidden = false; generate.setAttribute('aria-expanded', 'true'); generate.disabled = true;
      generate.textContent = `${qualified.length} Member Journey Map${qualified.length === 1 ? '' : 's'} Generated`;
      status.textContent = `Generated ${qualified.length} member journey map${qualified.length === 1 ? '' : 's'}.`;
      return;
    }
    const supported = chosen.map(row => provenance.byExperience.get(row.name)).filter(row => row?.supported);
    const total = new Set(supported.flatMap(row => row.recordIds)).size;
    add(output, el('h3', 'Generated Journey Maps'), el('h4', `${supported.length} journey${supported.length === 1 ? '' : 's'} generated`),
      el('p', `${total} supporting synthetic journey records · ${supported.filter(row => row.status === 'Established').length} Established · ${supported.filter(row => row.status === 'Emerging').length} Emerging`, 'row-meta'));
    for (const [i, journey] of supported.entries()) {
      const details = el('details', undefined, 'member-journey'); details.dataset.painPoint = journey.painPoint; details.open = i === 0;
      const heading = el('summary'); heading.setAttribute('aria-label', `${journey.painPoint} — Current-State Member Journey`);
      add(heading, el('h4', journey.painPoint), el('span', journey.status === 'Established' ? 'Established Trend' : 'Emerging Experience', 'member-journey-status'),
        el('span', `${journey.count} synthetic journey records · ${journey.stages.length} stages · ${journey.touchpoints.length} touchpoint${journey.touchpoints.length === 1 ? '' : 's'}`, 'member-journey-measures'),
        el('span', `High effort ${journey.highEffort} (${percent(journey.highEffort, journey.count)}) · High priority ${journey.highPriority} (${percent(journey.highPriority, journey.count)})`, 'member-journey-measures'));
      add(details, heading);
      renderMemberJourney(journey, details); add(output, details);
    }
    for (const experience of chosen.filter(row => !provenance.byExperience.get(row.name)?.supported)) add(output, el('p', `${experience.name}: Journey unavailable — insufficient interaction sequence evidence.`, 'journey-unavailable'));
    output.hidden = false; generate.setAttribute('aria-expanded', 'true'); generate.disabled = true;
    generate.textContent = supported.length === 1 ? 'Journey Map Generated' : 'Journey Maps Generated';
    status.textContent = `${supported.length} independent journey maps generated.`;
  });
  const action = el('div', undefined, 'journey-generation-action'); add(action, generate, note);
  add(section, controls, count, content);
  if (limitedEvidence) add(section, limitedEvidence);
  add(section, action, status, output); add(panel, section); render();
  if (preview && !preview.isReady()) {
    preview.load().then(() => {
      if (section.isConnected) { preparePreview(); renderList(); update(); }
    }, () => {
      if (section.isConnected) { previewFailed = true; renderList(); update(); }
    });
  }
}
function setJourneys() {
  const strip = document.getElementById('journeyKpis'); strip.replaceChildren();
  for (const [label, value] of [['Feedback Records', data.summary.total], ['Established Trends', data.summary.established], ['Emerging Experiences', data.summary.emerging], ['High Effort Records', data.summary.effort.High]]) {
    add(strip, add(el('div'), el('span', label, 'journey-kpi-label'), el('strong', format(value), 'journey-kpi-value')));
  }
  document.getElementById('journeySummary').textContent = `${data.journeys.length} experiences ready for current-state journey review`;
  const panel = document.getElementById('journeyPanel');
  if (!data.journeys.length) add(panel, el('p', 'No journey evidence is available in this period.', 'empty-state'));
  const choices = el('div', undefined, 'journey-list');
  const target = el('div', undefined, 'journey-display'); target.id = 'journeyDisplay';
  for (const journey of data.journeys) {
    const button = el('button', undefined, 'journey-choice'); button.type = 'button';
    button.setAttribute('aria-pressed', 'false'); button.setAttribute('aria-controls', target.id);
    add(button, el('strong', journey.name), el('span', `${journey.supportingRecordCount} supporting records · View current-state evidence`));
    button.addEventListener('click', () => {
      for (const choice of choices.children) choice.setAttribute('aria-pressed', String(choice === button));
      closeEvidence(false);
      showJourney(journey, target);
      const action = el('button', 'Generate Friction Map →', 'journey-generate'); action.type = 'button';
      action.setAttribute('aria-controls', 'generatedJourneyMap'); action.setAttribute('aria-expanded', 'false');
      const status = el('p', undefined, 'row-meta'); status.setAttribute('role', 'status');
      const output = el('section', undefined, 'generated-journey-map'); output.id = 'generatedJourneyMap'; output.hidden = true;
      output.setAttribute('aria-label', `${journey.name} current-state journey friction map`);
      action.addEventListener('click', () => {
        showJourneyMap(journey, output); output.hidden = false;
        action.textContent = 'Friction Map Generated'; action.setAttribute('aria-expanded', 'true'); action.disabled = true;
        status.textContent = `${journey.name} current-state journey friction map is ready.`;
      });
      add(target, action, status, output);
    });
    add(choices, button);
  }
  setJourneySelection(panel, target, choices);
  const legacy = el('details', undefined, 'journey-friction-library');
  const preview = window.DemoJourneyPreview;
  add(legacy, el('summary', preview ? 'Explore Experience Friction Maps' : 'Explore existing current-state friction maps'));
  if (preview) add(legacy, el('p', 'Friction maps summarize feedback patterns across experience stages.', 'row-meta'));
  add(legacy, choices, target); add(panel, legacy);
}
const feedbackForm = document.getElementById('feedbackFilters');
const feedbackSearch = document.getElementById('feedbackSearch');
const feedbackSort = document.getElementById('feedbackSort');
const feedbackFilters = [...feedbackForm.querySelectorAll('[data-feedback-field]')];
const feedbackList = document.getElementById('feedbackList');
const previousFeedback = document.getElementById('previousFeedback');
const nextFeedback = document.getElementById('nextFeedback');
const feedbackPageSize = 25;
const feedbackPriority = new Map([['High', 3], ['Medium', 2], ['Low', 1]]);
const sentimentTones = new Map([['Positive', 'green'], ['Negative', 'rose']]);
const severityTones = new Map([['Low', 'green'], ['Medium', 'amber'], ['High', 'rose']]);
let feedbackPage = 0;

function feedbackValue(record, field) {
  const value = record[field];
  return value == null || value === '' ? (field === 'trend' ? 'Ungrouped feedback' : 'Not recorded') : String(value);
}
function syncFeedbackFilters() {
  for (const select of feedbackFilters) {
    const field = select.dataset.feedbackField;
    const selected = select.value;
    const values = [...new Set(records.map(record => feedbackValue(record, field)))].sort((a, b) => a.localeCompare(b));
    select.replaceChildren(new Option('All', ''), ...values.map(value => new Option(value, value)));
    select.value = values.includes(selected) ? selected : '';
  }
}
function detailedFeedbackCard(record) {
  const card = el('article', undefined, 'feedback-card detailed-feedback-card');
  card.dataset.recordId = record.id;
  const heading = el('header', undefined, 'feedback-record-heading');
  const date = record.date ? el('time', record.date) : el('span', 'Date not recorded');
  if (record.date) date.dateTime = record.date;
  add(heading, el('h3', feedbackValue(record, 'trend')), date);
  const classifications = el('ul', undefined, 'feedback-classifications');
  for (const [field, label] of [['sentiment', 'Sentiment'], ['effort', 'Effort'], ['priority', 'Priority']]) {
    const value = feedbackValue(record, field);
    const item = el('li', `${label}: ${value}`);
    const tones = field === 'sentiment' ? sentimentTones : severityTones;
    item.dataset.tone = tones.get(value) || 'slate';
    add(classifications, item);
  }
  const metadata = el('div', undefined, 'feedback-record-meta');
  for (const [field, label] of [['touchpoint', 'Touchpoint'], ['source', 'Feedback source'], ['id', 'Record ID']])
    add(metadata, el('span', `${label}: ${feedbackValue(record, field)}`));
  return add(card, heading, el('p', record.text, 'feedback-comment'), classifications, metadata);
}
function showFeedback() {
  const terms = feedbackSearch.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const filters = feedbackFilters.filter(select => select.value);
  const searchFields = ['text', 'id', 'trend', 'touchpoint', 'source'];
  const matches = records.filter(record => {
    if (!filters.every(select => feedbackValue(record, select.dataset.feedbackField) === select.value)) return false;
    const searchable = searchFields.map(field => feedbackValue(record, field).toLowerCase());
    return terms.every(term => searchable.some(value => value.includes(term)));
  });
  const sort = feedbackSort.value;
  matches.sort((a, b) => {
    const priority = sort === 'priority' ? (feedbackPriority.get(b.priority) || 0) - (feedbackPriority.get(a.priority) || 0) : 0;
    const date = String(a.date || '').localeCompare(String(b.date || ''));
    return priority || (sort === 'oldest' ? date : -date) || a.id.localeCompare(b.id);
  });

  const start = feedbackPage * feedbackPageSize;
  const pages = Math.ceil(matches.length / feedbackPageSize);
  feedbackList.replaceChildren(...matches.slice(start, start + feedbackPageSize).map(detailedFeedbackCard));
  if (!matches.length) add(feedbackList, el('p', records.length ? 'No feedback matches your search or filters.' :
    'No feedback is available in the selected period.', 'empty-state'));
  document.getElementById('feedbackCount').textContent = `${format(matches.length)} matching ${matches.length === 1 ? 'record' : 'records'} · ${format(records.length)} total in the selected period`;
  document.getElementById('feedbackPagination').hidden = pages < 2;
  document.getElementById('feedbackPage').textContent = `Page ${feedbackPage + 1} of ${pages}`;
  previousFeedback.disabled = feedbackPage === 0;
  nextFeedback.disabled = feedbackPage + 1 >= pages;
}
function resetFeedbackPage() {
  feedbackPage = 0;
  showFeedback();
}
function clearFeedbackFilters() {
  feedbackSearch.value = '';
  for (const select of feedbackFilters) select.value = '';
}
function chartRow(label, value, max, onSelect, options = {}) {
  const button = el('button', undefined, 'chart-row');
  button.type = 'button';
  button.setAttribute('aria-label', options.accessibleLabel || `View ${format(value)} comments for ${label}`);
  const header = el('span', undefined, 'chart-label');
  add(header, el('span', label), el('span', options.valueText || format(value)));
  if (options.subline) button.setAttribute('aria-description', [options.valueText, options.subline].filter(Boolean).join(' · '));
  const track = el('span', undefined, 'chart-track'); track.setAttribute('aria-hidden', 'true');
  const fill = el('span', undefined, `chart-fill ${options.color || ''}`);
  fill.style.width = `${max ? 100 * value / max : 0}%`;
  add(track, fill); add(button, header, track);
  if (options.subline) add(button, el('span', options.subline, 'chart-subline'));
  button.addEventListener('click', () => onSelect(button));
  return button;
}
function pairedRow(item, max) {
  const button = el('button', undefined, 'chart-row movement-chart-row');
  button.type = 'button';
  button.dataset.state = item.label;
  button.setAttribute('aria-label', `Compare period evidence for ${item.name}; current ${item.currentCount}, comparison ${item.comparisonCount}`);
  const header = el('span', undefined, 'chart-label');
  add(header, el('span', item.name), el('span', item.label)); add(button, header);
  const totals = el('span', undefined, 'movement-period-values');
  for (const [label, count, total] of [['Current', item.currentCount, data.periodTotals.current], ['Prior', item.comparisonCount, data.periodTotals.comparison]]) {
    const value = el('span');
    add(value, el('span', label), el('strong', `${format(count)} · ${percent(count, total, 1)}`));
    add(totals, value);
  }
  add(button, totals);
  const bars = el('span', undefined, 'paired-bars'); bars.setAttribute('aria-hidden', 'true');
  for (const [kind, count, label] of [['current', item.currentCount, 'Current'], ['comparison', item.comparisonCount, 'Prior']]) {
    const line = el('span', undefined, kind);
    const track = el('span', undefined, 'chart-track'); const fill = el('span', undefined, 'chart-fill');
    fill.style.width = `${max ? 100 * count / max : 0}%`;
    add(track, fill); add(line, el('span', label), track, el('span', format(count))); add(bars, line);
  }
  const shares = `Current: ${percent(item.currentCount, data.periodTotals.current, 1)} of current-period analyzed feedback · Prior: ${percent(item.comparisonCount, data.periodTotals.comparison, 1)} of comparison-period analyzed feedback.`;
  button.setAttribute('aria-description', shares);
  add(button, bars, el('span', shares, 'chart-subline'),
    el('span', 'Compare supporting feedback', 'movement-evidence'));
  button.addEventListener('click', () => openEvidence(item.name, movementGroups(item), button));
  return button;
}
function renderSentiment(canvas) {
  renderBreakdowns(canvas, true);
}

function concentrationGroups() {
  return [
    ['Established Trends', data.established],
    ['Emerging Experiences', data.emerging.filter(row => row.count >= 2).sort((a, b) => b.count - a.count || a.name.localeCompare(b.name))]
  ];
}
function renderDomains(canvas) {
  add(canvas, el('p', `100% of each track represents all ${format(data.summary.total)} selected-period analyzed feedback records. Experience shares are not a partition of all feedback.`, 'chart-note concentration-denominator'));
  for (const [title, rows] of concentrationGroups()) {
    const section = el('section', undefined, 'concentration-group');
    section.dataset.kind = title === 'Established Trends' ? 'established' : 'emerging';
    add(section, el('h3', title), el('p', title === 'Established Trends' ?
      'Known patterns with current-period evidence' : 'Provisional experiences with current-period evidence', 'concentration-descriptor'));
    if (!rows.length) add(section, el('p', `No ${title} meet the recurring threshold in this period.`, 'empty-state'));
    const make = row => {
      const button = chartRow(row.name, row.count, data.summary.total,
        source => openEvidence(row.name, oneGroup(row.recordIds, currentContext() + ' · ' + title), source),
        { valueText: `${format(row.count)} records · ${percent(row.count, records.length, 1)}`, subline: 'of selected-period analyzed feedback', accessibleLabel: `View ${row.count} comments for ${row.name} · ${title}` });
      const metrics = button.querySelector('.chart-label > span:last-child');
      metrics.replaceChildren(el('span', `${format(row.count)} records`, 'concentration-count'),
        ' · ', el('strong', percent(row.count, records.length, 1), 'concentration-share'));
      button.classList.toggle('concentration-leader', row === rows[0]);
      add(button, el('span', 'View supporting feedback', 'concentration-evidence'));
      return button;
    };
    const list = el('div', undefined, 'chart-list');
    for (const row of rows.slice(0, 6)) add(list, make(row));
    add(section, list);
    if (rows.length > 6) {
      const more = el('button', `View all ${rows.length} ${title.toLowerCase()}`, 'chart-more'); more.type = 'button';
      const remaining = el('div', undefined, 'chart-list'); remaining.id = title === 'Established Trends' ? 'remainingDomains' : 'remainingEmergingDomains'; remaining.hidden = true;
      more.setAttribute('aria-expanded', 'false'); more.setAttribute('aria-controls', remaining.id);
      more.addEventListener('click', () => {
        remaining.hidden = !remaining.hidden;
        more.setAttribute('aria-expanded', String(!remaining.hidden));
        if (!remaining.hidden && !remaining.dataset.loaded) {
          for (const row of rows.slice(6)) add(remaining, make(row)); remaining.dataset.loaded = 'true';
        }
      });
      add(section, more, remaining);
    }
    add(canvas, section);
  }
  add(canvas, el('p', 'Needs More Evidence stays outside ranked experience charts. General ungrouped feedback remains in Detailed Feedback.', 'chart-note'));
}
function renderMovementVisual(canvas) {
  if (!data.comparisonAvailable) return;
  const max = Math.max(...data.movement.flatMap(item => [item.currentCount, item.comparisonCount]), 1);
  const list = el('div', undefined, 'chart-list');
  for (const row of data.movement.slice(0, 5)) add(list, pairedRow(row, max));
  add(canvas, el('h3', 'Established experience comparisons'), list);
  const remainder = el('div', undefined, 'chart-list'); remainder.id = 'remainingMovement'; remainder.hidden = true;
  const more = el('button', `View all ${data.movement.length} established comparisons`, 'chart-more');
  more.type = 'button'; more.setAttribute('aria-expanded', 'false'); more.setAttribute('aria-controls', remainder.id);
  more.addEventListener('click', () => { remainder.hidden = !remainder.hidden;
    more.setAttribute('aria-expanded', String(!remainder.hidden));
    if (!remainder.hidden && !remainder.dataset.loaded) { for (const row of data.movement.slice(5)) add(remainder, pairedRow(row, max)); remainder.dataset.loaded = 'true'; }
  });
  add(canvas, more, remainder, el('p', `Current: ${dateLabel(scope.current)} · Comparison: ${dateLabel(scope.comparison)}. Bars compare record counts; each share uses its own period’s analyzed-feedback total.`, 'chart-note'),
    el('p', 'Possible movement states: increasing · decreasing · stable · new · no longer observed. Zero observations do not imply resolution. A decrease in feedback count does not establish resolution or experience improvement.', 'chart-note'));
}
function renderMigrationVisual(canvas) {
  const migration = data.migration;
  if (!migration.eligible || !migration.migrated) add(canvas, el('p', !migration.eligible ? 'No eligible digital-friction evidence; rate unavailable.' : 'No validated assisted contact in this period.', 'empty-state'));
  const headline = el('div', undefined, 'migration-headline');
  const rate = el('p', undefined, 'migration-rate');
  if (migration.eligible) add(rate, el('strong', percent(migration.migrated, migration.eligible, 1)), ' moved to assisted support');
  else rate.textContent = 'Rate unavailable without eligible digital-friction records';
  add(headline, rate, el('strong', `${migration.migrated} of ${migration.eligible} eligible digital-friction records`));
  const track = el('div', undefined, 'chart-track migration-progress'); track.setAttribute('role', 'img');
  track.setAttribute('aria-label', `${migration.migrated} of ${migration.eligible} eligible digital-friction records include validated assisted contact; ${percent(migration.migrated, migration.eligible, 1)}`);
  const fill = el('span', undefined, 'chart-fill'); fill.style.width = `${migration.eligible ? migration.migrated / migration.eligible * 100 : 0}%`; add(track, fill);
  add(headline, track, el('p', 'Share of analyzed feedback records with evidenced digital friction that also include validated movement to assisted support. Not a percentage of all customers, members or interactions.', 'chart-note'));
  add(canvas, headline);
  const panels = el('div', undefined, 'migration-panels');
  const originPanel = el('section', undefined, 'migration-analysis migration-origins');
  add(originPanel, el('h3', 'Digital-friction origins'),
    el('p', 'Where eligible digital friction was observed', 'migration-descriptor'),
    el('p', 'Share of eligible digital-friction records', 'migration-denominator'));
  const origins = el('div', undefined, 'chart-list');
  const leadingOrigin = migration.origins.reduce((leader, row) => row.eligible > (leader?.eligible || 0) ? row : leader, null);
  for (const row of migration.origins) {
    const button = chartRow(row.name, row.eligible, migration.eligible,
      source => openEvidence(`${row.name} digital origin`, [
        { label: 'Eligible', recordIds: row.eligibleRecordIds, context: currentContext() + ' · eligible digital friction' },
        { label: 'Migrated', recordIds: row.migratedRecordIds, context: currentContext() + ' · validated assisted contact' }
      ], source), { valueText: `${format(row.eligible)} records · ${percent(row.eligible, migration.eligible, 1)}`,
        subline: `${row.migrated} of these records sought assisted help`,
        accessibleLabel: `View ${row.eligible} eligible ${row.name} origin records; ${row.migrated} migrated` });
    button.setAttribute('aria-description', `${percent(row.eligible, migration.eligible, 1)} of eligible digital-friction records · ${row.migrated} sought assisted help`);
    button.classList.toggle('migration-leader', row === leadingOrigin);
    const metrics = button.querySelector('.chart-label > span:last-child');
    metrics.replaceChildren(el('span', `${format(row.eligible)} records`), ' · ', el('strong', percent(row.eligible, migration.eligible, 1)));
    add(button, el('span', 'View supporting feedback', 'migration-evidence'));
    add(origins, button);
  }
  add(originPanel, origins, el('p', 'Origins count eligible feedback, including records that did not migrate.', 'chart-note'));
  const destinationPanel = el('section', undefined, 'migration-analysis migration-destinations');
  add(destinationPanel, el('h3', 'Assisted destinations'),
    el('p', 'Where migrated records moved for help', 'migration-descriptor'),
    el('p', 'Share of assisted transitions', 'migration-denominator'));
  const destinations = el('div', undefined, 'chart-list');
  const leadingDestination = migration.destinations.reduce((leader, row) => row.migrated > (leader?.migrated || 0) ? row : leader, null);
  for (const row of migration.destinations) {
    const button = chartRow(row.name, row.migrated, migration.migrated,
      source => openEvidence(`${row.name} assisted destination`, oneGroup(row.recordIds,
        currentContext() + ' · validated assisted contact'), source),
      { valueText: `${format(row.migrated)} transitions · ${percent(row.migrated, migration.migrated, 1)}`,
        subline: 'of assisted transitions', accessibleLabel: `View ${row.migrated} migrated comments with ${row.name} destination` });
    button.classList.toggle('migration-leader', row === leadingDestination);
    const metrics = button.querySelector('.chart-label > span:last-child');
    metrics.replaceChildren(el('span', `${format(row.migrated)} transitions`), ' · ', el('strong', percent(row.migrated, migration.migrated, 1)));
    add(button, el('span', 'View supporting feedback', 'migration-evidence'));
    add(destinations, button);
  }
  add(destinationPanel, destinations);
  add(panels, originPanel, destinationPanel);
  add(canvas, panels);
}
function languageRow(theme) {
  const row = el('article', undefined, 'language-row');
  row.dataset.kind = theme.kind;
  const heading = el('div', undefined, 'language-heading');
  const count = el('strong', `${theme.count} supporting comments`, 'language-count');
  count.replaceChildren(el('span', theme.count, 'theme-support-count'), ' supporting comments');
  add(heading, el('h3', theme.name), count);
  add(row, heading, el('p', `${theme.domain || 'Outside controlled taxonomy'} · ${theme.kind}`, 'language-meta'));
  const common = el('div', undefined, 'language-common');
  if (!theme.phrases.length) add(common, el('span', 'No dominant repeated phrase', 'language-empty'));
  else {
    const chips = el('div', undefined, 'language-chips');
    for (const phrase of theme.phrases) {
      const button = el('button', `“${phrase.phrase}” · ${phrase.count}`, 'language-phrase');
      button.type = 'button';
      button.replaceChildren(el('span', `“${phrase.phrase}”`), el('span', ` · ${phrase.count}`, 'phrase-count'));
      button.setAttribute('aria-label', `View ${phrase.count} comments containing ${phrase.phrase} within ${theme.name}`);
      button.addEventListener('click', () => openEvidence(`“${phrase.phrase}”`, oneGroup(phrase.recordIds,
        `${currentContext()} · exact wording within ${theme.name}`), button));
      add(chips, button);
    }
    add(common, chips);
  }
  add(row, common, evidenceAction(`View ${theme.count} comments`, theme.name,
    oneGroup(theme.recordIds, `${currentContext()} · ${theme.kind} recurring experience`)));
  return row;
}
function renderRecurringLanguage(canvas) {
  const themes = data.recurringLanguage;
  add(canvas, el('p', 'Exact repeated wording within Established and Emerging experiences. Each phrase needs three distinct selected-period comments; counts may overlap.', 'chart-note'));
  if (!themes.length) { add(canvas, el('p', 'No recurring language meets the three-comment threshold in this period.', 'empty-state')); return; }
  const list = el('div', undefined, 'language-list');
  for (const theme of themes.slice(0, 6)) {
    const row = languageRow(theme);
    row.classList.toggle('language-leader', theme === themes[0]);
    add(list, row);
  }
  add(canvas, list);
  const remainder = el('div', undefined, 'language-list'); remainder.id = 'remainingLanguage'; remainder.hidden = true;
  if (themes.length > 6) {
    const moreLabel = 'View all recurring themes';
    const more = el('button', moreLabel, 'chart-more');
    more.type = 'button'; more.setAttribute('aria-expanded', 'false'); more.setAttribute('aria-controls', remainder.id);
    more.addEventListener('click', () => {
      remainder.hidden = !remainder.hidden; more.setAttribute('aria-expanded', String(!remainder.hidden));
      if (!remainder.hidden && !remainder.dataset.loaded) { for (const theme of themes.slice(6)) add(remainder, languageRow(theme)); remainder.dataset.loaded = 'true'; }
      more.textContent = remainder.hidden ? moreLabel : 'Show top 6 only';
    });
    add(canvas, more, remainder);
  }
}
function renderVisualInterpretation(canvas, name, title) {
  const section = el('section', undefined, 'visual-interpretation');
  const heading = el('h2', title);
  heading.id = 'visualViewHeading';
  section.setAttribute('aria-labelledby', heading.id);
  add(section, heading);
  const note = text => add(section, el('p', text, 'visual-insight'));
  const actions = el('div', undefined, 'visual-insight-evidence');
  const evidence = (label, subject, groups) => add(actions, evidenceAction(label, subject, groups));
  const total = data.summary.total;

  switch (name) {
    case 'sentiment': {
      if (!total) {
        note('No feedback was observed in the selected period.');
        break;
      }
      const measures = [['sentiment', 'Negative', 'Negative sentiment'], ['effort', 'High', 'High effort'], ['priority', 'High', 'High-priority feedback']];
      const ranked = measures.map(([field, value, label]) => ({ label, count: data.summary[field][value] }))
        .sort((a, b) => b.count - a.count);
      const [lead, next, last] = ranked;
      const leadPhrase = lead.count > next.count ? 'leads the three measures at' : 'accounts for';
      note(`${lead.label} ${leadPhrase} ${percent(lead.count, total, 1)}. ${next.label} is ${percent(next.count, total, 1)}, while ${last.label.toLowerCase()} is ${percent(last.count, total, 1)}.`);
      add(section, el('p', 'Sentiment, effort, and priority are separate dimensions and may overlap within a record.', 'visual-context'));
      for (const [field, value] of measures) {
        const label = `${value} ${field}`;
        evidence(`View ${label.toLowerCase()} feedback`, label,
          oneGroup(records.filter(row => row[field] === value).map(row => row.id), currentContext() + ` · ${field} classification`));
      }
      break;
    }
    case 'domains': {
      const leaders = concentrationGroups().filter(([, rows]) => rows.length);
      note(leaders.length ? leaders.map(([group, [row]]) =>
        `${row.name} leads ${group.toLowerCase()} at ${percent(row.count, total, 1)}.`).join(' ') :
        'No established or emerging experience met the recurring threshold in this period.');
      for (const [group, [row]] of leaders) {
        evidence(`View ${row.name} feedback`, row.name, oneGroup(row.recordIds, currentContext() + ' · ' + group));
      }
      break;
    }
    case 'movement': {
      if (!data.comparisonAvailable) {
        note(scope.comparison ? 'No comparison data available. Select two periods containing feedback.' :
          'Comparison is off. Choose a dated period and enable comparison above.');
        break;
      }
      const highlights = movementHighlights();
      if (highlights.length) {
        note(highlights.map(row => `${row.name} shows the strongest ${row.label === 'Increasing' ? 'increase' : 'decrease'} in feedback count`).join(', while ') + '.');
        const summary = el('div', undefined, 'visual-movement-highlights');
        for (const row of highlights) {
          const item = el('article', undefined, 'visual-movement-highlight');
          item.dataset.state = row.label;
          const direction = row.label === 'Increasing' ? 'increase' : 'decrease';
          const change = `${row.percentageChange > 0 ? '+' : ''}${row.percentageChange.toFixed(1)}%`;
          add(item, el('span', `Strongest ${direction}`, 'visual-movement-label'),
            el('h3', row.name), add(el('span', undefined, 'visual-movement-change'),
              el('strong', change), el('span', ' in feedback count')),
            el('p', `${format(row.currentCount)} current · ${format(row.comparisonCount)} prior`, 'movement-card-counts'),
            evidenceAction(`Compare ${row.name} feedback`, row.name, movementGroups(row)));
          add(summary, item);
        }
        add(section, summary);
      } else note('No established trend was classified as increasing or decreasing in this comparison.');
      break;
    }
    case 'migration': {
      const { eligible, origins, destinations } = data.migration;
      note(eligible ? 'The transition rate shows how often eligible digital-friction feedback includes validated assisted contact.' :
        'No eligible digital-friction records were observed in the selected period. A transition rate is unavailable.');
      if (eligible) evidence('View eligible and assisted evidence', title, [
        { label: 'Eligible', recordIds: origins.flatMap(row => row.eligibleRecordIds), context: currentContext() + ' · eligible digital friction' },
        { label: 'Assisted contact', recordIds: destinations.flatMap(row => row.recordIds), context: currentContext() + ' · validated assisted contact' }
      ]);
      break;
    }
    case 'phrases': {
      const theme = data.recurringLanguage[0];
      if (!theme) {
        note('No repeated wording met the three-comment threshold in this period.');
        break;
      }
      const phrase = theme.phrases[0];
      note(`“${phrase.phrase}” appears in ${format(phrase.count)} comments about ${theme.name}.`);
      evidence('View exact wording in context', `“${phrase.phrase}”`,
        oneGroup(phrase.recordIds, `${currentContext()} · exact wording within ${theme.name}`));
      break;
    }
  }
  if (actions.childElementCount) add(section, actions);
  add(canvas, section);
}
function renderVisual(name) {
  if (!document.getElementById('evidencePanel').hidden) closeEvidence(false);
  const canvas = document.getElementById('visualCanvas');
  canvas.replaceChildren();
  canvas.dataset.view = name;
  const spec = name === 'phrases' ? languageConfig : data.visuals[name];
  renderVisualInterpretation(canvas, name, name === 'phrases' ? 'Recurring Themes' : spec.title);
  ({ sentiment: renderSentiment, domains: renderDomains, movement: renderMovementVisual,
    migration: renderMigrationVisual, phrases: renderRecurringLanguage })[name](canvas);
  for (const button of document.querySelectorAll('[data-visual]'))
    button.setAttribute('aria-pressed', String(button.dataset.visual === name));
}
// Workspace navigation changes visibility only; intelligence and local view state stay in place.
const workspaceDates = document.getElementById('workspaceDates');
const dateControls = document.getElementById('workspaceDateSlot');
const datasetCoverage = document.getElementById('datasetCoverage');
const toggleBreakdown = document.getElementById('toggleBreakdown');
function showBreakdown(open) {
  datasetCoverage.hidden = !open;
  toggleBreakdown.setAttribute('aria-expanded', String(open));
  toggleBreakdown.textContent = open ? 'Hide breakdown' : 'View breakdown';
}
toggleBreakdown.addEventListener('click', () => showBreakdown(datasetCoverage.hidden));
const changeDatesButton = document.getElementById('changeDatesButton');
function showDateControls(open) {
  dateControls.hidden = !open;
  changeDatesButton.setAttribute('aria-expanded', String(open));
}
changeDatesButton.addEventListener('click', () => {
  const open = dateControls.hidden;
  showDateControls(open);
  if (open) document.getElementById('periodPreset').focus();
});
const workspaceViews = new Map([...document.querySelectorAll('[data-workspace-view]')].map(view => [view.dataset.workspaceView, view]));
const legacyWorkspaces = { summaryHeading:'executive-summary', visualHeading:'visual-intelligence', intelligenceHeading:'experience-intelligence', journeySectionHeading:'journey-mapping', feedbackHeading:'detailed-feedback', aboutHeading:'about' };
let activeWorkspace = null;
const recurringThemesRoute = 'visual-intelligence/recurring-themes';
function workspaceRouteFromHash() {
  const hash = window.location.hash.slice(1);
  if (hash === 'recurring-language' || hash === 'languageHeading' || hash === recurringThemesRoute)
    return recurringThemesRoute;
  if (workspaceViews.has(hash)) return hash;
  return Object.hasOwn(legacyWorkspaces, hash) ? legacyWorkspaces[hash] : null;
}
function restoreWorkspaceRoute(route, force = false) {
  const showThemes = route === recurringThemesRoute;
  const key = showThemes ? 'visual-intelligence' : route;
  if (window.location.hash !== '#' + route) window.history.replaceState(null, '', '#' + route);
  if (showThemes && document.getElementById('visualCanvas').dataset.view !== 'phrases') renderVisual('phrases');
  if (force || key !== activeWorkspace) activateWorkspace(key);
}
function activateWorkspace(key, focus = true) {
  if (!workspaceViews.has(key)) key = 'executive-summary';
  const results = document.getElementById('resultsExperience');
  const changed = activeWorkspace !== key;
  if (changed) closeEvidence(false);
  activeWorkspace = key; results.dataset.workspace = key;
  results.classList.toggle('journey-workspace', key === 'journey-mapping');
  for (const [name, view] of workspaceViews) view.hidden = name !== key;
  for (const link of document.querySelectorAll('.section-nav [data-workspace]:not(.sidebar-home)')) {
    if (link.dataset.workspace === key) link.setAttribute('aria-current', 'location');
    else link.removeAttribute('aria-current');
  }
  const isJourney = key === 'journey-mapping';
  const showReporting = key !== 'about';
  document.getElementById('reportingPeriodToolbar').hidden = !showReporting;
  workspaceDates.hidden = !showReporting;
  document.getElementById('resultsDatasetStatus').hidden = showReporting;
  if (isJourney) {
    document.getElementById('journeyPanel').hidden = false;
    const toggle = document.querySelector('[aria-controls="journeyPanel"]');
    toggle.setAttribute('aria-expanded', 'true'); toggle.textContent = 'Hide journeys';
  }
  if (key === 'detailed-feedback' && changed) showFeedback();
  if (focus && !results.hidden) {
    const heading = document.getElementById(workspaceViews.get(key).getAttribute('aria-labelledby'));
    heading.focus({preventScroll:true});
    document.documentElement.scrollTop = 0; document.body.scrollTop = 0;
  }
}
function navigateWorkspace(key) {
  const route = key === 'visual-intelligence' && document.getElementById('visualCanvas').dataset.view === 'phrases'
    ? recurringThemesRoute : key;
  if (window.location.hash !== '#' + route) window.history.pushState(null, '', '#' + route);
  if (document.getElementById('resultsExperience').hidden) document.getElementById('loadDemoButton').click();
  else restoreWorkspaceRoute(route, true);
}
document.querySelector('.skip-link').addEventListener('click', event => {
  event.preventDefault(); document.getElementById('main').focus({preventScroll:true});
  document.documentElement.scrollTop = 0; document.body.scrollTop = 0;
});
document.addEventListener('click', event => {
  const link = event.target.closest('a[data-workspace]');
  if (!link || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  event.preventDefault(); navigateWorkspace(link.dataset.workspace);
});
function restoreWorkspace() {
  const route = workspaceRouteFromHash();
  if (document.getElementById('resultsExperience').hidden) {
    if (route) document.getElementById('loadDemoButton').click();
  } else restoreWorkspaceRoute(route || 'executive-summary');
}
window.addEventListener('hashchange', restoreWorkspace);
window.addEventListener('popstate', restoreWorkspace);
document.getElementById('journeySectionHeading').addEventListener('focus', () => {
  if (activeWorkspace !== 'journey-mapping') navigateWorkspace('journey-mapping');
});
function setVisuals() {
  for (const button of document.querySelectorAll('[data-visual]'))
    button.addEventListener('click', () => {
      renderVisual(button.dataset.visual);
      if (activeWorkspace === 'visual-intelligence') {
        const route = button.dataset.visual === 'phrases' ? recurringThemesRoute : 'visual-intelligence';
        window.history.replaceState(null, '', '#' + route);
      }
    });
  renderVisual('sentiment');
}
const periodDateFormat = new Intl.DateTimeFormat('en-US', {
  year: 'numeric', month: 'short', day: 'numeric', timeZone: 'UTC'
});
function reportingDateRange([start, end]) {
  return periodDateFormat.formatRange(new Date(start), new Date(end));
}
function renderReportingPeriod(prior) {
  const currentRange = scope.current ? reportingDateRange(scope.current) : 'All Data';
  const comparisonRange = scope.comparison ? reportingDateRange(scope.comparison) : '';
  document.getElementById('reportingCurrentRange').textContent = currentRange;
  const comparisonLabel = document.getElementById('reportingComparisonRange');
  comparisonLabel.hidden = !comparisonRange;
  comparisonLabel.textContent = comparisonRange ? `vs. ${comparisonRange}` : '';

  const total = fixture.records.length;
  document.getElementById('reportingDatasetTotal').textContent = format(total);
  const metrics = document.getElementById('reportingPeriodMetrics');
  metrics.replaceChildren();
  function metric(label, count, supporting, dates) {
    const value = add(el('dd'), el('strong', format(count), 'reporting-period-count'));
    if (dates) add(value, el('span', dates, 'reporting-period-range'));
    add(value, el('span', supporting));
    add(metrics, add(el('div'), el('dt', label), value));
  }
  const share = count => total ? `${percent(count, total, 1)} of total feedback` : 'No feedback records';
  metric('Total Feedback Records', total, 'Full dataset');
  metric('Current Period', records.length, share(records.length),
    currentRange);
  if (scope.comparison) {
    metric('Comparison Period', prior.length, share(prior.length), comparisonRange);
  }

  const distribution = document.getElementById('reportingPeriodDistribution');
  const bar = document.getElementById('reportingPeriodBar');
  const legend = document.getElementById('reportingPeriodLegend');
  bar.replaceChildren();
  legend.replaceChildren();
  // Use the same projected populations as the analysis and verify unique dataset membership.
  const datasetIds = new Set(fixture.records.map(row => row.id));
  const selectedIds = new Set([...records, ...prior].map(row => row.id));
  distribution.hidden = !total || datasetIds.size !== total ||
    selectedIds.size !== records.length + prior.length ||
    [...selectedIds].some(id => !datasetIds.has(id));
  if (distribution.hidden) return;

  const segments = [['current', 'Current period', records.length]];
  if (scope.comparison) segments.push(['comparison', 'Comparison period', prior.length]);
  segments.push(['remaining', 'Remaining records', total - selectedIds.size]);
  for (const [type, label, count] of segments) {
    const segment = el('span', null, `reporting-period-${type}`);
    segment.style.flexGrow = count;
    bar.append(segment);
    legend.append(add(el('li'), el('span', null, `reporting-period-${type}`),
      el('span', label), el('strong', format(count))));
  }
}
function refreshPeriod() {
  document.getElementById('reportStatus').textContent = '';

  const activeVisual = document.querySelector('[data-visual][aria-pressed="true"]')?.dataset.visual || 'sentiment';
  data = presentation.project(fixture, languageConfig, scope); records = data.records;
  document.getElementById('downloadReportButton').disabled = !data.summary.total;
  closeEvidence(false);
  for (const id of ['summaryMetrics', 'distribution', 'trendsPanel', 'movementPanel', 'emergingPanel', 'migrationPanel', 'needsPanel', 'journeyPanel'])
    document.getElementById(id).replaceChildren();
  feedbackPage = 0;
  syncFeedbackFilters();
  const prior = scope.comparison
    ? presentation.project(fixture, languageConfig, {current: scope.comparison, comparison: null}).records
    : [];
  setSummary(prior); setTrends(); setMovement(); setEmerging(); setMigration(); setNeedsEvidence(); setJourneys(); renderVisual(activeVisual);
  if (activeWorkspace === 'detailed-feedback') showFeedback();
  else feedbackList.replaceChildren();
  document.getElementById('activePeriod').textContent = dateLabel(scope.current);
  renderReportingPeriod(prior);
  renderSummaryExperiences();
  document.getElementById('activeTotal').textContent = `${format(records.length)} analyzed feedback records`;
  const datedCount = fixture.records.filter(row => {
    try { presentation.validateScope({current:[row.date,row.date],comparison:null}); return true; } catch { return false; }
  }).length;
  const missingOrInvalid = fixture.records.length - datedCount;
  const dateCoverage = missingOrInvalid
    ? `${format(datedCount)} of ${format(fixture.records.length)} feedback records have valid dates. ${format(missingOrInvalid)} ${missingOrInvalid === 1 ? 'record has a missing or invalid date and is' : 'records have missing or invalid dates and are'} excluded from dated periods.`
    : `All ${format(fixture.records.length)} feedback records have valid dates.`;
  const comparisonStatus = scope.comparison
    ? `${format(data.periodTotals.comparison)} comparison records (${dateLabel(scope.comparison)}).`
    : 'Comparison is off.';
  document.getElementById('dateStatus').textContent =
    `${format(records.length)} ${records.length === 1 ? 'record' : 'records'} in the selected period · ${dateCoverage} ${comparisonStatus}`;
}
function configureDates() {
  const preset = document.getElementById('periodPreset').value;
  const start = document.getElementById('currentStart'), end = document.getElementById('currentEnd');
  start.disabled = end.disabled = preset !== 'custom';
  const ranges = { '30': latestWindow(30), '90': latestWindow(90), q3: ['2026-07-01', '2026-09-30'] };
  if (preset === 'all') [start.value, end.value] = [fixture.meta.startDate, fixture.meta.endDate];
  else if (ranges[preset]) [start.value, end.value] = ranges[preset];
  const enabled = document.getElementById('compareEnabled'); enabled.disabled = preset === 'all';
  if (enabled.disabled) enabled.checked = false;
  const comparisonPreset = document.getElementById('comparisonPreset'); comparisonPreset.disabled = !enabled.checked;
  const cs = document.getElementById('comparisonStart'), ce = document.getElementById('comparisonEnd');
  cs.disabled = ce.disabled = !enabled.checked || comparisonPreset.value !== 'custom';
  if (enabled.checked && comparisonPreset.value !== 'custom') {
    try { [cs.value, ce.value] = comparisonPreset.value === 'q2' ? ['2026-04-01', '2026-06-30'] : presentation.previous([start.value, end.value]); } catch { /* Validation on Apply keeps existing results intact. */ }
  }
}
for (const id of ['periodPreset', 'compareEnabled', 'comparisonPreset', 'currentStart', 'currentEnd']) document.getElementById(id).addEventListener('change', configureDates);
document.getElementById('periodForm').addEventListener('submit', event => {
  event.preventDefault();
  const next = { current: document.getElementById('periodPreset').value === 'all' ? null : [document.getElementById('currentStart').value, document.getElementById('currentEnd').value],
    comparison: document.getElementById('compareEnabled').checked ? [document.getElementById('comparisonStart').value, document.getElementById('comparisonEnd').value] : null };
  const error = document.getElementById('dateError');
  try { presentation.validateScope(next); scope = next; error.hidden = true; refreshPeriod(); }
  catch (failure) { error.textContent = failure.message; error.hidden = false; }
});
document.getElementById('periodPreset').value = '90';
document.getElementById('compareEnabled').checked = true;
configureDates(); refreshPeriod(); setVisuals(); installToggles();
feedbackForm.addEventListener('submit', event => event.preventDefault());
feedbackSearch.addEventListener('input', resetFeedbackPage);
feedbackForm.addEventListener('change', event => {
  if (event.target.matches('select')) resetFeedbackPage();
});
document.getElementById('clearFeedbackFilters').addEventListener('click', () => {
  clearFeedbackFilters();
  resetFeedbackPage();
});
for (const [button, step] of [[previousFeedback, -1], [nextFeedback, 1]]) {
  button.addEventListener('click', () => {
    feedbackPage += step;
    showFeedback();
    feedbackList.scrollIntoView?.({block: 'start'});
    if (button.disabled) (step === 1 ? previousFeedback : nextFeedback).focus({preventScroll: true});
  });
}
document.getElementById('moreEvidence').addEventListener('click', showEvidenceBatch);
document.getElementById('closeEvidence').addEventListener('click', () => closeEvidence());
const startExperience = document.getElementById('startExperience');
const resultsExperience = document.getElementById('resultsExperience');
document.getElementById('loadDemoButton').addEventListener('click', () => {
  startExperience.hidden = true;
  resultsExperience.hidden = false;
  document.documentElement.scrollTop = 0;
  restoreWorkspaceRoute(workspaceRouteFromHash() || 'executive-summary', true);
});
document.getElementById('newAnalysisButton').addEventListener('click', () => {
  activateWorkspace('executive-summary', false);
  window.history.replaceState(null, '', window.location.pathname + window.location.search);
  closeEvidence(false);
  for (const button of document.querySelectorAll('.module-toggle')) {
    button.setAttribute('aria-expanded', 'false');
    button.textContent = button.dataset.closed;
    document.getElementById(button.getAttribute('aria-controls')).hidden = true;
  }
  for (const details of resultsExperience.querySelectorAll('details')) details.open = false;
  showDateControls(false);
  showBreakdown(false);
  clearFeedbackFilters();
  feedbackSort.value = 'newest';
  scope = defaultScope();
  document.getElementById('periodPreset').value = '90';
  document.getElementById('compareEnabled').checked = true;
  document.getElementById('comparisonPreset').value = 'previous';
  document.getElementById('dateError').hidden = true;
  configureDates(); refreshPeriod();
  const allTrends = document.getElementById('allTrends');
  allTrends.hidden = true;
  const allTrendsButton = document.querySelector('#trendsPanel .small-action');
  allTrendsButton.setAttribute('aria-expanded', 'false');
  allTrendsButton.textContent = 'View all recurring experiences';
  document.getElementById('journeyDisplay').replaceChildren();
  for (const button of document.querySelectorAll('.journey-choice')) button.setAttribute('aria-pressed', 'false');
  document.getElementById('feedbackCount').textContent = '';
  renderVisual('sentiment');
  resultsExperience.hidden = true;
  startExperience.hidden = false;
  document.documentElement.scrollTop = 0;
  document.getElementById('startHeading').focus();
});

// Reuse the local PDF renderer; read the applied period, never unsubmitted date inputs.
document.getElementById('downloadReportButton').addEventListener('click', () => {
  const button = document.getElementById('downloadReportButton');
  const status = document.getElementById('reportStatus');
  button.disabled = true;
  try {
    const provenance = journeyModel.project(journeyFixture, scope.current);
    const generated = new Set([...document.querySelectorAll('.member-journey')].map(row => row.dataset.painPoint));
    const model = window.FeedbackDemoReport.build(data, {
      currentLabel: document.getElementById('activePeriod').textContent,
      comparison: scope.comparison ? presentation.project(fixture, languageConfig, {current:scope.comparison,comparison:null}) : null,
      journeys: provenance.journeys.filter(row => row.supported && generated.has(row.painPoint)),
      journeysV2: window.DemoJourneyPreview?.reportJourneys(document.getElementById('painPointJourneyOutput')),
      journeyRecords: provenance.records,
      coverage: {totalRecordCount:fixture.records.length,datedRecordCount:fixture.records.length,undatedRecordCount:0}
    });
    const pdf = window.ExecutiveReportPdf.renderExecutiveReportPdf(model);
    const url = URL.createObjectURL(new Blob([pdf.bytes], {type:'application/pdf'}));
    try {
      const link = document.createElement('a'); link.href = url; link.download = pdf.filename;
      document.body.append(link); link.click(); link.remove();
      status.textContent = 'Executive report download prepared locally - synthetic demo data.';
    } finally { setTimeout(() => URL.revokeObjectURL(url), 30000); }
  } catch (error) {
    status.textContent = 'Report could not be prepared. Please try again.';
  } finally { button.disabled = !data.summary.total; }
});

// Known workspace links restore the static demo on refresh without storage or requests.
if (workspaceRouteFromHash()) document.getElementById('loadDemoButton').click();
