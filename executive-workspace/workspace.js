/* Executive workspace adapted from public demo main 9cde9f5.
   DOM and route state are local to each mounted view. No data is stored globally. */
(function(root) {
  root.mountExecutiveWorkspace = function(host, snapshot, {savedReplay = true, strategic = null, publicDemo = false, reviewExport = null} = {}) {
    const institutional = snapshot.synthetic === false;
    if (institutional && publicDemo) throw new Error('Public demo requires synthetic feedback.');
    host.dataset.sharedExecutiveHost = '';
    const shadow = host.attachShadow({mode:'open'});
    const actualDocument = host.ownerDocument;
    const style = actualDocument.createElement('link');
    style.rel = 'stylesheet'; style.href = publicDemo ? './executive-workspace/style.css' : '/executive-workspace/style.css';
    const body = actualDocument.createElement('div');
    body.className = 'executive-workspace-body';
    body.innerHTML = `
  <a class="skip-link" href="#main">Skip to main content</a>
  <header class="site-header"><div class="header-inner">
    <div class="product-mark" aria-hidden="true"><i></i><i></i><i></i></div><a class="brand brand-home" href="#executive-summary" data-workspace="executive-summary" aria-label="Feedback Intelligence home"><strong>Feedback Intelligence</strong><span>Member &amp; Customer Experience Analytics</span></a>
    <div class="header-actions">
      
      <div class="header-note">Authenticated fabricated replay <span aria-hidden="true">·</span> Synthetic feedback data</div>
    </div>
  </div></header>
  <main id="main" class="shell" tabindex="-1">
    <section id="startExperience" class="start-experience" aria-labelledby="startHeading">
      <div class="launch-hero">
        <div class="launch-copy">
          <h1 id="startHeading" tabindex="-1">Insights from feedback.<br>A better experience for your members.</h1>
          <p class="launch-support">Understand what’s working, what’s getting harder, and where to focus next — all in one clear, executive view.</p>
          <div class="product-entry"><button id="loadDemoButton" type="button" class="primary-action product-entry-cta">Load Demo Dataset <span aria-hidden="true">→</span></button></div>
          <p class="launch-disclosure">Public demo · Synthetic feedback only</p>
        </div>
      </div>
      <section class="launch-guide" aria-labelledby="launchGuideHeading">
        <header class="launch-guide-header">
          <h2 id="launchGuideHeading">Start here</h2>
          <a href="#about" data-workspace="about">About this demo <span aria-hidden="true">→</span></a>
        </header>
        <ol class="launch-guide-steps">
          <li><h3>Review the findings</h3><p>Load the demo dataset. Start in Executive Summary, then follow a finding into its supporting feedback.</p></li>
          <li><h3>Explore the roadmap</h3><p>Open Strategic Intelligence in a new tab. Use Executive Walkthrough to see a sample roadmap, or Interactive Planning to try approval and release.</p></li>
          <li><h3>Try the exports</h3><p>Download the analytics Executive Report as a PDF. After releasing a roadmap in Interactive Planning, use its separate PDF and CSV exports.</p></li>
        </ol>
        <p class="launch-guide-note">Interactive Planning uses fictional decisions in your browser tab. Refreshing clears that session.</p>
      </section>
    </section>
    <div id="resultsExperience" hidden>
    <div class="results-toolbar">
      <span id="resultsDatasetStatus">Saved dataset loaded <span aria-hidden="true">·</span> Synthetic feedback</span>
      <div id="reportingPeriodToolbar" class="reporting-period-header" hidden>
          <div class="reporting-period-context">
            <span>Reporting period</span>
            <strong id="reportingCurrentRange"></strong>
            <span id="reportingComparisonRange" hidden></span>
            <div class="reporting-period-total">
              <span>Saved dataset: <b id="reportingDatasetTotal"></b> records</span>
              <span aria-hidden="true">·</span>
              <button id="toggleBreakdown" type="button" aria-expanded="false" aria-controls="datasetCoverage">View breakdown</button>
            </div>
          </div>
          <div class="reporting-period-picker">
            <div class="period-quick-group" role="group" aria-label="Reporting period">
              <button type="button" data-quick-period="all" aria-pressed="true">All Data</button>
              <button type="button" data-quick-period="30" aria-pressed="false">30 days</button>
              <button type="button" data-quick-period="90" aria-pressed="false">90 days</button>
            </div>
            <select id="periodMore" aria-label="More reporting periods" aria-controls="workspaceDateSlot">
              <option value="">More periods</option>
              <option value="custom">Custom dates…</option>
              <option value="advanced">Comparison settings…</option>
            </select>
            <button id="quickCompare" type="button" aria-pressed="false">Compare 90 days</button>
          </div>
      </div>
      <div class="results-actions"><label id="reportFormatLabel" class="report-format-label">Report format<select id="reportFormat"><option value="full">Comprehensive analysis</option><option value="brief">Executive briefing</option></select></label><button id="downloadReportButton" type="button">Download Executive Report</button><button id="newAnalysisButton" type="button">Reset view</button></div>
    </div>
    <p id="reportStatus" class="row-meta" role="status"></p>
    <section id="workspaceDates" class="reporting-period" aria-label="Reporting period details" hidden>
      <div id="datasetCoverage" hidden>
        <dl id="reportingPeriodMetrics" class="reporting-period-metrics"></dl>
        <div id="reportingPeriodDistribution" class="reporting-period-distribution" hidden>
          <div id="reportingPeriodBar" class="reporting-period-bar" aria-hidden="true"></div>
          <ul id="reportingPeriodLegend" class="reporting-period-legend" aria-label="Dataset distribution"></ul>
        </div>
      </div>
        <section id="workspaceDateSlot" class="date-controls" hidden aria-labelledby="dateHeading"><h2 id="dateHeading">Custom reporting dates</h2><p>Choose exact dates or a custom comparison. Quick period changes use the preceding equal-length period when comparison is on.</p>
          <form id="periodForm"><div class="date-fields"><label>Selected period<select id="periodPreset"><option value="all">All Data</option><option value="30">Last 30 days</option><option value="90">Last 90 days</option><option value="custom">Custom dates</option></select></label>
          <label>From<input id="currentStart" type="date" value="2026-07-01" disabled></label><label>Through<input id="currentEnd" type="date" value="2026-09-30" disabled></label></div>
          <div class="date-fields"><label class="compare-check"><input id="compareEnabled" type="checkbox" disabled> Compare periods</label><label>Comparison<select id="comparisonPreset" disabled><option value="previous">Previous equal-length period</option><option value="custom">Custom comparison</option></select></label><label>From<input id="comparisonStart" type="date" value="2026-04-01" disabled></label><label>Through<input id="comparisonEnd" type="date" value="2026-06-30" disabled></label><button type="submit" class="period-apply">Apply dates</button><button id="cancelDates" type="button" class="period-apply">Cancel</button></div></form>
          <p id="dateStatus" role="status"></p><p id="dateError" role="alert" hidden></p>
        </section>
    </section>
    <div class="page-heading"><p class="eyebrow">Executive experience overview</p><h1>See what members are experiencing.</h1>
      <p>Synthetic feedback, organized into established themes, emerging experiences and evidence-backed journey opportunities.</p>
      <div class="period-line"><span>Analysis period</span><strong id="activePeriod">Apr 1 – Sep 30, 2026</strong><span id="activeTotal">1,200 analyzed feedback records</span></div>
    </div>
    <nav class="section-nav" aria-label="Results sections"><a href="#executive-summary" data-workspace="executive-summary">Executive Summary</a><a href="#visual-intelligence" data-workspace="visual-intelligence">Visual Intelligence</a><a href="#experience-intelligence" data-workspace="experience-intelligence">Experience Intelligence</a><a href="#journey-mapping" data-workspace="journey-mapping">Journey Mapping</a><a href="#detailed-feedback" data-workspace="detailed-feedback">Detailed Feedback</a><a href="#strategic-intelligence" data-workspace="strategic-intelligence">Strategic Intelligence</a><a href="#about" data-workspace="about">About</a></nav>
    <section data-workspace-view="executive-summary" hidden class="summary-section" aria-labelledby="summaryHeading">
      <header class="executive-header">
        <div class="executive-banner">
          <h1 id="summaryHeading" tabindex="-1">Executive Summary</h1>
          <p>Key insights from member feedback and what to focus on next.</p>
        </div>
      </header>
      <section class="executive-perspective" aria-labelledby="executivePerspectiveHeading">
        <h2 id="executivePerspectiveHeading">Executive Perspective</h2>
        <div aria-live="polite">
          <p id="executiveHeadline"></p>
          <p id="executiveSupporting"></p>
          <div id="executivePerspectiveEvidence"></div>
        </div>
      </section>
      <div id="executiveKpis" class="executive-kpis"></div>
      <p class="executive-qualifier">Share of analyzed feedback · pp = percentage points</p>
       <section id="monthlyTrend" class="executive-monthly" aria-labelledby="monthlyTrendHeading"></section>
      <section class="executive-support" aria-labelledby="executiveSupportHeading">
        <h2 id="executiveSupportHeading">Experience Snapshot</h2>
        <p>Counts describe feedback, not all members.</p>
        <div id="summaryMetrics" class="metrics" aria-live="polite"></div>
      </section>
      <section id="positiveSignals" class="positive-signals" aria-labelledby="positiveSignalsHeading"></section>
      <div id="summaryExperiences" class="summary-experiences"></div>
      <div class="workspace-next">
        <a href="#experience-intelligence" data-workspace="experience-intelligence">Explore Experience Intelligence →</a>
        <a href="#journey-mapping" data-workspace="journey-mapping">Open Journey Mapping →</a><a href="#strategic-intelligence" data-workspace="strategic-intelligence">Open Strategic Intelligence →</a>
        
      </div>
      <details class="summary-detail"><summary>View sentiment, effort and priority distribution</summary><div id="distribution" class="distribution"></div></details>
    </section>
    <section data-workspace-view="visual-intelligence" hidden class="visual-section" aria-labelledby="visualHeading">
      <header class="executive-header visual-header">
        <div class="executive-banner">
          <h1 id="visualHeading" tabindex="-1">Visual Intelligence</h1>
          <p>See how member experience signals are distributed, concentrated, and changing.</p>
        </div>
      </header>
      <div id="visualPanel"><div class="visual-nav" role="group" aria-label="Visual intelligence views">
        <button type="button" data-visual="sentiment" aria-pressed="true">Sentiment Mix</button>
        <button type="button" data-visual="domains" aria-pressed="false">Experience Concentration</button>
        <button type="button" data-visual="movement" aria-pressed="false">Trend Movement</button>
        <button type="button" data-visual="migration" aria-pressed="false">Digital → Assisted</button>
        <button type="button" data-visual="phrases" aria-pressed="false">Recurring Themes</button>
      </div><div id="visualCanvas" class="visual-canvas" aria-live="polite"></div></div>
    </section>
    <section data-workspace-view="experience-intelligence" hidden class="intelligence-section" aria-labelledby="intelligenceHeading">
      <header class="executive-header intelligence-header">
        <div class="executive-banner">
          <h1 id="intelligenceHeading" tabindex="-1">Experience Intelligence</h1>
          <p>Understand recurring experiences, identify changing patterns, and explore the evidence behind each signal.</p>
        </div>
      </header>
      <div class="intelligence-coverage">
        <article aria-labelledby="trendsHeading">
          <div class="intelligence-preview intelligence-established">
            <h2 id="trendsHeading">Established Trends</h2>
            <p id="trendsSummary"><strong class="intelligence-value" id="establishedIdentityCount"></strong> observed established identities (including single observations)</p>
            <p class="intelligence-note"><strong id="establishedRecurringCount"></strong> with recurring selected-period evidence</p>
            <button type="button" class="module-toggle" aria-expanded="false" aria-controls="trendsPanel">Explore established trends</button>
          </div>
        </article>
        <article aria-labelledby="emergingHeading">
          <div class="intelligence-preview intelligence-emerging">
            <h2 id="emergingHeading">Emerging Experiences</h2>
            <p id="emergingSummary"><strong class="intelligence-value" id="emergingExperienceCount"></strong> Provisional experiences with selected-period evidence</p>
            <p class="intelligence-note">Emerging describes coverage, not recent growth.</p>
            <button type="button" class="module-toggle" aria-expanded="false" aria-controls="emergingPanel">Explore emerging experiences</button>
          </div>
        </article>
        <section id="trendsPanel" class="module-panel" aria-labelledby="trendsInvestigationHeading" hidden></section>
        <section id="emergingPanel" class="module-panel" aria-labelledby="emergingInvestigationHeading" hidden></section>
      </div>
      <article class="intelligence-movement" aria-labelledby="movementHeading">
        <h2 id="movementHeading">Trend Movement</h2>
        <p class="intelligence-note">Change in feedback counts between the selected periods.</p>
        <p id="movementPeriod" class="period-caption"></p>
        <div id="movementSummary"></div>
        <div id="movementSignals" class="movement-signals"></div>
        <p id="movementMethodology" class="intelligence-note" hidden>Percentage changes are relative to comparison-period record counts. Decreasing feedback counts do not establish experience improvement or resolution.</p>
        <button type="button" class="module-toggle" aria-expanded="false" aria-controls="movementPanel">Explore movement</button>
        <section id="movementPanel" class="module-panel" aria-labelledby="movementInvestigationHeading" hidden></section>
      </article>
      <article class="intelligence-migration" aria-labelledby="migrationHeading">
        <div class="intelligence-preview">
          <h2 id="migrationHeading">Digital → Assisted</h2>
          <div id="migrationSummary">
            <strong class="intelligence-value" id="intelligenceMigrationRate"></strong>
            <div class="intelligence-migration-support">
              <p id="intelligenceMigrationCount"></p>
              <meter id="intelligenceMigrationIndicator" min="0" aria-hidden="true" hidden></meter>
              <p class="intelligence-note">Historical rate applies to records with validated digital-touchpoint signals.</p>
            </div>
          </div>
          <button type="button" class="module-toggle" aria-expanded="false" aria-controls="migrationPanel">Explore migration</button>
        </div>
        <section id="migrationPanel" class="module-panel" aria-labelledby="migrationInvestigationHeading" hidden></section>
      </article>
      <article class="intelligence-needs" aria-labelledby="needsHeading">
        <div class="intelligence-preview">
          <h2 id="needsHeading">Needs More Evidence</h2>
          <p class="intelligence-note"><span id="needsSummary">Unclassified signal coverage is available from the saved analysis.</span> Intentionally outside confirmed trend reporting.</p>
          <button type="button" class="module-toggle" aria-expanded="false" aria-controls="needsPanel">Understand this category</button>
        </div>
        <section id="needsPanel" class="module-panel" aria-labelledby="needsInvestigationHeading" hidden></section>
      </article>
    </section>
    <section data-workspace-view="journey-mapping" hidden class="journey-section" aria-labelledby="journeySectionHeading">
      <div class="section-heading journey-workspace-heading"><div><h2 id="journeySectionHeading" tabindex="-1">Journey Mapping</h2><p class="journey-subtitle">Explore the member journeys behind your biggest opportunities.</p></div>
      </div>
      <div id="journeyKpis" class="journey-kpi-strip" aria-label="Selected-period feedback measures"></div>
      <article class="module journey-workflow" aria-labelledby="journeyHeading"><h3 id="journeyHeading">Journey opportunities</h3><p id="journeySummary" class="module-summary"></p><button type="button" class="module-toggle" aria-expanded="false" aria-controls="journeyPanel">Explore journeys</button><div id="journeyPanel" class="module-panel" hidden></div></article>
    </section>

    <section data-workspace-view="detailed-feedback" hidden class="feedback-section" aria-labelledby="feedbackHeading">
      <header class="feedback-heading">
        <h2 id="feedbackHeading" tabindex="-1">Detailed Feedback</h2>
        <p>Explore original member feedback and associated experience classifications.</p>
      </header>
      <form id="feedbackFilters" class="feedback-filters">
        <div class="feedback-search-row">
          <label>Search feedback<input id="feedbackSearch" type="search" placeholder="Comment, record ID, experience, touchpoint or source"></label>
          <label>Sort by<select id="feedbackSort">
            <option value="newest">Newest first</option>
            <option value="oldest">Oldest first</option>
            <option value="priority">Highest priority</option>
          </select></label>
        </div>
        <div class="feedback-filter-grid">
          <label>Sentiment<select data-feedback-field="sentiment"></select></label>
          <label>Effort<select data-feedback-field="effort"></select></label>
          <label>Priority<select data-feedback-field="priority"></select></label>
          <label>Experience<select data-feedback-field="trend"></select></label><label>Business category<select data-feedback-field="category"></select></label>
          <label>Touchpoint<select data-feedback-field="touchpoint"></select></label>
          <label>Feedback source<select data-feedback-field="source"></select></label>
        </div>
        <div class="feedback-quick-actions" role="group" aria-label="Quick feedback filters"><button id="clearFeedbackFilters" type="button" class="feedback-control">Clear Filters</button><button type="button" class="feedback-control" data-quick-feedback="sentiment:Negative">Negative</button><button type="button" class="feedback-control" data-quick-feedback="effort:High">High effort</button><button type="button" class="feedback-control" data-quick-feedback="priority:High">High priority</button><button type="button" class="feedback-control" data-quick-feedback="sentiment:Positive">Positive</button></div>
      </form>
      <p id="feedbackCount" role="status"></p>
      <div id="feedbackList"></div>
      <div id="feedbackPagination" class="feedback-pagination" role="group" aria-label="Feedback pagination" hidden>
        <button id="previousFeedback" type="button" class="feedback-control">Previous</button>
        <span id="feedbackPage"></span>
        <button id="nextFeedback" type="button" class="feedback-control">Next</button>
      </div>
    </section>
    <section data-workspace-view="strategic-intelligence" hidden aria-labelledby="strategicWorkspaceHeading"><h2 id="strategicWorkspaceHeading" tabindex="-1">Strategic Intelligence</h2><div id="strategicScopeNotice"></div><div id="strategicWorkspaceHost"></div></section>
    <section data-workspace-view="about" hidden class="about-section" aria-labelledby="aboutHeading">
      <header class="about-hero">
        <p class="about-eyebrow">About Feedback Intelligence</p>
        <h2 id="aboutHeading" tabindex="-1">From member feedback to strategic action.</h2>
        <p>Feedback Intelligence is an experience intelligence platform designed to help credit unions and financial institutions understand member experiences, identify friction, and prioritize meaningful improvements.</p>
        <p class="about-hero-closing">Understand the experience. Investigate the evidence. Identify opportunities.</p>
      </header>
      <section class="about-block">
        <h3>From feedback to action</h3>
        <ol class="about-capabilities">
          <li><h4>Executive Summary</h4><p>Understand important experience signals, feedback indicators and changing trends.</p></li>
          <li><h4>Visual Intelligence</h4><p>Explore sentiment, experience concentration, recurring language and channel movement.</p></li>
          <li><h4>Experience Intelligence</h4><p>Investigate established trends and emerging member experiences.</p></li>
          <li><h4>Journey Mapping</h4><p>Understand member friction, emotional journeys, outcomes, improvement opportunities and potential business impact.</p></li>
          <li><h4>Strategic Intelligence</h4><p>Review evidence-backed opportunities or practice assessing opportunities, approving initiatives and reporting on a fictional released plan.</p></li>
          <li><h4>Detailed Feedback</h4><p>Search, filter and investigate original feedback with associated analytical classifications.</p></li>
        </ol>
      </section>
      <section class="about-block">
        <h3>Business value you can investigate</h3>
        <div class="about-principles">
          <div><h4>Evidence traceability</h4><p>Investigate findings through their supporting feedback and eligible source records.</p></div>
          <div><h4>Analytical integrity</h4><p>Distinguish recorded observations, calculated measures, potential contributing factors and proposed actions.</p></div>
          <div><h4>Journey intelligence</h4><p>Explore linked member interactions, service outcomes, repeat attempts and recorded assistance.</p></div>
          <div><h4>Business decision support</h4><p>Evaluate improvement opportunities, suggested ownership and hypothetical financial scenarios.</p></div>
        </div>
      </section>
      <section class="about-block">
        <h3>About this demonstration</h3>
        <p>These totals cover the complete demo inventory and are independent of the selected reporting period.</p>
        <dl class="about-inventory">
          <div><dt>Synthetic feedback records</dt><dd>1,200</dd></div>
          <div><dt>Linked synthetic member journeys</dt><dd>120</dd></div>
          <div><dt>Recorded journey interactions</dt><dd>454</dd></div>
        </dl>
      </section>
      <section class="about-block about-transparency">
        <h3>Demonstration transparency</h3>
        <p>This authorized replay uses previously validated fabricated feedback and stage evidence with no new analysis requests. Feedback counts describe records and experiences and do not represent the full member population.</p>
        <p>Saved stage observations refer to the same analyzed records. Linked episode and interaction metadata is unavailable; member journey metrics require that evidence.</p>
        <p>Established Trends, provisional Emerging Experiences, Recurring Themes in Visual Intelligence, and period comparisons retain their supporting comments. Unclassified signals are disclosed separately from confirmed trends.</p>
        <p>Improvement opportunities require validation. Financial scenarios use hypothetical, user-provided assumptions.</p>
      </section>
      <section class="about-block about-closing">
        <h3>Built for financial services</h3>
        <p>Designed around the experience management needs of credit unions, community banks and other financial institutions.</p>
      </section>
    </section>
    <section id="evidencePanel" class="evidence-panel" aria-labelledby="evidenceHeading" hidden><div class="evidence-header"><div><p class="eyebrow">Supporting feedback</p><h2 id="evidenceHeading">Evidence</h2><p id="evidenceContext"></p></div><button id="closeEvidence" type="button">Close evidence</button></div><div id="evidenceChoices" class="evidence-choices" role="group" aria-label="Evidence subsets" hidden></div><div id="evidenceList"></div><button id="moreEvidence" type="button">Show 20 more comments</button><p id="evidenceCount" class="metadata" role="status"></p></section>
    <footer><span>Feedback Intelligence · Saved fabricated analysis</span><span><span class="footer-disclosure-line">Synthetic, precomputed data</span> <span aria-hidden="true">·</span> <span class="footer-disclosure-line">No new AI processing</span></span></footer>
    </div>
  </main>
`;
    const inventory = body.querySelector('.about-inventory');
    const inventoryValues = inventory.querySelectorAll('dd');
    inventoryValues[0].textContent = snapshot.records.length.toLocaleString('en-US');
    inventoryValues[1].textContent = snapshot.linkedJourneys?.episodes?.length.toLocaleString('en-US') ?? 'Unavailable';
    inventoryValues[2].textContent = snapshot.linkedJourneys?.interactions?.length.toLocaleString('en-US') ?? 'Unavailable';
    if (institutional) {
      inventory.parentElement.querySelector('h3').textContent = 'About this dataset';
      inventory.parentElement.querySelector('p').textContent = 'These totals cover the approved extract independently of the selected reporting period.';
      const labels = inventory.querySelectorAll('dt');
      labels[0].textContent = 'Validated feedback records';
      labels[1].textContent = 'Linked member journeys';
      body.querySelector('.about-capabilities li:nth-child(5) p').textContent = 'Review evidence-backed opportunities and develop human-authored initiatives and roadmap drafts.';
      body.querySelector('.header-note').textContent = 'Authenticated institutional analysis';
      body.querySelector('.page-heading p:not(.eyebrow)').textContent = 'Institutional feedback, organized into established themes, emerging experiences and evidence-backed journey opportunities.';
      body.querySelector('#resultsDatasetStatus').textContent = 'Validated institutional feedback';
      body.querySelector('#workspaceDateSlot p').textContent = 'Dates filter the included feedback records.';
      body.querySelector('#reportFormatLabel').hidden = true;
      body.querySelector('#downloadReportButton').hidden = !reviewExport;
      body.querySelector('#downloadReportButton').textContent = 'Review executive report export';
      body.querySelector('#reportStatus').textContent = 'Use Reviewed report delivery below the workspace to export an approved copy.';
      body.querySelector('footer').textContent = 'Feedback Intelligence · Approved institutional extract';
      const transparency = body.querySelector('.about-transparency');
      if (transparency) {
        transparency.querySelector('h3').textContent = 'Analytical transparency';
        transparency.querySelector('p').textContent = 'Feedback counts describe records and experiences. Linked journey evidence is required to establish individual sequences or outcomes.';
        transparency.querySelectorAll('p')[1].textContent = 'Where linked episode and interaction metadata is unavailable, member journey metrics are unavailable.';
      }
    } else if (publicDemo) {
      body.dataset.publicDemo = '';
      const homeLink = body.querySelector('.brand-home');
      homeLink.href = './';
      homeLink.removeAttribute('data-workspace');
      homeLink.title = 'Back to homepage';
      body.querySelector('.header-note').textContent = 'Public demo · Synthetic feedback data';
      if (snapshot.classificationReview) {
        const note = actualDocument.createElement('p');
        note.textContent = snapshot.classificationReview.description;
        body.querySelector('.about-transparency').append(note);
      }
      body.querySelector('.launch-disclosure').textContent = '5,000 synthetic feedback records · January–December 2026';
      body.querySelector('.launch-guide-steps li:nth-child(2) p').textContent = 'Open Strategic Intelligence to review evidence-backed opportunities, then use Interactive Planning to develop and release a fictional roadmap.';
    } else if (!savedReplay) {
      body.querySelector('.header-note').textContent = 'Authenticated fabricated analysis';
      body.querySelector('footer').textContent = 'Feedback Intelligence · Validated fabricated analysis';
      body.querySelector('#resultsDatasetStatus').textContent = 'Validated fabricated dataset loaded';
      body.querySelector('#reportingDatasetTotal').parentElement.firstChild.textContent = 'Dataset: ';
    }
    shadow.append(style, body);
    const dates = snapshot.records.map(row=>row.feedbackDate).filter(Boolean).sort();
    snapshot = {...snapshot,meta:{startDate:dates[0] || null,endDate:dates.at(-1) || null}};
    const document = {
      getElementById: id => shadow.getElementById(id),
      querySelector: selector => shadow.querySelector(selector),
      querySelectorAll: selector => shadow.querySelectorAll(selector),
      createElement: tag => actualDocument.createElement(tag),
      addEventListener: (...args) => shadow.addEventListener(...args),
      body, documentElement: body
    };
    // Expose only workspace navigation in the browser history. No feedback IDs,
    // selections, institutional context or evidence are stored in URLs or state.
    const prefix = '#fi-results/';
    const base = root.location.pathname + root.location.search;
    const location = {get hash() {
      return root.location.hash.startsWith(prefix) ? '#' + root.location.hash.slice(prefix.length) : publicDemo ? root.location.hash : '';
    }, pathname:root.location.pathname,search:root.location.search};
    function routeUrl(url) { return url.startsWith('#') ? base + prefix + url.slice(1) : base; }
    const history = {
      pushState(_state,_title,url){if(host.isConnected) root.history.pushState(null,'',routeUrl(url));},
      replaceState(_state,_title,url){if(host.isConnected) root.history.replaceState(null,'',routeUrl(url));}
    };
    const lifetime = new root.AbortController();
    function dispose() {
      lifetime.abort();
      window.DemoJourneyPreview?.close();
      shadow.replaceChildren();
      if(!actualDocument.querySelector('[data-shared-executive-host]') && root.location.hash.startsWith(prefix)) root.history.replaceState(null,'',base);
    }
    const observer = new root.MutationObserver(() => {
      if(!host.isConnected) { observer.disconnect(); dispose(); }
    });
    observer.observe(actualDocument.documentElement,{childList:true,subtree:true});
    const window = {location,history,FeedbackDemoReport:root.FeedbackDemoReport,ExecutiveReportPdf:root.ExecutiveReportPdf,
      DemoJourneyPreview: snapshot.linkedJourneys && root.createLinkedJourneyPreview?.(snapshot.linkedJourneys, shadow)};
/* Lightweight presentation only. All feedback and intelligence figures are precomputed synthetic fixtures. */
const fixture = snapshot;
const languageConfig = {title:'Recurring Themes'};
const presentation = globalThis.SharedExecutiveProjection;
function latestWindow(days = 90) {
  const dates = fixture.records.map(row => row.date).filter(value => {
    try { presentation.validateScope({ current: [value, value], comparison: null }); return true; } catch { return false; }
  }).sort();
  if (!dates.length) return null;
  const end = dates[dates.length - 1];
  return [new Date(Date.parse(`${end}T00:00:00Z`) - (days - 1) * 86400000).toISOString().slice(0, 10), end];
}
function defaultScope() {
  return { current:null, comparison:null };
}
let scope = defaultScope();
let data = presentation.project(fixture, languageConfig, scope);
let records = data.records;
const journeyFixture = { records: [] };
const journeyModel = { project: () => ({ records: [], journeys: [], byExperience: new Map() }) };
const byId = new Map([...fixture.records, ...journeyFixture.records].map(record => [record.id, record]));
const dateLabel = range => range ? `${range[0]} – ${range[1]}` : fixture.meta.startDate ? `${fixture.meta.startDate} – ${fixture.meta.endDate} · All Data` : 'All Data · dates unavailable';
const currentContext = () => `${dateLabel(scope.current)} · selected ${institutional ? "" : "synthetic "}feedback`;
const comparisonContext = () => `${dateLabel(scope.comparison)} · comparison ${institutional ? "" : "synthetic "}feedback`;
const movementGroups = item => [
  { label: 'Current', recordIds: item.currentRecordIds, context: currentContext() },
  { label: 'Comparison', recordIds: item.comparisonRecordIds, context: comparisonContext(), comparison: true }
];
const numberFormatter = new Intl.NumberFormat('en-US');
const format = value => numberFormatter.format(value);
const sourceDateCoverage = root.TimeIntelligence.bounds(fixture.records);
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
  document.getElementById('evidenceCount').textContent = `Showing ${evidenceShown} of ${selectedEvidence.length} ${institutional ? "" : "synthetic "}comments`;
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
  if (typeof panel.scrollIntoView === 'function') panel.scrollIntoView({ behavior: root.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
  document.getElementById('closeEvidence').focus();
}
function closeEvidence(restoreFocus = true) {
  document.getElementById('evidencePanel').hidden = true;
  document.getElementById('evidenceList').replaceChildren();
  document.getElementById('evidenceChoices').replaceChildren();
  document.getElementById('evidenceChoices').hidden = true;
  document.getElementById('evidenceContext').textContent = '';
  document.getElementById('evidenceCount').textContent = '';
  selectedEvidence = []; evidenceShown = 0;
  const source = evidenceSource;
  evidenceSource = null;
  if (restoreFocus) (source?.isConnected ? source :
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
    // One-decimal shares and deltas; suppress directional claims below display precision.
    const stable = available && Math.abs(delta) < 0.05;
    const favorable = available && !stable && (positive ? delta > 0 : delta < 0);
    const movement = !available ? 'Comparison unavailable' : stable ? 'Stable at displayed precision' : `${delta > 0 ? 'Up' : 'Down'} ${Math.abs(delta).toFixed(1)} pp · ${favorable ? 'Favorable' : 'Unfavorable'}`;
    const card = el('article', undefined, 'executive-kpi'); card.dataset.kpi = label;
    add(card, el('h2', label), el('p', currentShare === null ? '—' : `${currentShare.toFixed(1)}%`, 'executive-value'),
      ...(available ? [el('p', movement, `executive-delta ${stable ? 'neutral' : favorable ? 'favorable' : 'unfavorable'}`), el('p', `From ${previousShare.toFixed(1)}% · ${format(previousRows.length)} prior records`, 'row-meta')] : []),
      el('p', `${format(currentRows.length)} of ${format(records.length)} feedback records`, 'row-meta'),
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
    sentences.push(`Negative sentiment appears in ${percent(records.filter(row => row.sentiment === 'Negative').length, records.length, 1)} of analyzed feedback.`);
  } else if (!movements.length) {
    sentences.push('All four feedback shares remained stable at displayed precision.');
  } else {
    movements.sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta));
    const lead = movements.find(row => !row.favorable) || movements[0];
    const direction = row => row.label === 'High effort' && row.delta > 0 ?
      'High effort increased compared with the previous period' : `${row.label} share ${row.delta > 0 ? 'rose' : 'fell'}`;
    sentences.push(movements.some(row=>row.favorable) && movements.some(row=>!row.favorable) ? 'Feedback signals moved in mixed directions.' : `${direction(lead)}.`);
     const other = movements.map(row => direction(row) + ` (${row.delta>0?'+':''}${row.delta.toFixed(1)} pp)`);
     if (other.length) sentences.push(`Also observed: ${other.join('; ')}.`);

  }
  const trend = data.topTrends[0];
  if (trend) {
    const tied = data.topTrends.filter(row => row.count === trend.count);
    sentences.push(tied.length > 1 ? `${tied.map(row=>row.name).join(', ')} tie for the highest number of supporting records (${trend.count.toLocaleString("en-US")} each).` : `${trend.name} has the most supporting records (${trend.count.toLocaleString("en-US")}).`);
    for(const row of tied) evidence.append(evidenceAction(`View supporting feedback for ${row.name}`, row.name, oneGroup(row.recordIds, currentContext() + ' · Established Trend')));
  } else if (sentences.length < 3) {
    sentences.push('Use the measures below to review supporting feedback.');
  }
  narrative.textContent = sentences[0];
  supporting.textContent = sentences.slice(1).join(' ');
   if (!available) add(evidence, el('p', 'No comparison is selected or available; the headline describes selected feedback only.', 'row-meta'));
   if (!scope.current && latestWindow(90)) {
     const recent=latestWindow(90), previous=presentation.previous(recent);
     if(root.TimeIntelligence.selectPeriod(fixture.records,{startDate:previous[0],endDate:previous[1]}).records.length){
       const compare=el('button','Compare latest 90 days','evidence-action');compare.type='button';
       compare.addEventListener('click',()=>{document.getElementById('periodPreset').value='90';document.getElementById('compareEnabled').checked=true;document.getElementById('comparisonPreset').value='previous';configureDates();scope={current:recent,comparison:previous};refreshPeriod();document.getElementById('summaryHeading').focus();});
       add(evidence,compare,el('p','Changes the reporting period across analytics, including journey evidence availability.','row-meta'));
     }
   }
}
let monthlyMetric = 0;
function renderMonthlyTrend() {
  const target=document.getElementById('monthlyTrend');target.replaceChildren();
  const title=el('h2','Monthly experience trends');title.id='monthlyTrendHeading';add(target,title);
  const series=presentation.monthlyTrend(records,scope.current), metrics=presentation.trendDimensions;
  if(!series.buckets.some(bucket=>bucket.recordIds.length)){add(target,el('p','No dated feedback available for a monthly trend in this selection.','row-meta'));return;}
  add(target,el('p','Share of analyzed feedback by calendar month. Select a measure and a month to inspect its numerator and denominator.','row-meta'));
  if(series.earlier||series.undated)add(target,el('p',[
    series.earlier?`Showing the most recent 12 months; ${series.earlier} earlier months are outside this view.`:'',
    series.undated?`${format(series.undated)} undated feedback records excluded from the monthly chart.`:''
  ].filter(Boolean).join(' '),'row-meta'));
  const controls=el('div',null,'executive-monthly-controls');controls.setAttribute('role','group');controls.setAttribute('aria-label','Monthly trend measure');
  metrics.forEach((metric,i)=>{const button=el('button',metric.label);button.type='button';button.setAttribute('aria-pressed',String(i===monthlyMetric));button.addEventListener('click',()=>{if(monthlyMetric!==i)closeEvidence(false);monthlyMetric=i;renderMonthlyTrend();target.querySelectorAll('.executive-monthly-controls button')[i].focus();});add(controls,button);});
  const metric=metrics[monthlyMetric],chart=el('div',null,'executive-monthly-chart');chart.dataset.metric=metric.field+'-'+metric.value;chart.setAttribute('role','group');chart.setAttribute('aria-label',metric.label+' by month, baseline zero');
  const frame=el('div',null,'executive-monthly-scroll');
  series.buckets.forEach(bucket=>{
    const total=bucket.recordIds.length,numerator=bucket.counts[monthlyMetric],share=total?100*numerator.length/total:null,label=bucket.month;
    const point=el('button',null,'executive-monthly-point');point.type='button';point.disabled=!total;
    point.setAttribute('aria-label',total?`${label}: ${metric.label} ${share.toFixed(1)}%, ${numerator.length} of ${total} analyzed feedback records; view evidence`:`${label}: no feedback`);
    const track=el('span',null,'executive-monthly-track'),bar=el('span',null,'executive-monthly-bar');bar.style.height=share===null?'0%':share+'%';
    add(track,bar);add(point,el('span',share===null?'—':share.toFixed(1)+'%','executive-monthly-value'),track,el('span',label,'executive-monthly-label'),el('span',`n=${total}`,'executive-monthly-n'));
    point.addEventListener('click',()=>openEvidence(`${metric.label} · ${label}`,[
      {label:'Matching feedback',recordIds:numerator,context:currentContext()+' · '+label+' · '+metric.label},
      {label:'All analyzed feedback in month',recordIds:bucket.recordIds,context:currentContext()+' · '+label+' · denominator'}
    ],point));chart.append(point);
  });
  add(frame,chart);add(target,controls,frame,el('p','Each bar is scaled from 0–100%. n is the analyzed feedback count, not a member or transaction count. Partial months include only dates in the selected period; months without feedback have no rate.','row-meta'));
}
function setSummary(prior) {
  renderExecutiveKpis(prior);
  renderMonthlyTrend();
  const summary = data.summary;
  const metrics = [
    ['Feedback Analyzed', format(summary.total), institutional ? 'Approved institutional feedback' : 'Synthetic feedback', records.map(r => r.id)],
    ['Established Trends', summary.established, 'Two or more supporting records', data.established.flatMap(r => r.recordIds)],
    ['Emerging Experiences', summary.emerging, 'Provisional identities', data.emerging.flatMap(r => r.recordIds)],
    ['Unclassified signals', format(data.needsMoreEvidence.count), `${format(data.needsMoreEvidence.recordIds.length)} distinct feedback records · signal count may exceed records`, data.needsMoreEvidence.recordIds],
    ['Digital → Assisted', percent(summary.migrated, summary.eligibleDigital, 1), `${format(summary.migrated)} of ${format(summary.eligibleDigital)} historically eligible records`,
      null, [
        { label: 'Eligible', recordIds: data.migration.origins.flatMap(r => r.eligibleRecordIds), context: currentContext() + ' · eligible digital-touchpoint signals' },
        { label: 'Assisted contact', recordIds: data.migration.destinations.flatMap(r => r.recordIds), context: currentContext() + ' · validated assisted contact' }
      ]]
  ];
  const friction = data.migration.friction;
  if (friction?.available) metrics.push(['Digital friction → Assisted', percent(friction.migrated, friction.eligible, 1), `${format(friction.migrated)} of ${format(friction.eligible)} friction-qualified records`, null, [
    { label:'Friction-qualified', recordIds:friction.eligibleRecordIds, context:currentContext() + ' · friction-qualified digital signals' },
    { label:'Assisted contact', recordIds:friction.migratedRecordIds, context:currentContext() + ' · validated assisted contact' }
  ]]);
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
  if (record.trend) add(card, el('p', `Experience theme: ${record.trend}`, 'row-meta'));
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
  for (const [index, trend] of sorted.slice(0, 3).entries()) add(list, makeTrendRow(trend, trend.count === sorted[0]?.count));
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
    el('p', 'Provisional recurring experiences from saved validated analysis. A single selected-period observation indicates presence only, not fresh confirmation. Nothing is promoted automatically.', 'panel-intro')));
  const list = el('ul', undefined, 'data-list');
  if (!data.emerging.length) add(panel, el('p', 'No Emerging Experiences are observed in this period. Feedback remains available in Detailed Feedback.', 'empty-state'));
  for (const [index, candidate] of data.emerging.entries()) {
    const gap = el('span', candidate.gap === 'domain_gap' ? 'Coverage gap' : candidate.gap === 'specificity_gap' ? 'Specificity gap' : candidate.gap, 'emerging-gap');
    gap.dataset.gap = candidate.gap;
    // The fixture authors Specificity Gap coverage as “domain / established experience”.
    const [coverageDomain, associated] = candidate.gap === 'Specificity Gap' ?
      candidate.coverage.split(' / ', 2) : [candidate.coverage];
    const identity = add(el('div'), gap, el('h3', candidate.name),
      el('p', /^dom_\d+$/.test(candidate.domain || coverageDomain) ? 'Provisional experience group' : candidate.domain || coverageDomain, 'established-domain'));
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
    add(el('section', undefined, 'needs-demo-availability'), el('h3', 'Saved analytical coverage'),
      el('p', format(data.needsMoreEvidence.count) + ' unclassified signals across ' + format(data.needsMoreEvidence.recordIds.length) + ' distinct feedback records; records may contain multiple signals.'), evidenceAction('View supporting feedback', 'Unclassified signals', oneGroup(data.needsMoreEvidence.recordIds, currentContext())),
      el('p', 'General feedback without a grouped experience has not been reclassified into this category.')));
}
function migrationFrictionNote(target) {
  const friction = data.migration.friction;
  if (!friction?.available) {
    add(target, el('p', 'Friction-specific rate unavailable for this analytical snapshot.', 'chart-note'));
    return;
  }
  const section = el('section', undefined, 'migration-review-note');
  add(section, el('h3', 'Digital friction → Assisted'),
    el('p', friction.eligible ? `${format(friction.migrated)} of ${format(friction.eligible)} friction-qualified digital feedback records (${percent(friction.migrated, friction.eligible, 1)}) include validated assisted contact.` : 'No friction-qualified digital-feedback records in this period.'),
    el('p', 'Friction-qualified records contain a validated digital-origin signal with negative sentiment, medium or high effort, or explicit validated assisted contact. This narrower measure is separate from the historical digital-touchpoint rate.'));
  if (friction.eligible) add(section, evidenceAction('View friction-qualified supporting feedback', 'Digital friction and assisted contact', [
    { label:'Friction-qualified', recordIds:friction.eligibleRecordIds, context:currentContext() + ' · friction-qualified digital signals' },
    { label:'Migrated', recordIds:friction.migratedRecordIds, context:currentContext() + ' · validated assisted contact' }
  ]));
  add(target, section);
}
function migrationReviewNote(target) {
  const reviewed = data.migration.reviewed;
  if (!reviewed?.length) return;
  add(target, add(el('section', undefined, 'migration-review-note'),
    el('h3', 'Additional reviewed evidence'),
    el('p', format(reviewed.length) + ' additional records explicitly describe assisted contact after a digital problem. The source supplied Online Banking, but the original validated experience signal did not identify a digital origin. These records remain outside the validated migration population under the current evidence contract.'),
    evidenceAction('Review ' + format(reviewed.length) + ' additional feedback records', 'Additional reviewed migration evidence', oneGroup(reviewed.map(item=>item.recordId), currentContext() + ' · separately reviewed source evidence'))));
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
    `${format(migration.migrated)} of ${format(migration.eligible)} eligible digital-touchpoint records include validated assisted contact.` :
    'Rate unavailable without eligible digital-touchpoint feedback.';
  const panel = document.getElementById('migrationPanel');
  const heading = el('h2', 'Digital → Assisted Investigation');
  heading.id = 'migrationInvestigationHeading';
  add(panel, add(el('header', undefined, 'migration-investigation-header'), heading,
    el('p', 'Investigate where digital-touchpoint signals are observed and where validated assisted contact occurs.')));
  add(panel, add(el('dl', undefined, 'migration-investigation-totals'),
    migrationMeasure('Eligible digital-touchpoint records', migration.eligible),
    migrationMeasure('Records with validated assisted contact', migration.migrated, 'migration-validated')));
  add(panel, el('p', 'The historical rate uses all validated digital-touchpoint signals. The separately displayed friction-specific rate uses the narrower qualified population. Explicit assisted contacts are source-bound. Records with validated assisted contact are a subset of eligible digital-touchpoint records. Digital origins include Mobile App, Online Banking, Public Website and ATM. Card / Point of Sale is excluded. This is not a causal or population-wide migration measure.', 'panel-intro'));
  if (!migration.eligible) add(panel, el('p', 'No eligible digital-touchpoint evidence in this period; a rate is unavailable.', 'empty-state'));
  else if (!migration.migrated) add(panel, el('p', 'No validated assisted contact observed among selected eligible records.', 'empty-state'));

  migrationFrictionNote(panel);
  migrationReviewNote(panel);
  const origins = el('ul', undefined, 'data-list');
  for (const row of migration.origins) {
    const action = evidenceAction(`View ${format(row.eligible)} eligible records`, `${row.name} digital origin`, [
      { label: 'Eligible', recordIds: row.eligibleRecordIds, context: currentContext() + ' · eligible digital-touchpoint signals' },
      { label: 'Migrated', recordIds: row.migratedRecordIds, context: currentContext() + ' · validated assisted contact' }
    ]);
    action.setAttribute('aria-label', `${action.textContent} for ${row.name}`);
    add(origins, add(el('li', undefined, 'data-row migration-investigation-row'), el('h4', row.name),
      add(el('dl', undefined, 'migration-origin-measures'), migrationMeasure('Eligible records', row.eligible),
        migrationMeasure('Migrated records', row.migrated, 'migration-validated')), action));
  }
  add(panel, add(el('section', undefined, 'migration-investigation-origins'),
    el('h3', 'Eligible digital origins'), el('p', 'Investigate eligible and migrated feedback by originating touchpoint.', 'panel-intro'), origins));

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
        add(el('dl'), migrationMeasure('Records', item.migrated)), evidenceAction('View supporting feedback',item.name,oneGroup(item.recordIds,currentContext()))));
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
  add(target, el('h4', journey.name), el('p', `${journey.supportingRecordCount} selected-period ${institutional ? "" : "synthetic "}records. These are evidenced friction themes within a journey, not a reconstructed individual sequence. No owner or outcome is inferred.`, 'panel-intro'));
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
    el('p', `${journey.supportingRecordCount} supporting ${institutional ? "" : "synthetic "}records · ${dateLabel(scope.current)}`, 'row-meta'),
    el('p', institutional ? 'Evidence describes current-state friction themes. Lifecycle stages, linked member actions and emotions require additional explicit source evidence.' : 'An evidence view across current-state friction themes, not a reconstructed individual sequence. Lifecycle stages, member actions and emotions are not included in this demo.', 'panel-intro'));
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
  // Rank distinct friction-bearing feedback before checking linked journey eligibility.
  const pickerCandidates = data.journeyFriction;
  const candidates = pickerCandidates.filter(row=>row.frictionCount>=2);
  const preview = window.DemoJourneyPreview;
  const provenance = preview ? null : journeyModel.project(journeyFixture, scope.current);
  const appliedRange = scope.current;
  let previewScope;
  let previewFailed = false;
  let allDataPreview;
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
  add(section, el('h3', preview ? 'Create Member Journey Maps' : 'Create Journey Maps From'),
    el('p', 'Ranked by distinct feedback records with negative sentiment or high effort. Each record counts once; two friction records are required for automatic ranking. Supporting feedback may also contain positive or neutral observations.', 'panel-intro'));
  if (!preview) add(section, el('p', 'Linked episodes and interactions are unavailable. Saved experience friction maps are available separately where supported.', 'panel-intro'));
  const controls = el('div', undefined, 'journey-modes'); controls.setAttribute('role', 'group'); controls.setAttribute('aria-label', 'Journey selection mode');
  const content = el('div'); content.id = 'painPointSelection';
  const modeButtons = [];
  const status = el('p', undefined, 'row-meta'); status.setAttribute('role', 'status');
  const generate = el('button', 'Generate Journey Maps →', 'pain-point-generate'); generate.type = 'button'; generate.disabled = true;
  generate.setAttribute('aria-describedby', 'journeyEligibilityNote');
  const note = el('p', institutional ? 'Linked member journeys require explicit source metadata. Unavailable journeys remain visible; feedback-based friction maps use the available evidence.' : 'Supported experiences use separate synthetic journey evidence. Analysis rankings and totals are unchanged. Unavailable experiences remain visible and are not replaced.', 'panel-intro'); note.id = 'journeyEligibilityNote';
  const scopeOption = el('div', undefined, 'journey-scope-option'); scopeOption.hidden = true;
  const scopeMessage = el('p', undefined, 'row-meta');
  const broaden = el('button', 'Switch all workspaces to All Data', 'chart-more'); broaden.type = 'button';
  broaden.addEventListener('click', () => {
    document.getElementById('periodPreset').value = 'all';
    document.getElementById('compareEnabled').checked = false;
    configureDates(); scope = {current:null, comparison:null}; refreshPeriod();
    document.getElementById('journeySectionHeading').focus();
  });
  add(scopeOption, scopeMessage, broaden);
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
    const chosen = selection();
    const supportedCount = chosen.filter(isSupported).length;
    const rankedSupported = candidates.filter(isSupported).length;
    document.getElementById('journeySummary').textContent = preview
      ? `${format(candidates.length)} recurring friction experiences · ${previewScope ? format(rankedSupported)+' with qualified linked maps' : previewFailed ? 'linked map evidence unavailable' : 'checking linked map coverage'}`
      : `${format(candidates.length)} recurring friction experiences · ${format(rankedSupported)} with supported maps`;
    scopeOption.hidden = true;
    if (previewScope && appliedRange && chosen.some(row=>!isSupported(row))) {
      try { allDataPreview ??= preview.prepare(null); } catch { /* No broadened coverage claim without a projection. */ }
      const broader = chosen.filter(row=>!isSupported(row)&&allDataPreview?.eligibility(row.id).supported).length;
      if(broader){
        scopeMessage.textContent = `${broader} of the selected unavailable experiences qualify in the full dataset. This changes the reporting period for every workspace, clears comparison and re-ranks journeys. No dates are changed automatically.`;
        scopeOption.hidden = false;
      }
    }
    if (preview) count.textContent = mode === 'custom'
      ? `${supportedCount} selected · Choose up to 5 available experiences`
      : `${supportedCount} of ${amount} ranked experiences available to map`;
    generate.textContent = `Generate ${supportedCount} ${preview ? 'Member ' : ''}Journey Map${supportedCount === 1 ? '' : 's'}${preview ? '' : ' →'}`;
    generate.disabled = !supportedCount;
    if (limitedEvidence) limitedEvidence.replaceChildren(...(previewScope?.limitedEvidence(pickerCandidates.map(row => row.id)) ?? []));
    note.textContent = preview
      ? (previewFailed ? 'Journey evidence could not load.' : previewScope
        ? (supportedCount ? 'Generated journeys are included in the Executive Report. Unavailable ranked experiences are not replaced.'
          : mode === 'custom' ? 'Select an available experience to generate a map.' : 'No ranked experiences can be mapped in this period.')
        : 'Loading journey evidence…')
      : `${supportedCount} selected experiences have supported journeys. Linked journey metrics have their own cohort; these comments are already counted in the main feedback totals.`;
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
      const evidence = evidenceAction(`View ${experience.frictionCount} friction records and all ${experience.count} supporting comments`, experience.name,
        [{label:'Friction records',recordIds:experience.frictionIds,context:currentContext()+' · negative sentiment or high effort'},
        {label:'All supporting feedback',recordIds:experience.recordIds,context:currentContext()+' · experience membership'}]);
      evidence.setAttribute('aria-label', evidence.textContent); evidence.textContent = 'View comments';
      add(amount, el('strong', format(experience.frictionCount)),el('span',`of ${format(experience.count)} supporting records`,'row-meta'), evidence);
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
    add(article, title, el('p', `${experience.frictionCount} friction records of ${experience.count} supporting feedback records`, 'row-meta'));
    if(!preview) add(article,el('p',`${experience.kind} · ${experience.domain || 'Outside controlled taxonomy'}`,'row-meta'));
    if (!preview) add(article, el('p', `High effort: ${experience.recordIds.filter(id => byId.get(id).effort === 'High').length} records · High priority: ${experience.highPriorityCount} records`, 'row-meta'));
    add(article, el('p', availabilityLabel, available ? 'journey-supported' : 'journey-unavailable'),
      preview && !available ? previewAvailability(experience, qualification) : el('p', available
        ? (preview ? `${qualification.counts.episodeCount} linked journeys · ${qualification.counts.interactionCount} recorded interactions`
          : `${qualification.count} synthetic journey records across five ordered stages`)
        : 'Not enough interaction evidence to construct a reliable journey.', 'row-meta'),
      evidenceAction(`View ${experience.frictionCount} friction records and all supporting feedback`, experience.name,
        [{label:'Friction records',recordIds:experience.frictionIds,context:currentContext()+' · negative sentiment or high effort'},
        {label:'All supporting feedback',recordIds:experience.recordIds,context:currentContext()+' · experience membership'}]));
    return article;
  };
  const renderList = () => {
    const list = content.querySelector('.pain-point-list'); list.replaceChildren();
    if (mode !== 'custom') {
      const scroll = el('div', undefined, 'pain-point-table-scroll'); scroll.tabIndex = 0; scroll.setAttribute('role', 'region'); scroll.setAttribute('aria-label', 'Ranked pain points; scroll horizontally to review columns');
      const table = el('table', undefined, 'pain-point-table'); add(table, el('caption', 'Ranked selected-period pain points'));
      const head = el('thead'); const headings = el('tr');
      const columns = preview ? ['Rank', 'Experience', 'Friction Records', 'Map Availability']
        : ['Rank', 'Pain Point', 'Friction Records', 'Status', 'Domain', 'Journey Map / Availability'];
      for (const label of columns) { const cell = el('th', label); cell.scope = 'col'; add(headings, cell); }
      const body = el('tbody');
      for (const [i, experience] of candidates.slice(0, Number(mode)).entries()) add(body, card(experience, false, i + 1));
      add(head, headings); add(table, head, body); add(scroll, table); add(list, scroll);
      if (!candidates.length) add(list, el('p', 'No experience has two friction records in this period.', 'empty-state'));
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
  add(section, scopeOption, action, status, output); add(panel, section); render();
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
  const panel = document.getElementById('journeyPanel');
  if (!data.journeys.length && !window.DemoJourneyPreview) add(panel, el('p', 'No saved friction map evidence is available in this period.', 'empty-state'));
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
  add(legacy, el('summary', 'Explore Experience Friction Maps'));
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
function filterValues(record, field) {
  if (field === 'trend') return record.trends.length ? record.trends : ['Ungrouped feedback'];
  if (field === 'touchpoint') return record.touchpoints.length ? record.touchpoints : ['Not recorded'];
  return [feedbackValue(record, field)];
}
function syncFeedbackFilters() {
  for (const select of feedbackFilters) {
    const field = select.dataset.feedbackField;
    const selected = select.value;
    const values = [...new Set(records.flatMap(record => filterValues(record, field)))].sort((a, b) => a.localeCompare(b));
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
  add(heading, el('h3', record.trends.length ? feedbackValue(record, 'trend') : feedbackValue(record, 'category')), date);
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
  const details = el('details', undefined, 'feedback-analytical-details');
  add(details, el('summary', 'Analysis and record details'), el('p', 'Supplied touchpoint metadata: ' + (record.suppliedTouchpoint || 'Not recorded'), 'row-meta'), el('p', 'Category: ' + record.category, 'row-meta'), el('p', 'Identified pain point: ' + record.painPoint, 'row-meta'), el('p', 'Suggested action: ' + record.recommendedAction, 'row-meta'));
  return add(card, heading, ...(!record.trends.length ? [el('p', 'Not assigned to a recurring experience', 'row-meta')] : []), el('p', record.text, 'feedback-comment'), classifications, metadata, details);
}
function showFeedback() {
  const terms = feedbackSearch.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const filters = feedbackFilters.filter(select => select.value);
  const searchFields = ['text', 'id', 'trend', 'touchpoint', 'source', 'category', 'painPoint', 'recommendedAction'];
  const matches = records.filter(record => {
    if (!filters.every(select => filterValues(record, select.dataset.feedbackField).includes(select.value))) return false;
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
  const button = el('button', undefined, 'chart-row movement-chart-row decision-movement-row');
  button.type = 'button';
  const delta = `${item.shareChange > 0 ? '+' : ''}${item.shareChange.toFixed(2)} pp`;
  button.setAttribute('aria-label', `Compare ${item.name}; prevalence change ${delta}; current ${item.currentCount} of ${data.periodTotals.current}, prior ${item.comparisonCount} of ${data.periodTotals.comparison}`);
  const header = el('span', undefined, 'chart-label');
  add(header, el('span', item.name), el('span', delta)); add(button, header);
  const bars = el('span', undefined, 'paired-bars decision-paired-bars'); bars.setAttribute('aria-hidden', 'true');
  for (const [kind, count, total, label] of [['current', item.currentCount, data.periodTotals.current,'Current'], ['comparison', item.comparisonCount, data.periodTotals.comparison,'Prior']]) {
    const line = el('span', undefined, kind);
    const track = el('span', undefined, 'chart-track'), fill = el('span', undefined, 'chart-fill');
    fill.style.width = `${max ? 100 * (count/total) / max : 0}%`;
    add(track, fill); add(line, el('span', label), track, el('span', percent(count,total,2))); add(bars, line);
  }
  const shares = `Current ${format(item.currentCount)} of ${format(data.periodTotals.current)} · Prior ${format(item.comparisonCount)} of ${format(data.periodTotals.comparison)}. Count-based state: ${item.label}.`;
  add(button, bars, el('span', shares, 'chart-subline'), el('span', 'Compare supporting feedback', 'movement-evidence'));
  button.addEventListener('click', () => openEvidence(item.name, [...movementGroups(item),
    {label:'All current feedback',recordIds:data.decisionVisuals.currentIds,context:currentContext()+' · denominator'},
    {label:'All comparison feedback',recordIds:data.decisionVisuals.priorIds,context:comparisonContext()+' · denominator',comparison:true}
  ], button));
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
function decisionEvidence(numerator,denominator,context,label) {
  return [{label,recordIds:numerator,context:currentContext()+' · '+context},
    {label:'Eligible feedback',recordIds:denominator,context:currentContext()+' · denominator · '+context}];
}
let driverRankMode = 'volume';
function renderDecisionDrivers(canvas) {
  const visuals=data.decisionVisuals, section=el('section',undefined,'decision-section');
  add(section,el('h3','Where is feedback concentrated?'),el('p',driverRankMode==='volume'?'Ranked by feedback count on a shared count scale. Percentages use each category total.':'Ranked by share within each category on a 0–100% scale. Small populations may produce extreme shares.','chart-note'));
  const rankControls=el('div',undefined,'executive-monthly-controls');rankControls.setAttribute('role','group');rankControls.setAttribute('aria-label','Rank experience categories by');
  for(const [mode,label] of [['volume','Feedback volume'],['share','Category share']]){const b=el('button',label);b.type='button';b.setAttribute('aria-pressed',String(mode===driverRankMode));b.addEventListener('click',()=>{driverRankMode=mode; renderVisual('domains'); document.getElementById('visualCanvas').querySelector('.executive-monthly-controls button[aria-pressed="true"]')?.focus();});add(rankControls,b);}add(section,rankControls);
  const grid=el('div',undefined,'decision-drivers');
  const max=Math.max(1,...visuals.negativeDrivers.map(r=>r.negativeIds.length),...visuals.positiveDrivers.map(r=>r.positiveIds.length));
  for(const [heading,rows,key,tone] of [['Negative experience drivers',visuals.negativeDrivers,'negativeIds','negative'],['Positive experience drivers',visuals.positiveDrivers,'positiveIds','positive']]){
    const panel=el('section',undefined,'decision-driver-panel');
    panel.dataset.tone=tone;
    add(panel,el('h4',heading));
    if(!rows.length)add(panel,el('p','No matching feedback in this period.','empty-state'));
    const ranked=driverRankMode==='share'?[...rows].sort((a,b)=>b[key].length/b.recordIds.length-a[key].length/a.recordIds.length||b[key].length-a[key].length||a.name.localeCompare(b.name)):rows;
    for(const row of ranked.slice(0,6)){
      const n=row[key].length;
      add(panel,chartRow(row.name,driverRankMode==='share'?100*n/row.recordIds.length:n,driverRankMode==='share'?100:max,source=>openEvidence(row.name+' · '+tone+' feedback',decisionEvidence(row[key],row.recordIds,row.name,tone==='positive'?'Positive feedback':'Negative feedback'),source),
        {color:tone,accessibleLabel:'View '+format(n)+' '+tone+' feedback records for '+row.name+' · '+percent(n,row.recordIds.length,1),valueText:format(n)+' · '+percent(n,row.recordIds.length,1),subline:format(n)+' of '+format(row.recordIds.length)+' category records'}));
    }
    add(grid,panel);
  }
  add(section,grid);add(canvas,section);
}
function renderChannelMatrix(canvas) {
  const matrix=data.decisionVisuals.channelMatrix, section=el('section',undefined,'decision-section');
  add(section,el('h3','Where is negative feedback concentrated?'),
    el('p','Negative share within each category and validated touchpoint. Each cell shows the negative share and supporting count (negative / all cell records). Channel memberships can overlap. Cells with fewer than five records are shown without heat shading.','chart-note'));
  if(!matrix.rows.length){add(section,el('p','No feedback in the selected period.','empty-state'));add(canvas,section);return;}
  add(section,el('p',`${format(matrix.unknownIds.length)} of ${format(records.length)} feedback records have no validated touchpoint; retained in the Unavailable column.`,'chart-note'));
  const scroll=el('div',undefined,'decision-matrix-scroll');scroll.tabIndex=0;scroll.setAttribute('role','region');scroll.setAttribute('aria-label','Negative feedback by experience category and touchpoint; scroll horizontally for more channels');
  const table=el('table',undefined,'decision-matrix');
  add(table,el('caption','Negative feedback share by experience category and touchpoint'));
  const head=el('thead'),heading=el('tr');const first=el('th','Experience category');first.scope='col';add(heading,first);
  for(const col of matrix.columns){const th=el('th',col.name);th.scope='col';add(heading,th);}
  add(head,heading);add(table,head);
  const body=el('tbody'),extra=[];
  for(const [index,row] of matrix.rows.entries()){
    const tr=el('tr'),th=el('th',row.name);th.scope='row';add(tr,th);
    if(index>=6){tr.hidden=true;extra.push(tr);}
    for(const [i,cell] of row.cells.entries()){
      const td=el('td'),n=cell.negativeIds.length,total=cell.recordIds.length,channel=matrix.columns[i].name;
      if(!total){add(td,el('span','—','decision-cell-empty'));}
      else{
        const button=el('button',undefined,'decision-cell');button.type='button';
        button.dataset.intensity=total<5?'small':String(Math.min(total<20?2:4,Math.floor(n/total*5)));
        button.setAttribute('aria-label',`${row.name}, ${channel}: ${n} negative of ${total} feedback records, ${percent(n,total,1)}${total<5?', small sample':''}`);
        add(button,el('strong',percent(n,total,0)),el('span',`${n} / ${total}`));
        button.addEventListener('click',()=>openEvidence(row.name+' · '+channel,decisionEvidence(cell.negativeIds,cell.recordIds,row.name+' · '+channel,'Negative feedback'),button));
        add(td,button);
      }
      add(tr,td);
    }
    add(body,tr);
  }
  add(table,body);add(scroll,table);add(section,scroll);
  if(extra.length){
    const more=el('button',`Show all ${matrix.rows.length} categories`,'chart-more');more.type='button';more.setAttribute('aria-expanded','false');
    more.addEventListener('click',()=>{const show=extra[0].hidden;closeEvidence(false);for(const tr of extra)tr.hidden=!show;more.setAttribute('aria-expanded',String(show));more.textContent=show?'Show top 6 categories':`Show all ${matrix.rows.length} categories`;});
    add(section,more);
  }
  add(section,el('p','Darker shading means a higher negative share; cells with 5–19 records have restrained shading and fewer than five are unshaded. Small samples are not reliable rates. A dash means no cell evidence.','chart-note'));add(canvas,section);
}
function renderDomains(canvas) {
  renderDecisionDrivers(canvas);
  renderChannelMatrix(canvas);
  add(canvas,el('h3','Recurring experience concentration'));
  add(canvas, el('p', `Bars share a count scale based on the highest supporting count. Percentages still use all ${format(data.summary.total)} selected-period records; experience shares are not a partition of feedback.`, 'chart-note concentration-denominator'));
  const concentrationMax=Math.max(1,...concentrationGroups().flatMap(([,rows])=>rows.map(row=>row.count)));
  for (const [title, rows] of concentrationGroups()) {
    const section = el('section', undefined, 'concentration-group');
    section.dataset.kind = title === 'Established Trends' ? 'established' : 'emerging';
    add(section, el('h3', title), el('p', title === 'Established Trends' ?
      'Known patterns with current-period evidence' : 'Provisional experiences with current-period evidence', 'concentration-descriptor'));
    if (!rows.length) add(section, el('p', `No ${title} meet the recurring threshold in this period.`, 'empty-state'));
    const make = row => {
      const button = chartRow(row.name, row.count, concentrationMax,
        source => openEvidence(row.name, oneGroup(row.recordIds, currentContext() + ' · ' + title), source),
        { valueText: `${format(row.count)} records · ${percent(row.count, records.length, 1)}`, subline: 'of selected-period analyzed feedback', accessibleLabel: `View ${row.count} comments for ${row.name} · ${title}` });
      const metrics = button.querySelector('.chart-label > span:last-child');
      metrics.replaceChildren(el('span', `${format(row.count)} records`, 'concentration-count'),
        ' · ', el('strong', percent(row.count, records.length, 1), 'concentration-share'));
      button.classList.toggle('concentration-leader', row.count === rows[0]?.count);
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
  const rows=data.decisionVisuals.normalizedMovement;
  const max = Math.max(...rows.flatMap(item => [item.currentPrevalence, item.comparisonPrevalence]), 0.0001);
  const list = el('div', undefined, 'chart-list');
  for (const row of rows.slice(0, 5)) add(list, pairedRow(row, max));
  add(canvas, el('h3', 'Established experience prevalence comparisons'),
    el('p', 'Ranked by absolute change in share of analyzed feedback, in percentage points (pp). Bars use the same prevalence scale; period counts remain visible.', 'chart-note'), list);
  if(rows.length>5){
    const remainder = el('div', undefined, 'chart-list'); remainder.id = 'remainingMovement'; remainder.hidden = true;
    const more = el('button', `View all ${rows.length} established comparisons`, 'chart-more');
    more.type = 'button'; more.setAttribute('aria-expanded', 'false'); more.setAttribute('aria-controls', remainder.id);
    more.addEventListener('click', () => { closeEvidence(false);remainder.hidden = !remainder.hidden;
      more.setAttribute('aria-expanded', String(!remainder.hidden));
      if (!remainder.hidden && !remainder.dataset.loaded) { for (const row of rows.slice(5)) add(remainder, pairedRow(row, max)); remainder.dataset.loaded = 'true'; }
    });
    add(canvas, more, remainder);
  }
  add(canvas,el('p', `Current: ${dateLabel(scope.current)} · Comparison: ${dateLabel(scope.comparison)}. Each bar uses its own period’s analyzed-feedback total. A change in the share or count of feedback does not establish experience improvement or resolution.`, 'chart-note'));
}
function renderPairedRoutes(canvas) {
  const v=data.decisionVisuals, section=el('section',undefined,'decision-section');
  add(section,el('h3','Validated digital-to-assisted routes'),el('p','Explicit origin-to-destination pairs in migrated feedback. Bar lengths show share of all migrated records; a record can support more than one route. These are reported transitions, not reconstructed member journeys.','chart-note'));
  add(section,el('p',`${format(v.pairedIds.length)} of ${format(v.migratedIds.length)} migrated records have an explicit paired route.`,'chart-note'));
  if(!v.routes.length)add(section,el('p','No explicit paired route evidence in the selected period.','empty-state'));
  const list=el('div',undefined,'decision-route-list');
  for(const row of v.routes){
    const n=row.recordIds.length, name=row.origin+' → '+row.destination;
    add(list,chartRow(name,n,v.migratedIds.length,source=>openEvidence(name,decisionEvidence(row.recordIds,v.migratedIds,'validated digital-to-assisted routes','Paired route evidence'),source),
      {valueText:format(n)+' · '+percent(n,v.migratedIds.length,1),subline:format(n)+' of '+format(v.migratedIds.length)+' migrated records'}));
  }
  add(section,list);add(canvas,section);
}
function renderMigrationVisual(canvas) {
  const migration = data.migration;
  if (!migration.eligible || !migration.migrated) add(canvas, el('p', !migration.eligible ? 'No eligible digital-touchpoint evidence; rate unavailable.' : 'No validated assisted contact in this period.', 'empty-state'));
  const headline = el('div', undefined, 'migration-headline');
  const rate = el('p', undefined, 'migration-rate');
  if (migration.eligible) add(rate, el('strong', percent(migration.migrated, migration.eligible, 1)), ' moved to assisted support');
  else rate.textContent = 'Rate unavailable without eligible digital-touchpoint records';
  add(headline, rate, el('strong', `${migration.migrated} of ${migration.eligible} eligible digital-touchpoint records`));
  const track = el('div', undefined, 'chart-track migration-progress'); track.setAttribute('role', 'img');
  track.setAttribute('aria-label', `${migration.migrated} of ${migration.eligible} eligible digital-touchpoint records include validated assisted contact; ${percent(migration.migrated, migration.eligible, 1)}`);
  const fill = el('span', undefined, 'chart-fill'); fill.style.width = `${migration.eligible ? migration.migrated / migration.eligible * 100 : 0}%`; add(track, fill);
  add(headline, track, el('p', 'Share under the historical digital-touchpoint eligibility rule. See the separate friction-specific rate below. Not a percentage of all customers, members or interactions.', 'chart-note'));
  add(canvas, headline);
  migrationFrictionNote(canvas);
  migrationReviewNote(canvas);
  renderPairedRoutes(canvas);
  const panels = el('div', undefined, 'migration-panels');
  const originPanel = el('section', undefined, 'migration-analysis migration-origins');
  add(originPanel, el('h3', 'Digital-friction origins'),
    el('p', 'Where eligible digital-touchpoint signals were observed', 'migration-descriptor'),
    el('p', 'Share of eligible digital-touchpoint records', 'migration-denominator'));
  const origins = el('div', undefined, 'chart-list');
  const leadingOrigin = migration.origins.reduce((leader, row) => row.eligible > (leader?.eligible || 0) ? row : leader, null);
  for (const row of migration.origins) {
    const button = chartRow(row.name, row.eligible, migration.eligible,
      source => openEvidence(`${row.name} digital origin`, [
        { label: 'Eligible', recordIds: row.eligibleRecordIds, context: currentContext() + ' · eligible digital-touchpoint signals' },
        { label: 'Migrated', recordIds: row.migratedRecordIds, context: currentContext() + ' · validated assisted contact' }
      ], source), { valueText: `${format(row.eligible)} records · ${percent(row.eligible, migration.eligible, 1)}`,
        subline: `${row.migrated} of these records sought assisted help`,
        accessibleLabel: `View ${row.eligible} eligible ${row.name} origin records; ${row.migrated} migrated` });
    button.setAttribute('aria-description', `${percent(row.eligible, migration.eligible, 1)} of eligible digital-touchpoint records · ${row.migrated} sought assisted help`);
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
    el('p', 'Share of migrated feedback records (destinations may overlap)', 'migration-denominator'));
  const destinations = el('div', undefined, 'chart-list');
  const leadingDestination = migration.destinations.reduce((leader, row) => row.migrated > (leader?.migrated || 0) ? row : leader, null);
  for (const row of migration.destinations) {
    const button = chartRow(row.name, row.migrated, migration.migrated,
      source => openEvidence(`${row.name} assisted destination`, oneGroup(row.recordIds,
        currentContext() + ' · validated assisted contact'), source),
      { valueText: `${format(row.migrated)} records · ${percent(row.migrated, migration.migrated, 1)}`,
        subline: 'of migrated records; destinations may overlap', accessibleLabel: `View ${row.migrated} migrated comments with ${row.name} destination` });
    button.classList.toggle('migration-leader', row === leadingDestination);
    const metrics = button.querySelector('.chart-label > span:last-child');
    metrics.replaceChildren(el('span', `${format(row.migrated)} records`), ' · ', el('strong', percent(row.migrated, migration.migrated, 1)));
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
      button.setAttribute('aria-label', `View ${phrase.count} supporting comments for ${phrase.phrase} within ${theme.name}`);
      button.addEventListener('click', () => openEvidence(`“${phrase.phrase}”`, oneGroup(phrase.recordIds,
        `${currentContext()} · validated wording or normalized variants within ${theme.name}`), button));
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
  add(canvas, el('p', 'Repeated language concepts derived from exact evidence within Established and Emerging experiences. Each phrase needs three distinct selected-period comments; counts may overlap.', 'chart-note'));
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
      
      
      note(`${percent(data.summary.sentiment.Negative,total,1)} of feedback is negative, and ${percent(data.summary.sentiment.Positive,total,1)} is positive. High-effort and high-priority feedback identify separate areas to investigate.`);
      add(section, el('p', 'Sentiment, effort, and priority are separate dimensions and may overlap within a record.', 'visual-context'));
      for (const [field, value] of measures) {
        const label = `${value} ${field}`;
        evidence(`View ${label.toLowerCase()} feedback`, label,
          oneGroup(records.filter(row => row[field] === value).map(row => row.id), currentContext() + ` · ${field} classification`));
      }
      break;
    }
    case 'domains': {
      const negative=data.decisionVisuals.negativeDrivers[0],positive=data.decisionVisuals.positiveDrivers[0];
      note([negative&&`${negative.name} has the most negative feedback (${format(negative.negativeIds.length)} records).`,positive&&`${positive.name} has the most positive feedback (${format(positive.positiveIds.length)} records).`].filter(Boolean).join(' ')||'No classified sentiment evidence in the selected period.');
      add(section,el('p','Rankings reflect feedback volume, not member-level satisfaction or causation.','visual-context'));
      break;
    }
    case 'movement': {
      if (!data.comparisonAvailable) {
        note(scope.comparison ? 'No comparison data available. Select two periods containing feedback.' : 'Comparison is off. Compare with the previous period to see changes.');
        if(!scope.comparison){const compare=el('button',scope.current?'Compare previous period':'Compare latest 90 days','evidence-action');compare.type='button';compare.addEventListener('click',()=>document.getElementById('quickCompare').click());add(actions,compare);}
        break;
      }
      const leader=data.decisionVisuals.normalizedMovement[0];
      if(leader){
        const delta=`${leader.shareChange>0?'+':''}${leader.shareChange.toFixed(2)} pp`;
        note(`${leader.name} moved from ${format(leader.comparisonCount)} to ${format(leader.currentCount)} supporting records, with the largest absolute shift in feedback share (${delta}). This is an observation to investigate, not a performance verdict.`);
        evidence(`Compare ${leader.name} feedback`,leader.name,movementGroups(leader));
      } else note('No established experience evidence is available in either period.');
      break;
    }
    case 'migration': {
      const { eligible, origins, destinations } = data.migration;
      note(eligible ? 'The transition rate shows how often eligible digital-touchpoint feedback includes validated assisted contact.' :
        'No eligible digital-touchpoint records were observed in the selected period. A transition rate is unavailable.');
      if (eligible) evidence('View eligible and assisted evidence', title, [
        { label: 'Eligible', recordIds: origins.flatMap(row => row.eligibleRecordIds), context: currentContext() + ' · eligible digital-touchpoint signals' },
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
        oneGroup(phrase.recordIds, `${currentContext()} · validated wording or normalized variants within ${theme.name}`));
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
function showDateControls(open) {
  dateControls.hidden = !open;
}
const workspaceViews = new Map([...document.querySelectorAll('[data-workspace-view]')].map(view => [view.dataset.workspaceView, view]));
const legacyWorkspaces = { summaryHeading:'executive-summary', visualHeading:'visual-intelligence', intelligenceHeading:'experience-intelligence', journeySectionHeading:'journey-mapping', feedbackHeading:'detailed-feedback', aboutHeading:'about' };
let activeWorkspace = null;
let strategicMounted = false;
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
function renderStrategicScope() {
  const target=document.getElementById('strategicScopeNotice');
  target.replaceChildren();
  if(!strategic)return;
  const section=el('section',undefined,'strategic-scope-notice');
  add(section,el('h3','Evidence scope'),el('p',`Strategic planning uses the reconciled whole-dataset receipt: ${format(fixture.records.length)} feedback records · ${dateLabel(null)}. Planning drafts and released revisions remain bound to this receipt.`));
  if(scope.current){
    add(section,el('p',`Other analytics: ${dateLabel(scope.current)} · ${format(data.summary.total)} selected records${scope.comparison?' · comparison '+dateLabel(scope.comparison):''}. Those filters do not redefine strategic opportunities or change planning decisions.`));
    const align=el('button','Align other workspaces to All Data','chart-more');align.type='button';
    align.addEventListener('click',()=>{
      document.getElementById('periodPreset').value='all';document.getElementById('compareEnabled').checked=false;
      configureDates();scope={current:null,comparison:null};refreshPeriod();
      document.getElementById('strategicWorkspaceHeading').focus();
    });
    add(section,align);
  } else add(section,el('p','Other analytics are also set to All Data. Strategic evidence remains fixed; no comparison is used.'));
  add(target,section);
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
  const showReporting = key !== 'about' && key !== 'strategic-intelligence';
  if(key==='strategic-intelligence'&&!strategicMounted) {
    strategicMounted=true;
    const target=document.getElementById('strategicWorkspaceHost');
    if(strategic && root.mountStrategicWorkspace) root.mountStrategicWorkspace(target,snapshot,strategic,{publicDemo,reviewExport});
    else target.textContent='Reconciled Strategic Intelligence evidence unavailable.';
  }
  if(key==='strategic-intelligence')renderStrategicScope();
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
  if (!link) return;
  event.preventDefault();
  if (event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) navigateWorkspace(link.dataset.workspace);
});
function restoreWorkspace() {
  const route = workspaceRouteFromHash();
  if (document.getElementById('resultsExperience').hidden) {
    if (route) document.getElementById('loadDemoButton').click();
  } else restoreWorkspaceRoute(route || 'executive-summary');
}

for (const event of ['hashchange','popstate']) root.addEventListener(event, () => {if(host.isConnected) restoreWorkspace();}, {signal:lifetime.signal});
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
  syncReportingToolbar();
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
  document.getElementById('reportStatus').textContent = institutional ? 'Use Reviewed report delivery below the workspace to export an approved copy.' : '';

  const activeVisual = document.querySelector('[data-visual][aria-pressed="true"]')?.dataset.visual || 'sentiment';
  data = presentation.project(fixture, languageConfig, scope); records = data.records;
  if(activeWorkspace==='strategic-intelligence')renderStrategicScope();
  document.getElementById('downloadReportButton').disabled = !data.summary.total || institutional && !reviewExport;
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
  const datedCount = sourceDateCoverage.datedRecordCount;
  const missingOrInvalid = sourceDateCoverage.undatedRecordCount;
  const dateCoverage = missingOrInvalid
    ? `${format(datedCount)} of ${format(fixture.records.length)} feedback records have valid dates. ${format(missingOrInvalid)} ${missingOrInvalid === 1 ? 'record has a missing or invalid date and is' : 'records have missing or invalid dates and are'} excluded from dated periods.`
    : `All ${format(fixture.records.length)} feedback records have valid dates; source coverage ${fixture.meta.startDate} to ${fixture.meta.endDate}.`;
  const comparisonStatus = scope.comparison
    ? `${format(data.periodTotals.comparison)} comparison records (${dateLabel(scope.comparison)}).`
    : 'Comparison is off.';
  document.getElementById('dateStatus').textContent =
    `${format(records.length)} ${records.length === 1 ? 'record' : 'records'} in the selected period · ${dateCoverage} ${comparisonStatus}`;
}
const calendarRanges = {};
function addCalendarOptions() {
  const select = document.getElementById('periodPreset');
  const custom = [...select.options].find(option=>option.value==='custom');
  if (!fixture.meta.startDate) {
    for (const option of select.options) option.disabled = option.value !== 'all';
    return;
  }
  const month = new Date(fixture.meta.startDate.slice(0,7)+'-01T00:00:00Z');
  while(month.toISOString().slice(0,10)<=fixture.meta.endDate) {
    const start=month.toISOString().slice(0,10), next=new Date(month);
    next.setUTCMonth(next.getUTCMonth()+1);
    const end=new Date(next.getTime()-86400000).toISOString().slice(0,10);
    const key='month-'+start.slice(0,7);
    calendarRanges[key]=[start,end];
    const label=new Intl.DateTimeFormat('en-US',{month:'long',year:'numeric',timeZone:'UTC'}).format(month);
    select.insertBefore(new Option(label,key), custom);
    month.setUTCMonth(month.getUTCMonth()+1);
  }
  const comparisonSelect = document.getElementById('comparisonPreset');
  const comparisonCustom = [...comparisonSelect.options].find(option=>option.value==='custom');
  const lastYear = Number(fixture.meta.endDate.slice(0,4));
  for(let year=Number(fixture.meta.startDate.slice(0,4));year<=lastYear;year++) {
    for (let quarter=1; quarter<=4; quarter++) {
      const start = new Date(Date.UTC(year,(quarter-1)*3,1)).toISOString().slice(0,10);
      const end = new Date(Date.UTC(year,quarter*3,0)).toISOString().slice(0,10);
      const quarterKey = year===lastYear ? 'q'+quarter : 'quarter-'+year+'-'+quarter;
      calendarRanges[quarterKey] = [start,end];
      const label = ['Jan–Mar','Apr–Jun','Jul–Sep','Oct–Dec'][quarter-1]+' '+year;
      select.insertBefore(new Option(label,quarterKey),custom);
      comparisonSelect.insertBefore(new Option(label,quarterKey),comparisonCustom);
    }
    const key='year-'+year;
    calendarRanges[key]=[year+'-01-01',year+'-12-31'];
    select.insertBefore(new Option('Calendar '+year,key),custom);
  }
}
addCalendarOptions();
const periodMore = document.getElementById('periodMore');
const quickCompare = document.getElementById('quickCompare');
const quickPeriodButtons = [...document.querySelectorAll('[data-quick-period]')];
const samePeriod = (a,b) => !!a && !!b && a[0] === b[0] && a[1] === b[1];
function reportingRanges() {
  return { '30': latestWindow(30), '90': latestWindow(90), ...calendarRanges };
}
function activePeriodPreset() {
  if (!scope.current) return 'all';
  const ranges = reportingRanges();
  return ['30','90',...Object.keys(calendarRanges)].find(key=>samePeriod(ranges[key],scope.current)) || 'custom';
}
function syncReportingToolbar() {
  const active = activePeriodPreset();
  for (const button of quickPeriodButtons) {
    button.setAttribute('aria-pressed',String(button.dataset.quickPeriod===active));
    button.disabled = button.dataset.quickPeriod!=='all' && !fixture.meta.startDate;
  }
  periodMore.value = ['all','30','90','custom'].includes(active) ? '' : active;
  periodMore.disabled = !fixture.meta.startDate;
  quickCompare.disabled = !fixture.meta.startDate;
  quickCompare.setAttribute('aria-pressed',String(Boolean(scope.comparison)));
  quickCompare.textContent = scope.current ? (scope.comparison ? 'Comparison on' : 'Compare previous') : 'Compare 90 days';
  quickCompare.setAttribute('aria-label',scope.current ? (scope.comparison ? 'Turn comparison off' : 'Compare previous equal-length period') : 'Compare latest 90 days with previous period');
}
function restorePeriodDraft() {
  const preset = activePeriodPreset();
  document.getElementById('periodPreset').value = preset;
  if (scope.current) {
    [document.getElementById('currentStart').value,document.getElementById('currentEnd').value]=scope.current;
  }
  document.getElementById('compareEnabled').checked = Boolean(scope.comparison);
  const comparisonPreset = !scope.comparison || samePeriod(scope.comparison,presentation.previous(scope.current)) ? 'previous' : 'custom';
  document.getElementById('comparisonPreset').value = comparisonPreset;
  if (scope.comparison) {
    [document.getElementById('comparisonStart').value,document.getElementById('comparisonEnd').value]=scope.comparison;
  }
  configureDates();
}
function commitReportingScope(next) {
  const error = document.getElementById('dateError');
  try { presentation.validateScope(next); }
  catch (failure) {
    error.textContent=failure.message; error.hidden=false;
    showDateControls(true); syncReportingToolbar(); return false;
  }
  scope=next; error.hidden=true;
  restorePeriodDraft(); showDateControls(false); refreshPeriod();
  return true;
}
function selectQuickPeriod(key) {
  const current=key==='all' ? null : reportingRanges()[key];
  if (key!=='all' && !current) return;
  commitReportingScope({current,comparison:current&&scope.comparison ? presentation.previous(current) : null});
}
function openPeriodEditor(custom) {
  restorePeriodDraft();
  if (custom) {
    document.getElementById('periodPreset').value='custom';
    configureDates();
  }
  document.getElementById('dateError').hidden=true;
  showDateControls(true);
  syncReportingToolbar();
  document.getElementById(custom?'currentStart':'periodPreset').focus();
}
// Calendar and quarter choices are directly applicable; only custom editing opens the form.
for(const option of document.getElementById('periodPreset').options) {
  if(calendarRanges[option.value])periodMore.insertBefore(new Option(option.textContent,option.value),[...periodMore.options].find(o=>o.value==='custom'));
}
for(const button of quickPeriodButtons)button.addEventListener('click',()=>selectQuickPeriod(button.dataset.quickPeriod));
periodMore.addEventListener('change',()=>{
  const choice=periodMore.value;
  if(choice==='custom'||choice==='advanced')openPeriodEditor(choice==='custom');
  else if(calendarRanges[choice])selectQuickPeriod(choice);
  else syncReportingToolbar();
});
quickCompare.addEventListener('click',()=>{
  if(scope.comparison)commitReportingScope({current:scope.current,comparison:null});
  else {
    const current=scope.current||latestWindow(90);
    if(current)commitReportingScope({current,comparison:presentation.previous(current)});
  }
});
document.getElementById('cancelDates').addEventListener('click',()=>{
  restorePeriodDraft();document.getElementById('dateError').hidden=true;
  showDateControls(false);syncReportingToolbar();periodMore.focus();
});
function configureDates() {
  const preset = document.getElementById('periodPreset').value;
  const start = document.getElementById('currentStart'), end = document.getElementById('currentEnd');
  start.disabled = end.disabled = preset !== 'custom';
  const ranges = { '30': latestWindow(30), '90': latestWindow(90), ...calendarRanges };
  if (preset === 'all') [start.value, end.value] = [fixture.meta.startDate, fixture.meta.endDate];
  else if (ranges[preset]) [start.value, end.value] = ranges[preset];
  const enabled = document.getElementById('compareEnabled'); enabled.disabled = preset === 'all';
  if (enabled.disabled) enabled.checked = false;
  const comparisonPreset = document.getElementById('comparisonPreset'); comparisonPreset.disabled = !enabled.checked;
  const cs = document.getElementById('comparisonStart'), ce = document.getElementById('comparisonEnd');
  cs.disabled = ce.disabled = !enabled.checked || comparisonPreset.value !== 'custom';
  if (enabled.checked && comparisonPreset.value !== 'custom') {
    try { [cs.value, ce.value] = ranges[comparisonPreset.value] || presentation.previous([start.value, end.value]); } catch { /* Validation on Apply keeps existing results intact. */ }
  }
}
for (const id of ['periodPreset', 'compareEnabled', 'comparisonPreset', 'currentStart', 'currentEnd']) document.getElementById(id).addEventListener('change', configureDates);
document.getElementById('periodForm').addEventListener('submit', event => {
  event.preventDefault();
  const next = { current: document.getElementById('periodPreset').value === 'all' ? null : [document.getElementById('currentStart').value, document.getElementById('currentEnd').value],
    comparison: document.getElementById('compareEnabled').checked ? [document.getElementById('comparisonStart').value, document.getElementById('comparisonEnd').value] : null };
  if(commitReportingScope(next))periodMore.focus();
});
document.getElementById('periodPreset').value = 'all';
document.getElementById('compareEnabled').checked = false;
configureDates(); refreshPeriod(); setVisuals(); installToggles();
feedbackForm.addEventListener('submit', event => event.preventDefault());
feedbackSearch.addEventListener('input', resetFeedbackPage);
for(const button of feedbackForm.querySelectorAll('[data-quick-feedback]'))button.addEventListener('click',()=>{const [field,value]=button.dataset.quickFeedback.split(':');const select=feedbackFilters.find(s=>s.dataset.feedbackField===field);if(select&&Array.from(select.options).some(o=>o.value===value)){select.value=select.value===value?'':value;resetFeedbackPage();}});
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
document.getElementById('moreEvidence').addEventListener('click', () => {
  const list = document.getElementById('evidenceList');
  const previous = list.children.length;
  showEvidenceBatch();
  const firstNew = list.children[previous];
  if (firstNew) { firstNew.tabIndex = -1; firstNew.focus(); }
});
document.getElementById('closeEvidence').addEventListener('click', () => closeEvidence());
document.getElementById('evidencePanel').addEventListener('keydown', event => {
  if (event.key === 'Escape' && !event.defaultPrevented) { event.preventDefault(); closeEvidence(); }
});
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
  monthlyMetric = 0;
  scope = defaultScope();
  document.getElementById('periodPreset').value = 'all';
  document.getElementById('compareEnabled').checked = false;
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
  resultsExperience.hidden = false;
  startExperience.hidden = true;
  activateWorkspace('executive-summary');
});

// Reuse the local PDF renderer; read the applied period, never unsubmitted date inputs.
document.getElementById('downloadReportButton').addEventListener('click', () => {
  if (institutional) {
    reviewExport?.({ kind: 'executive', scope: { current: scope.current && [...scope.current], comparison: scope.comparison && [...scope.comparison] } });
    return;
  }
  const button = document.getElementById('downloadReportButton');
  const status = document.getElementById('reportStatus');
  button.disabled = true;
  try {
    const provenance = journeyModel.project(journeyFixture, scope.current);
    const generatedName = document.querySelector('#generatedJourneyMap:not([hidden])') ? document.querySelector('#journeyDisplay h4')?.textContent : null;
    let strategicReference = null;
    if(strategic && root.STRATEGIC_INTELLIGENCE) { try { strategicReference=root.STRATEGIC_INTELLIGENCE.build(snapshot,strategic); } catch { /* Do not substitute unreconciled strategic evidence. */ } }
    const model = window.FeedbackDemoReport.build(data, {
      strategicReference,
      currentLabel: document.getElementById('activePeriod').textContent,
      comparison: scope.comparison ? presentation.project(fixture, languageConfig, {current:scope.comparison,comparison:null}) : null,
      journeys: data.journeys.filter(row => row.name === generatedName).map(row => ({ painPoint:row.name,name:row.title,recordIds:[...new Set(row.stages.flatMap(stage=>stage.recordIds))],stages:row.stages.map(stage=>({stageLabel:stage.label,recordIds:stage.recordIds,effort:{High:stage.highEffort},priority:{High:stage.highPriority}})) })),
      journeysV2: window.DemoJourneyPreview?.reportJourneys(document.getElementById('painPointJourneyOutput')) || [],
      journeyRecords: provenance.records,
      coverage: root.TimeIntelligence.bounds(fixture.records)
    });
    const pdf = window.ExecutiveReportPdf.renderExecutiveReportPdf(model,{brief:document.getElementById("reportFormat").value==="brief"});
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

// The authorized host supplies data only after review; history restores only a route.
if (!publicDemo || workspaceRouteFromHash()) document.getElementById('loadDemoButton').click();

  };
})(globalThis);
