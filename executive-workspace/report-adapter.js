/* Format existing public projections for the shared local PDF renderer; no analysis or classification. */
(function (root) {
  const percent = new Intl.NumberFormat('en-US', { style: 'percent', maximumFractionDigits: 1 });
  const decimal = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 });
  const currency = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
  const scenarioAmount = (amount, format) => amount > 0 && amount < 0.005
    ? `<${format.format(0.01)}` : format.format(amount);
  const count = metric => metric.availability === 'available' ? decimal.format(metric.value) : 'Unavailable';
  function ratio(metric, units) {
    const { numerator, denominator } = metric.membership;
    return metric.availability === 'available'
      ? `${percent.format(metric.value)} (${numerator.memberIds.length} of ${denominator.memberIds.length} ${units})`
      : 'Unavailable';
  }

  function journeySection({ journey, period, opportunity, scenario }, institutional) {
    const { population, outcomes, assistance, attempts, channelChanges, timeToResolution } = journey;
    const outcomeSummary = (label, dimension, value) => {
      const total=population.episodes.value, known=dimension.knownCount.value;
      const confirmed=dimension.buckets[value].count.value;
      return `${label}: ${confirmed} of ${total} selected journeys confirmed; ${known} of ${total} outcomes known, ${total-known} not known. Known-only share: ${ratio(dimension.buckets[value].share, 'known outcomes')}.`;
    };
    const stages = journey.stages.map(stage => {
      const metric = stage.sentimentIndex;
      const index = metric.availability !== 'available' ? 'Unavailable'
        : `${decimal.format(metric.value)}${metric.displayQualification.status === 'qualified' ? '' : ' (limited evidence)'}`;
      return `${stage.referenceStage.name}: ${index} (n = ${metric.coverage.validCount}; ${metric.coverage.missingCount} missing)`;
    });
    const friction = [
      ['High effort', journey.frictionRankings.highEffortCount, stage => stage.highEffortShare],
      ['Negative sentiment', journey.frictionRankings.negativeSentimentCount, stage => stage.sentiment.buckets.negative.share],
    ].map(([label, rankings, metricFor]) => {
      const leaders = rankings.filter(row => row.rank === 1);
      if (!leaders.length) return `${label}: Unavailable`;
      if (leaders[0].metric.value === 0) return `${label}: No observations at a reference stage`;
      const details = leaders.map(({ stageId }) => {
        const stage = journey.stages.find(row => row.referenceStage.stageId === stageId);
        return `${stage.referenceStage.name} ${ratio(metricFor(stage), 'classified interactions')}`;
      });
      return `${label}${leaders.length > 1 ? ' (tie)' : ''}: ${details.join('; ')}`;
    });
    const notable = journey.outcomeIntersections.objectiveAchievedIssueUnresolved;
    if (notable.availability === 'available' && notable.value > 0) {
      friction.push(`Objective achieved while issue remained unresolved: ${count(notable)} of ${count(population.episodes)} journeys.`);
    }
    const capture = metric => `${metric.coverage.capture.complete.count} of ${count(population.episodes)} journeys with complete capture`;
    const median = timeToResolution.median;
    const { timedResolvedEpisodeCount, knownResolvedEpisodeCount } = median.coverage;
    const operations = [
      `Journeys with recorded assistance: ${count(assistance.assistedEpisodes)}; distinct contacts: ${count(assistance.distinctContacts)}; additional contacts: ${count(assistance.additionalContacts)}. Contact coverage: ${capture(assistance.assistedEpisodes)}.`,
      `Recorded repeat attempts: ${count(attempts.repeated)}. ${attempts.repeated.unavailabilityReason === 'unsupported' ? 'Attempt tracking does not apply.' : `Attempt coverage: ${capture(attempts.repeated)}.`}`,
      `Recorded channel changes: ${count(channelChanges.count)}; ${channelChanges.count.coverage.knownAdjacentPairs} eligible adjacent interaction pairs.`,
      `Median elapsed resolution time: ${median.availability === 'available' ? `${decimal.format(median.value / 60000)} min` : 'Unavailable'} (${timedResolvedEpisodeCount} of ${knownResolvedEpisodeCount} resolved journeys with usable timestamps). Elapsed time uses the recorded journey start and supported resolution.`,
    ];
    const recommendation = opportunity?.recommendation;
    const source = opportunity?.observations[0].sources[0];
    const { results, assumptions } = scenario;
    return {
      name: journey.name, period,
      overview: [
        `${count(population.episodes)} member journeys; ${count(population.interactions)} recorded interactions.`,
        `High effort: ${ratio(journey.highEffortShare, 'classified interactions')}.`,
        outcomeSummary('Objective achievement',outcomes.objectiveCompletion,'achieved'),
        outcomeSummary('Issue resolution',outcomes.issueResolution,'resolved'),
      ],
      stages, stageChart:journey.stages.map(stage=>({name:stage.referenceStage.name,value:stage.sentimentIndex.availability==='available'?stage.sentimentIndex.value:null,count:stage.sentimentIndex.coverage.validCount})), friction, operations,
      improvement: recommendation ? {
        action: recommendation.proposedImprovement,
        qualification: `${opportunity.evidenceScope === 'recurring' ? 'Recurring evidence supports a hypothesis' : 'Limited evidence from one member journey'}. Root cause requires validation. Support: ${opportunity.evidenceStrength.supportingJourneyCount} journeys, ${opportunity.evidenceStrength.supportingObservationCount} observations. Suggested owner: ${recommendation.suggestedBusinessOwner}.`,
        ...(!institutional && source ? {quote: source.quote, recordId: source.recordId, sourceLabel: source.sourceLabel} : {}),
      } : null,
      financial: results ? [
        `User-entered assumptions: ${Number(assumptions.monthlyVolume)} eligible contacts per month, USD ${Number(assumptions.costPerContact)} per contact, ${Number(assumptions.reductionPercent)}% hypothetical reduction.`,
        `Potentially avoided contacts: ${scenarioAmount(results.monthlyContacts, decimal)} monthly; ${scenarioAmount(results.annualContacts, decimal)} annual. Hypothetical gross cost avoidance: ${scenarioAmount(results.monthlyGross, currency)} monthly; ${scenarioAmount(results.annualGross, currency)} annual (USD).`,
        'Annualization assumes constant monthly volume, cost and reduction. Implementation costs are excluded. Realized savings are not guaranteed.',
      ] : null,
    };
  }

  function build(data, { currentLabel = 'All Data', comparison = null, journeys = [], journeysV2 = [], journeyRecords = [], coverage = null, generatedAt = new Date(), institutional = false, strategicReference = null } = {}) {
    if (!data.summary.total) throw new Error('No feedback in the selected period. Choose a period with records.');
    const byId = new Map([...data.records, ...journeyRecords].map(row => [row.id, row]));
    const evidence = ids => institutional ? [] : ids.map(id => byId.get(id)).filter(Boolean).map(row => ({ record: row.id, quote: row.text,
      date: row.date, source: row.source, touchpoint: row.touchpoint }));
    const pct = (value, total, digits = 1) => total ? Number((100 * value / total).toFixed(digits)) : null;
    const summary = view => {
      const s = view.summary;
      return { total:s.total, negative:s.sentiment.Negative, negativePercent:pct(s.sentiment.Negative,s.total),
        highEffort:s.effort.High, highEffortPercent:pct(s.effort.High,s.total), highPriority:s.priority.High,
        highPriorityPercent:pct(s.priority.High,s.total), digitalAssistedPercent:pct(s.migrated,s.eligibleDigital,1) };
    };
    const classification = view => ({ establishedTrends:view.summary.established, emergingExperiences:view.summary.emerging,
      unclassifiedSignals:view.needsMoreEvidence.count, unclassifiedRecords:view.needsMoreEvidence.recordIds.length });
    const migration = view => ({ eligible:view.migration.eligible, migrated:view.migration.migrated,
      rate:pct(view.migration.migrated,view.migration.eligible,1),
      friction:view.migration.friction?.available ? {eligible:view.migration.friction.eligible,migrated:view.migration.friction.migrated,rate:pct(view.migration.friction.migrated,view.migration.friction.eligible,1)} : null,
      origins:view.migration.origins.map(row => ({name:row.name,count:row.eligible})).filter(row => row.count),
      destinations:view.migration.destinations.map(row => ({name:row.name,count:row.migrated})).filter(row => row.count),
      drivers:view.migration.drivers.map(row => ({name:row.name,count:row.migrated})), reviewed: institutional ? (view.migration.reviewed || []).map(() => ({})) : view.migration.reviewed || [] });
    const period = range => range ? {startDate:range[0],endDate:range[1]} : null;
    const k = summary(data);
    k.narrative = `${institutional ? "Approved institutional analysis." : "Saved fabricated feedback - no new AI processing."} ${k.total.toLocaleString('en-US')} feedback records are represented. ${k.negativePercent}% reflect negative experiences, ${k.highEffortPercent}% involve high effort, and ${k.highPriorityPercent}% are high priority. ${data.summary.established} Established Trends; ${data.summary.emerging} provisional Emerging Experiences. Unclassified signals are disclosed separately.`;
    if (!institutional && data.classificationReview) k.narrative += ' '+data.classificationReview.description;
    const topTrends = data.topTrends.slice(0,5).map(row => {
      const supporting = row.recordIds.map(id=>byId.get(id));
      return { id:row.id,name:row.name,count:row.count,negativePercent:pct(supporting.filter(r=>r.sentiment==='Negative').length,row.count),
        highEffortCount:supporting.filter(r=>r.effort==='High').length,highPriorityCount:row.highPriorityCount,
        description:institutional ? 'Established Trend - selected-period feedback.' : 'Established Trend - selected-period synthetic feedback.',evidence:evidence(row.evidenceIds).slice(0,2) };
    });
    const movementItems = (data.decisionVisuals?.normalizedMovement || data.movement).slice(0,8).map(row=>({ name:row.name,
      classification:['Increasing','Stable','Decreasing'].includes(row.label)?row.label.toLowerCase():row.label,
      current:{supportingRecordCount:row.currentCount,totalRecordCount:data.periodTotals.current,prevalence:row.currentPrevalence},
      comparison:{supportingRecordCount:row.comparisonCount,totalRecordCount:data.periodTotals.comparison,prevalence:row.comparisonPrevalence},
      percentageChange:row.percentageChange,prevalencePointChange:100*(row.currentPrevalence-row.comparisonPrevalence),
      evidence:evidence(row.currentRecordIds).slice(0,1) }));
    const emerging = data.emerging.map(row=>({name:row.name,gapType:row.gap,count:row.count,
      taxonomyContext:row.coverage,evidence:evidence(row.evidenceIds).slice(0,1)}));
    const journeyItems = journeys.map(row=>({name:row.painPoint,journey:row.name || row.painPoint,
      goal:'Saved categorized stage observations; no linked member sequence or outcome inferred.',
      stages:row.stages.map(stage=>({name:stage.stageLabel,count:stage.recordIds.length,highEffort:stage.effort.High,highPriority:stage.priority.High})),
      evidence:evidence(row.recordIds).slice(0,1)}));
    const language = data.recurringLanguage.slice(0,6).map(row=>({theme:row.name,experienceType:row.kind,count:row.count,
      phrases:institutional ? [] : row.phrases.slice(0,3).map(p=>({text:p.phrase,count:p.count})),evidence:evidence(row.recordIds).slice(0,1)}));
    const appendix = [...new Map([...topTrends,...movementItems,...emerging,...journeyItems,...language]
      .flatMap(row=>row.evidence).map(row=>[row.record,row])).values()];
    const v=data.decisionVisuals;
    const rank=(rows,key)=>rows.slice(0,6).map(row=>({name:row.name,count:row[key].length,total:row.recordIds.length}));
    const matrix=v?.channelMatrix;
    // Compact report snapshot: choose most observed categories and validated channels; retain unavailable column.
    const columns=matrix ? matrix.columns.filter(c=>c.name!=='Unavailable').slice(0,5).concat(matrix.columns.filter(c=>c.name==='Unavailable')) : [];
    const decisionCharts=v?{
      negative:rank(v.negativeDrivers,'negativeIds'),positive:rank(v.positiveDrivers,'positiveIds'),
      monthly:data.monthlyTrend?.buckets.map(b=>({month:b.month,total:b.recordIds.length,counts:b.counts.map(c=>c.length)}))||[],
      monthlyEarlier:data.monthlyTrend?.earlier||0,monthlyUndated:data.monthlyTrend?.undated||0,
      matrix:{columns:columns.map(c=>c.name),unknown:matrix.unknownIds.length,rows:matrix.rows.slice(0,6).map(row=>({name:row.name,cells:columns.map(col=>{const cell=row.cells[matrix.columns.indexOf(col)];return {negative:cell.negativeIds.length,total:cell.recordIds.length};})}))},
      routes:v.routes.slice(0,8).map(row=>({name:row.origin+' to '+row.destination,count:row.recordIds.length})),routeCount:v.routes.length,paired:v.pairedIds.length,migrated:v.migratedIds.length
    }:null;
    const strategicBrief=strategicReference ? {period:period(strategicReference.evidenceReceipt.current),items:strategicReference.cases.map(item=>({title:item.title,impact:item.impact,question:item.question,next:item.next}))} : null;
    const decisionBrief=decisionCharts?{
      negative:decisionCharts.negative[0]||null,positive:decisionCharts.positive[0]||null,
      comparison:comparison?.summary.total ? {total:comparison.summary.total,changes:[['Negative sentiment',k.negative,comparison.summary.sentiment.Negative],['High effort',k.highEffort,comparison.summary.effort.High],['High priority',k.highPriority,comparison.summary.priority.High],['Positive sentiment',data.summary.sentiment.Positive,comparison.summary.sentiment.Positive]].map(([name,current,prior])=>({name,current,prior,pp:100*(current/k.total-prior/comparison.summary.total)}))} : null
    }:null;
    return {institutional,decisionCharts,decisionBrief,strategicBrief,metadata:{generatedAt:new Date(generatedAt).toISOString(),total:k.total,
      period:{...period(data.scope.current || [data.meta.startDate,data.meta.endDate]),dated:data.records.filter(row=>row.date).length,undated:data.records.filter(row=>!row.date).length},
      periodSelection:{currentLabel,currentRange:period(data.scope.current),comparisonRange:period(data.scope.comparison),
        coverage:coverage || {datedRecordCount:data.records.length,totalRecordCount:data.records.length,undatedRecordCount:0}},
      sources:[...new Set(data.records.map(row=>row.source))]},executiveSummary:k,
      comparisonSummary:comparison?{...summary(comparison),sentiment:comparison.visuals.sentiment.rows.map(row=>({name:row.label,count:row.count})),classificationTotals:classification(comparison),digitalAssisted:migration(comparison)}:null,
      charts:{sentiment:data.visuals.sentiment.rows.map(row=>({name:row.label,count:row.count})),
        experienceConcentration:data.established.slice(0,5).map(row=>({name:row.name,count:row.count})),categories:[]},
      topTrends,trendMovement:{periods:data.comparisonAvailable?{current:period(data.scope.current),comparison:period(data.scope.comparison)}:null,items:movementItems},
      classificationTotals:classification(data),emergingExperiences:{status:'ready',items:emerging},digitalAssisted:migration(data),
      journeys:journeyItems,journeysV2:journeysV2.map(row=>journeySection(row,institutional)),recurringLanguage:language,evidence:appendix,
      methodology:(institutional ? 'Approved institutional report. Raw feedback quotations and recurring phrases are excluded from delivery. ' : journeysV2.length ? 'Synthetic demo. Feedback content is precomputed and synthetic; no institution data or live analysis is included. '
        : 'Synthetic demo. All content is precomputed synthetic feedback; no institution data or live analysis is included. ')
        + 'Metrics, rankings, classifications and evidence are the shared selected-period validated projections. Emerging Experiences remain provisional. Unclassified signal counts describe signal dispositions. Digital eligibility includes the historical digital-touchpoint rule and a separately disclosed friction-qualified measure where available. Date comparisons are descriptive. '
        + (journeysV2.length ? 'Generated linked journeys use explicitly authored metadata connected to existing analyzed feedback records. Linked cohorts never change feedback totals. Main-analysis metrics describe feedback records. Journey metrics describe eligible synthetic journeys or recorded interactions. Any financial scenarios use user-entered assumptions. '
          : 'Journey stage observations use saved analysis records; linked episode and outcome measures are unavailable. ')
        + 'Reports are generated locally without API requests.' + (journeysV2.length ? '' : ' Metrics describe feedback records, not all members or interactions.')};
  }
  const api = { build };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.FeedbackDemoReport = api;
})(globalThis);
