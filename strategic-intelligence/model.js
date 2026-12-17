/* Read-only adapter over the public fixture presentation contracts. */
(() => {
  const day = 86400000;
  const utc = date => Date.parse(date + 'T00:00:00Z');
  const validDate = date => /^\d{4}-\d{2}-\d{2}$/.test(date) && Number.isFinite(utc(date))
    && new Date(utc(date)).toISOString().startsWith(date + 'T');

  function projectRoadmap(scenario) {
    const { roadmap, evidenceReceipt, context, cases } = scenario;
    const boundAuthority = decision => decision.authority === 'Simulated human leadership' && decision.actor
      && validDate(decision.date) && decision.evidenceRevision === evidenceReceipt.id
      && decision.contextRevision === context.revision;
    const released = roadmap.approved === true && boundAuthority(roadmap);
    const [from, until] = roadmap.quarter;
    if (!validDate(from) || !validDate(until) || from >= until) throw new Error('Invalid roadmap calendar');
    const totalDays = (utc(until) - utc(from)) / day;
    const scheduled = [];
    const unscheduled = [];
    for (const item of cases) {
      const { initiative, decision } = item;
      if (!released || !boundAuthority(decision) || !roadmap.approvedInitiatives.includes(initiative.revision)
        || decision.initiative !== initiative.revision || decision.date > roadmap.date) continue;
      if (decision.disposition === 'approved-unscheduled' && decision.window === null) unscheduled.push(item);
      if (decision.disposition === 'approved-scheduled' && Array.isArray(decision.window) && decision.window.length === 2) {
        const [start, end] = decision.window;
        if (validDate(start) && validDate(end) && from <= start && start <= end && end < until) {
          scheduled.push({
            item, start, end, offset: (utc(start) - utc(from)) / day,
            days: (utc(end) - utc(start)) / day + 1,
          });
        }
      }
    }
    const months = [];
    for (const cursor = new Date(utc(from)); cursor.getTime() < utc(until);) {
      const start = cursor.getTime();
      cursor.setUTCMonth(cursor.getUTCMonth() + 1, 1);
      months.push({
        date: new Date(start).toISOString().slice(0, 10),
        days: (Math.min(cursor.getTime(), utc(until)) - start) / day,
      });
    }
    return {
      released, scheduled, unscheduled, totalDays, months,
      deferred: cases.filter(({ initiative, decision }) => boundAuthority(decision)
        && initiative.revision === decision.initiative && decision.disposition === 'deferred'),
    };
  }

  function freeze(value) {
    if (value && typeof value === 'object') {
      Object.values(value).forEach(freeze);
      Object.freeze(value);
    }
    return value;
  }

  function build() {
    const scenario = window.STRATEGIC_SCENARIO;
    const { evidenceReceipt: receipt } = scenario;
    const feedback = window.FEEDBACK_DEMO_DATA;
    const fixture = window.FEEDBACK_JOURNEY_PROVENANCE_V2;
    if (feedback?.meta?.synthetic !== true || fixture?.provenance?.kind !== 'authoredSynthetic'
      || fixture.datasetNamespace !== receipt.journeyNamespace || fixture.schemaVersion !== receipt.journeySchema
      || fixture.fixtureVersion !== receipt.journeyVersion) throw new Error('Expected bundled synthetic sources');

    const presentation = window.FEEDBACK_DEMO_PRESENTATION;
    const current = presentation.project(feedback, window.FEEDBACK_RECURRING_LANGUAGE, {
      current: receipt.current, comparison: receipt.comparison,
    });
    const comparison = presentation.project(feedback, window.FEEDBACK_RECURRING_LANGUAGE, { current: receipt.comparison });
    const feedbackById = new Map(feedback.records.map(row => [row.id, row]));
    function feedbackContext() {
      const movement = current.movement.find(row => row.id === 'demo-login-failure');
      if (!movement) return null;
      return {
        ...movement,
        datasetNamespace: 'feedback.demo',
        currentDenominatorIds: current.records.map(row => row.id),
        comparisonDenominatorIds: comparison.records.map(row => row.id),
        currentComments: movement.currentRecordIds.map(id => feedbackById.get(id)),
        comparisonComments: movement.comparisonRecordIds.map(id => feedbackById.get(id)),
      };
    }

    const [startDate, endDate] = receipt.current;
    const projection = window.FEEDBACK_JOURNEY_MODEL_V2.project(fixture, { period: { startDate, endDate } });
    const metrics = window.FEEDBACK_JOURNEY_METRICS_V2.measure(projection);
    const evaluation = window.FEEDBACK_JOURNEY_IMPROVEMENT_V2.evaluate(projection, metrics);
    if (projection.projectionVersion !== receipt.journeyProjectionVersion || metrics.metricVersion !== receipt.metricVersion
      || evaluation.ruleVersion !== receipt.ruleVersion) throw new Error('Unexpected evidence contract version');
    const qualified = new Map(evaluation.opportunities.map(row => [row.id, row]));
    const withheld = new Map(evaluation.withheld.map(row => [row.id, row]));
    const records = new Map(projection.evidenceRecords.map(row => [row.recordId, row]));
    const cases = scenario.cases.map(item => {
      const analysis = qualified.get(item.rule);
      const analysisWithheld = withheld.get(item.rule);
      const journey = projection.journeys.find(row => row.definition.journeyId === (analysis ?? analysisWithheld)?.journeyId);
      const eligibleRecords = new Set(journey?.evidence.membership.eligible.evidenceRecordIds);
      const contextEvidence = (item.contextEvidence ?? []).map(({ id, role }) => {
        const source = records.get(id);
        if (!source || !eligibleRecords.has(id)) return { recordId: id, role, unavailable: true };
        const episode = journey.episodes.find(row => row.episodeId === source.episodeId);
        return { ...source, role, effectiveCutoff: episode.effectiveCutoff };
      });
      return {
        ...item, analysis, analysisWithheld, contextEvidence,
        competingExplanation: withheld.get(item.qualificationRule),
        feedback: item.id === 'sign-in' ? feedbackContext() : null,
      };
    });

    return freeze(JSON.parse(JSON.stringify({
      ...scenario, cases, plan: projectRoadmap(scenario), limitations: evaluation.limitations,
      counts: current.periodTotals, journeyCutoff: projection.effectiveCutoff,
    })));
  }

  window.STRATEGIC_INTELLIGENCE = { build, projectRoadmap };
})();
