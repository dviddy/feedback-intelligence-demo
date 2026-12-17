/* Human-authored illustrative context and decisions adopted for this reconstruction. */
(() => {
  const context = {
    revision: 'JHCU v1',
    institution: 'Juniper Harbor Credit Union',
    provenance: 'Fictional context and simulated decisions from the approved PD.5.0B design and the PD.5.2R.3A owner brief.',
    priorities: 'Restore safe account access, set clearer expectations when assistance is pending, and preserve staff capacity for complex issues.',
    constraints: 'One digital release slot, limited callback analysis capacity, and security and disclosure requirements for recovery messages.',
  };

  const evidenceReceipt = {
    id: 'JHCU-Q3-2026 v1',
    current: Object.freeze(['2026-07-03', '2026-09-30']),
    comparison: Object.freeze(['2026-04-04', '2026-07-02']),
    feedbackRevision: 'b8450068e474f158361315f5b76450f78b965ec1',
    journeyNamespace: 'journey.v2',
    journeySchema: 2,
    journeyVersion: '2026.3',
    journeyProjectionVersion: 1,
    metricVersion: 1,
    ruleVersion: 1,
  };

  const date = '2026-10-16';
  const authority = { actor: 'Fictional COO', authority: 'Simulated human leadership', date };
  const decision = (initiative, disposition, status, rationale, window = null) => ({
    ...authority, initiative, disposition, status, rationale, window,
    evidenceRevision: evidenceReceipt.id, contextRevision: context.revision,
  });

  const cases = [
    {
      id: 'sign-in', label: 'Sign-in recovery', title: 'Give members a clearer next step after a rejected sign-in',
      family: 'Reduce member effort', experience: 'Login Failure', rule: 'login.authentication-recovery-guidance',
      qualificationRule: 'login.browser-specific-rejection',
      next: 'Test clearer recovery instructions. Continue investigating the rejection cause.',
      impact: 'A reported guidance gap shows where a member struggled to recover access.',
      assessment: 'A controlled usability study fits the goal of safe account access and can use existing design and test capacity.',
      investigation: 'Additional investigation required',
      question: 'Digital Banking and Identity and Access Management will review authentication logs and reproduce the same sign-in flow across browser versions. The cause remains open.',
      initiative: {
        revision: 'INIT-ACCESS-01 v1', title: 'Verified sign-in recovery guidance pilot', owner: 'Digital Banking',
        scope: 'Compare current wording with a clearer, security-reviewed next step in a controlled usability study.',
        alternatives: 'Keep current wording pending the study.',
        constraints: 'Use existing design and testing allocation. Information Security concurrence applies. Approve recovery wording before any member-facing exposure.',
        gate: 'Review pilot findings before deciding on a wider rollout.',
      },
      decision: decision('INIT-ACCESS-01 v1', 'approved-scheduled', 'Pilot approved',
        'Leadership approved a controlled test of guidance while investigation of the underlying rejection continues.',
        ['2027-01-11', '2027-02-05']),
      measure: {
        title: 'Participants who identify the approved next step', owner: 'Digital Banking',
        provenance: 'The simulated pilot approval includes the controlled comparison procedure. The outcome measure is a proposed definition.',
        numerator: 'Eligible participants who correctly identify the approved next step in their assigned scenario.',
        denominator: 'Eligible participants who complete the assigned scenario, reported by variant.',
        source: 'Study responses collected under the same scenario and eligibility rules for each variant.',
        baseline: 'Unavailable. Collect a comparable control baseline during the study.',
        target: 'Pending review of the comparable baseline.',
        review: 'Review at pilot close before making a rollout decision.',
      },
    },
    {
      id: 'callback', label: 'Callback expectations', title: 'Explain what to expect after requesting a callback',
      family: 'Improve member understanding', experience: 'Service Wait Time', rule: 'service.callback-status',
      next: 'Confirm event coverage and analyst capacity before scheduling the review.',
      impact: 'Two kinds of records matter for interpreting open callback status: the original request and any later eligible completion.',
      assessment: 'The pending-status question fits the service expectations goal. A diagnostic review is feasible within available analyst capacity once access is confirmed.',
      investigation: 'Additional investigation required',
      question: 'Workforce Management will reconcile requests, documented promised windows and eligible completions. Coverage is unknown until the sources are reviewed.',
      initiative: {
        revision: 'INIT-CALLBACK-01 v1', title: 'Callback status and event coverage review', owner: 'Contact Center Operations',
        scope: 'Reconcile eligibility and event coverage, then prepare a recommendation for the next decision.',
        alternatives: 'Assess status copy and platform options after the diagnostic.',
        constraints: 'Use existing analyst capacity. Workforce Management must confirm source access and capacity before scheduling.',
        gate: 'Leadership considers any copy or platform change after the diagnostic deliverable is reviewed.',
      },
      decision: decision('INIT-CALLBACK-01 v1', 'approved-unscheduled', 'Review approved · unscheduled',
        'Leadership approved the diagnostic scope. Scheduling awaits source access and analyst capacity.'),
      measure: {
        title: 'Callbacks fulfilled within the documented promised window', owner: 'Workforce Management',
        provenance: 'Candidate measure for the approved diagnostic. The approved deliverable is an eligibility and coverage assessment.',
        numerator: 'Eligible evaluable requests fulfilled within their documented promised window.',
        denominator: 'Eligible requests with an elapsed, documented promised window and evaluable status.',
        source: 'Reconcile request, promised-window and completion records. Disclose missing windows and unevaluable statuses separately.',
        baseline: 'Unavailable. Establish source coverage and comparability through the diagnostic.',
        target: 'Pending diagnostic findings.',
        review: 'Review definition viability with the coverage assessment.',
      },
    },
    {
      id: 'card', label: 'Assisted card recovery', title: 'Confirm whether the original card works after assisted recovery',
      family: 'Improve service reliability and recovery', experience: 'Card Decline', rule: 'card.original-card-confirmation',
      contextEvidence: [
        { id: 'JDEMO2-card-decline-cash-original-unverified-2', role: 'Purchase completed using cash' },
        { id: 'JDEMO2-card-decline-moved-to-phone-4', role: 'Contrasting case · original card worked' },
      ],
      next: 'Resolve processor access and disclosure requirements before reconsideration.',
      impact: 'Members can complete a purchase by another method while the usability of the original card stays unknown.',
      assessment: 'Confirming card status fits the recovery objective. Feasibility depends on authorized processor information and permitted disclosures.',
      investigation: 'Additional investigation required',
      question: 'Card Services will verify authorized processor access, original-card status coverage, and language permitted by disclosure rules.',
      initiative: {
        revision: 'INIT-CARD-01 v1', title: 'Original-card status confirmation design', owner: 'Card Services',
        scope: 'Compare an agent confirmation step with a permitted processor status message.',
        alternatives: 'Retain the current process while reviewing authorized status access and permitted messaging.',
        constraints: 'Processor access and disclosure review are required for reconsideration.',
        gate: 'The fictional COO revisits the proposal after Card Services resolves the review requirements.',
      },
      decision: decision('INIT-CARD-01 v1', 'deferred', 'Deferred',
        'Leadership deferred the proposal pending authorized processor access and a review of what Card Services may disclose.'),
      measure: {
        title: 'Assisted cases with explicitly confirmed original-card status', owner: 'Card Services',
        provenance: 'Candidate definition attached to the deferred proposal. Measurement procedure awaits review.',
        numerator: 'Eligible assisted cases with original-card status explicitly confirmed.',
        denominator: 'Eligible assisted cases with observable original-card status.',
        source: 'Validate processor access and authorized case records. Report cases with unobservable status separately.',
        baseline: 'Unavailable. Requires authorized status data and a coverage check.',
        target: 'Pending reconsideration of the deferred proposal.',
        review: 'Review viability after access and disclosure requirements are resolved.',
      },
    },
  ];

  const roadmap = {
    ...authority, revision: 'JHCU-ROADMAP v1', approved: true,
    approvedInitiatives: ['INIT-ACCESS-01 v1', 'INIT-CALLBACK-01 v1'],
    evidenceRevision: evidenceReceipt.id, contextRevision: context.revision,
    quarter: ['2027-01-01', '2027-04-01'],
  };

  window.STRATEGIC_SCENARIO = { context, evidenceReceipt, cases, roadmap };
})();
