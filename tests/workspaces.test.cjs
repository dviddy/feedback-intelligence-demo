const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { JSDOM } = require('jsdom');
const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
const scripts = ['data/demo-data.js','data/recurring-language.js','presentation.js','data/journey-provenance.js','journey-model.js','executive-report-pdf.js','executive-report-adapter.js','demo.js'];
const keys = ['executive-summary','visual-intelligence','experience-intelligence','journey-mapping','detailed-feedback','about'];
function app(hash = '') {
  const dom = new JSDOM(read('index.html'), {url:'https://dviddy.github.io/feedback-intelligence-demo/' + hash, runScripts:'outside-only', pretendToBeVisual:true});
  const d = dom.window.document;
  for (const name of ['fetch','XMLHttpRequest','WebSocket']) dom.window[name] = () => { throw Error('Unexpected network'); };
  for (const file of scripts) dom.window.eval(read(file));
  // Preserve explicit All Data coverage for the existing regression scenarios.
  d.getElementById('periodPreset').value = 'all';
  d.getElementById('periodPreset').dispatchEvent(new dom.window.Event('change'));
  d.getElementById('periodForm').dispatchEvent(new dom.window.Event('submit', {cancelable:true}));
  if (!d.getElementById('startExperience').hidden) d.getElementById('loadDemoButton').click();
  const nav = key => d.querySelector(`.section-nav [data-workspace="${key}"]`).click();
  const visible = () => [...d.querySelectorAll('[data-workspace-view]')].filter(v=>!v.hidden).map(v=>v.dataset.workspaceView);
  const change = (id,value) => { d.getElementById(id).value=value;d.getElementById(id).dispatchEvent(new dom.window.Event('change')); };
  return {dom,d,nav,visible,change};
}
test('Six independent workspaces expose exactly one primary view and one active navigation item', () => {
  const {dom,d,nav,visible} = app();
  assert.equal(d.querySelector('.section-nav a').textContent,'Executive Summary');
  assert.equal(d.querySelector('.section-nav .sidebar-home'),null);
  assert.equal(d.querySelector('.brand-home strong').textContent,'Feedback Intelligence');
  assert.deepEqual([...d.querySelectorAll('.section-nav [data-workspace]')].map(link=>link.dataset.workspace),keys);
  assert.equal(d.querySelector('[data-visual="phrases"]').textContent,'Recurring Themes');
  for (const key of keys) {
    nav(key);assert.deepEqual(visible(),[key]); assert.equal(dom.window.location.hash,'#'+key);
    const current=d.querySelectorAll('.section-nav [aria-current]');assert.equal(current.length,1);assert.equal(current[0].dataset.workspace,key);
    assert.equal(d.getElementById('downloadReportButton').closest('[data-workspace-view]'),null);
    const reporting = d.getElementById('workspaceDates');
    assert.equal(reporting.hidden, key === 'about');
    assert.equal(d.querySelector('.results-toolbar #reportingPeriodToolbar').hidden, key === 'about');
    assert.equal(d.querySelectorAll('#periodForm').length,1);assert.equal(d.activeElement.id,d.querySelector(`[data-workspace-view="${key}"]`).getAttribute('aria-labelledby'));
    assert.equal(dom.window.document.documentElement.scrollTop,0);
  }
  dom.window.close();
});
test('Direct canonical and legacy hashes restore the requested workspace, with safe unknown-hash fallback', () => {
  for (const [hash,key] of [...keys.map(k=>['#'+k,k]),['#summaryHeading','executive-summary'],['#visualHeading','visual-intelligence'],['#intelligenceHeading','experience-intelligence'],['#journeySectionHeading','journey-mapping'],['#feedbackHeading','detailed-feedback'],['#aboutHeading','about'],['#unknown','executive-summary'],['#constructor','executive-summary']]) {
    const {dom,d,visible} = app(hash);assert.deepEqual(visible(),[key]);assert.equal(d.getElementById('resultsExperience').hidden,false);assert.equal(dom.window.location.hash,'#'+key);dom.window.close();
  }
  for (const hash of ['#recurring-language','#languageHeading','#visual-intelligence/recurring-themes']) {
    const {dom,d,visible}=app(hash);
    assert.deepEqual(visible(),['visual-intelligence']);
    assert.equal(dom.window.location.hash,'#visual-intelligence/recurring-themes');
    assert.equal(d.querySelector('[data-visual="phrases"]').getAttribute('aria-pressed'),'true');
    assert.equal(d.querySelector('.section-nav [aria-current]').dataset.workspace,'visual-intelligence');
    dom.window.close();
  }
});
test('Browser Back and Forward restore the single active workspace without creating history entries', async () => {
  const {dom,nav,visible}=app();nav('visual-intelligence');nav('about');
  const travel = direction => new Promise(resolve=>{dom.window.addEventListener('popstate',()=>setTimeout(resolve,0),{once:true});dom.window.history[direction]();});
  const length=dom.window.history.length;
  await travel('back');assert.deepEqual(visible(),['visual-intelligence']);
  await travel('back');assert.deepEqual(visible(),['executive-summary']);
  await travel('forward');assert.deepEqual(visible(),['visual-intelligence']);assert.equal(dom.window.history.length,length);
  dom.window.close();
});
test('Applied period, comparison and unsubmitted date edits persist across every workspace',()=>{
  const {dom,d,nav,change}=app();change('periodPreset','q3');d.getElementById('compareEnabled').checked=true;change('comparisonPreset','q2');
  d.getElementById('periodForm').dispatchEvent(new dom.window.Event('submit',{cancelable:true}));
  const total=d.getElementById('summaryMetrics').textContent, period=d.getElementById('activePeriod').textContent,form=d.getElementById('periodForm'),reporting=d.getElementById('reportingPeriodMetrics').textContent;
  change('comparisonPreset','custom');d.getElementById('comparisonStart').value='2026-04-02';
  for(const key of keys){nav(key);assert.equal(d.getElementById('periodForm'),form);assert.equal(d.getElementById('compareEnabled').checked,true);assert.equal(d.getElementById('comparisonStart').value,'2026-04-02');assert.equal(d.getElementById('activePeriod').textContent,period);assert.equal(d.getElementById('reportingPeriodMetrics').textContent,reporting);assert.equal(d.getElementById('summaryMetrics').textContent,total);}
  dom.window.close();
});
test('Visual tabs, custom journey selections, generated maps and feedback pagination survive navigation',()=>{
  const {dom,d,nav}=app();nav('visual-intelligence');d.querySelector('[data-visual="movement"]').click();const visual=d.getElementById('visualCanvas').firstChild;
  nav('journey-mapping');d.querySelectorAll('.journey-modes button')[2].click();d.querySelector('[data-experience="Password Reset Failure"] input').click();d.querySelector('.pain-point-generate').click();const map=d.querySelector('.member-journey');
  nav('detailed-feedback');d.getElementById('nextFeedback').click();const page=d.getElementById('feedbackPage').textContent;
  nav('about');nav('journey-mapping');assert.equal(d.querySelector('.member-journey'),map);assert.equal(d.querySelector('[data-experience="Password Reset Failure"] input').checked,true);assert.equal(d.querySelectorAll('.journey-modes button')[2].getAttribute('aria-pressed'),'true');
  nav('visual-intelligence');assert.equal(d.getElementById('visualCanvas').firstChild,visual);assert.equal(d.querySelector('[data-visual="movement"]').getAttribute('aria-pressed'),'true');nav('detailed-feedback');assert.equal(d.getElementById('feedbackPage').textContent,page);assert.match(page,/^Page 2 of 48$/);dom.window.close();
});
test('Recurring Themes deep link has exact evidence, unique IDs, retained expansion and current date scope',()=>{
  const {dom,d,nav,change}=app('#recurring-language');
  const phrase=d.querySelector('#visualCanvas .language-phrase');phrase.click();const ids=[...d.querySelectorAll('#evidenceList h3')].map(n=>n.textContent);assert.equal(ids.length,6);assert.equal(new Set(ids).size,6);assert.match(d.getElementById('evidenceContext').textContent,/exact wording within Login Failure/);
  d.getElementById('closeEvidence').click();assert.equal(d.activeElement,phrase);
  d.querySelector('#visualCanvas .chart-more').click();const expanded=d.querySelector('#remainingLanguage');assert.equal(expanded.hidden,false);nav('about');assert.equal(d.getElementById('evidencePanel').hidden,true);nav('visual-intelligence');assert.equal(d.querySelector('#remainingLanguage'),expanded);assert.equal(expanded.hidden,false);
  const idsInDom=[...d.querySelectorAll('[id]')].map(n=>n.id);assert.equal(new Set(idsInDom).size,idsInDom.length);
  change('periodPreset','30');d.getElementById('periodForm').dispatchEvent(new dom.window.Event('submit',{cancelable:true}));const currentPhrase=d.querySelector('#visualCanvas .language-phrase');if(currentPhrase){currentPhrase.click();assert.ok([...d.querySelectorAll('#evidenceList h3')].every(n=>dom.window.FEEDBACK_DEMO_DATA.records.find(r=>r.id===n.textContent).date>='2026-09-01'));}dom.window.close();
});
test('Report remains global and includes generated journeys while another workspace is active',()=>{
  const {dom,d,nav}=app();nav('journey-mapping');d.querySelector('.pain-point-generate').click();nav('about');let captured;
  dom.window.ExecutiveReportPdf.renderExecutiveReportPdf=model=>{captured=model;return {bytes:new Uint8Array([37,80,68,70]),filename:'report.pdf'};};
  dom.window.URL.createObjectURL=()=> 'blob:report';dom.window.URL.revokeObjectURL=()=>{};dom.window.HTMLAnchorElement.prototype.click=function(){};
  d.getElementById('downloadReportButton').click();assert.equal(captured.executiveSummary.total,1200);assert.equal(captured.journeys.length,2);assert.match(d.getElementById('reportStatus').textContent,/prepared locally/);dom.window.close();
});
test('Summary previews reuse existing ranked populations and the skip link preserves workspace navigation',()=>{
  const {dom,d,nav}=app();
  const preview=[...d.querySelectorAll('#summaryExperiences section')];
  assert.deepEqual([...preview[0].querySelectorAll('.summary-experience strong')].map(n=>n.textContent),['Login Failure','Unexpected Fee','Service Wait Time']);
  assert.deepEqual([...preview[1].querySelectorAll('.summary-experience strong')].map(n=>n.textContent),['Transfer Recipient Setup Failure','Biometric Authentication Failure','Financial Wellness Coaching Handoff']);
  nav('about');const hash=dom.window.location.hash;d.querySelector('.skip-link').click();assert.equal(dom.window.location.hash,hash);assert.equal(d.activeElement.id,'main');assert.equal(d.querySelector('[data-workspace-view="about"]').hidden,false);dom.window.close();
});

test('Experience Intelligence uses the shared date form and retains inline investigation state through history', async () => {
  const {dom,d,nav,visible,change} = app();
  const form = d.getElementById('periodForm');
  const report = d.getElementById('downloadReportButton');
  const executive = d.querySelector('[data-workspace-view="executive-summary"]');
  const visual = d.querySelector('[data-workspace-view="visual-intelligence"]');

  nav('experience-intelligence');
  assert.equal(d.activeElement.id, 'intelligenceHeading');
  assert.equal(d.querySelector('#workspaceDates #periodForm'), form);
  const datasetCoverage = d.getElementById('datasetCoverage');
  const breakdown = d.querySelector('.reporting-period-context #toggleBreakdown');
  assert.equal(d.getElementById('reportingDatasetTotal').textContent, '1,200');
  assert.equal(datasetCoverage.hidden, true);
  assert.equal(breakdown.textContent, 'View breakdown');
  breakdown.click();
  assert.equal(datasetCoverage.hidden, false);
  assert.equal(breakdown.textContent, 'Hide breakdown');
  assert.equal(breakdown.getAttribute('aria-expanded'), 'true');
  assert.ok(datasetCoverage.querySelector('#reportingPeriodDistribution'));
  breakdown.click();
  assert.equal(datasetCoverage.hidden, true);
  assert.equal(breakdown.getAttribute('aria-expanded'), 'false');
  const dateAction = d.querySelector('.results-toolbar #changeDatesButton');
  assert.equal(dateAction.textContent.trim(), 'Change dates');
  dateAction.click();
  assert.equal(d.getElementById('changeDatesButton').getAttribute('aria-expanded'), 'true');
  change('periodPreset','q3');
  d.getElementById('compareEnabled').checked = true;
  change('comparisonPreset','q2');
  form.dispatchEvent(new dom.window.Event('submit', {cancelable:true}));
  assert.deepEqual([...d.querySelectorAll('.reporting-period-count')].map(node => node.textContent), ['1,200', '640', '560']);

  const toggle = d.querySelector('[aria-controls="emergingPanel"]');
  const establishedToggle = d.querySelector('[aria-controls="trendsPanel"]');
  const established = d.getElementById('trendsPanel');
  const coverage = d.querySelector('.intelligence-coverage');
  const movement = d.querySelector('.intelligence-movement');
  assert.deepEqual([...coverage.children].map(node => node.id || node.getAttribute('aria-labelledby')),
    ['trendsHeading', 'emergingHeading', 'trendsPanel', 'emergingPanel']);
  assert.equal(coverage.nextElementSibling, movement);
  const movementToggle = d.querySelector('[aria-controls="movementPanel"]');
  const movementPanel = d.getElementById('movementPanel');
  movementToggle.click();
  const migrationToggle = d.querySelector('[aria-controls="migrationPanel"]');
  migrationToggle.click();
  assert.equal(movementPanel.hidden, false);
  assert.equal(established.hidden, true);
  const length = dom.window.history.length;
  establishedToggle.click();
  toggle.click();
  assert.equal(established.hidden, false);
  assert.equal(establishedToggle.getAttribute('aria-expanded'), 'true');
  assert.equal(dom.window.history.length, length);
  const panel = d.getElementById('emergingPanel');
  const firstRow = panel.querySelector('.data-row');
  assert.ok(firstRow);

  nav('visual-intelligence');
  assert.equal(d.querySelector('#workspaceDates #periodForm'), form);
  assert.equal(visual.querySelectorAll('[data-visual]').length, 5);
  assert.equal(visual.querySelector('.intelligence-preview'), null);

  const travel = direction => new Promise(resolve => {
    dom.window.addEventListener('popstate', () => setTimeout(resolve, 0), {once:true});
    dom.window.history[direction]();
  });
  await travel('back');
  assert.deepEqual(visible(), ['experience-intelligence']);
  assert.equal(toggle.getAttribute('aria-expanded'), 'true');
  assert.equal(panel.hidden, false);
  assert.equal(panel.querySelector('.data-row'), firstRow);
  assert.equal(movementToggle.getAttribute('aria-expanded'), 'true');
  assert.equal(migrationToggle.getAttribute('aria-expanded'), 'true');
  assert.equal(d.getElementById('migrationPanel').hidden, false);
  assert.equal(movementPanel.hidden, false);
  assert.equal(establishedToggle.getAttribute('aria-expanded'), 'true');
  assert.equal(established.hidden, false);
  establishedToggle.click();
  assert.equal(established.hidden, true);
  assert.equal(panel.hidden, false);
  assert.equal(d.querySelector('#workspaceDates #periodForm'), form);
  assert.equal(d.getElementById('changeDatesButton').getAttribute('aria-expanded'), 'true');
  await travel('forward');
  assert.deepEqual(visible(), ['visual-intelligence']);

  nav('executive-summary');
  assert.equal(d.querySelector('#workspaceDates #periodForm'), form);
  assert.equal(executive.querySelector('.intelligence-preview'), null);
  assert.equal(d.getElementById('downloadReportButton'), report);
  dom.window.close();
});
