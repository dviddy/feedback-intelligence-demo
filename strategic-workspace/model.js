/* Adapt an authorized fabricated analytical snapshot and its existing reconciled
   opportunity receipt. No authored walkthrough decisions or journey episodes. */
(function(root) {
    function requireThat(condition, message) {
        if (!condition) throw new Error(message);
    }
    function freeze(value) {
        if (value && typeof value === 'object' && !Object.isFrozen(value)) {
            for (const child of Object.values(value)) freeze(child);
            Object.freeze(value);
        }
        return value;
    }
    function build(snapshot, strategic) {
        requireThat(typeof snapshot?.synthetic === 'boolean' && snapshot.synthetic === strategic?.synthetic && strategic.release === 'HOLD',
            'Only reconciled fabricated planning evidence is available.');
        const receipt = strategic.evidenceReceipt;
        const publicSynthetic = receipt.scope === 'public_synthetic';
        if (publicSynthetic) requireThat(snapshot.synthetic && receipt.binding === snapshot.sourceDigest &&
            typeof receipt.datasetId === 'string' && !Object.hasOwn(receipt, 'authenticationEpoch') &&
            !Object.hasOwn(receipt, 'reviewRevision'), 'Invalid public synthetic evidence receipt.');
        else requireThat(Number.isSafeInteger(receipt.reviewRevision) && Number.isSafeInteger(receipt.authenticationEpoch),
            'Invalid authenticated evidence receipt.');
        const lookup = new Map(snapshot.records.map(row => [row.id, row]));
        if(publicSynthetic) requireThat(receipt.classificationRevision===snapshot.classificationReview?.version,
            'Public strategic evidence must match the reviewed analytical classification revision.');
        requireThat(lookup.size === snapshot.records.length, 'Duplicate analytical source identity.');
        const dates = snapshot.records.map(row => row.feedbackDate).filter(Boolean).sort();
        function verifyLinks(links) {
            const groups = new Map();
            for (const link of links) {
                const row = lookup.get(link.recordId);
                requireThat(row && link.datasetId === receipt.datasetId && link.binding === receipt.binding &&
                    link.reviewRevision === receipt.reviewRevision && link.authenticationEpoch === receipt.authenticationEpoch &&
                    (!publicSynthetic || (!Object.hasOwn(link, 'reviewRevision') && !Object.hasOwn(link, 'authenticationEpoch'))),
                    'Evidence is not bound to the current receipt.');
                requireThat(row.feedbackDate === (link.date ?? null) &&
                    Number.isInteger(link.start) && Number.isInteger(link.end) && link.start >= 0 &&
                    link.end > link.start && link.end <= row.text.length &&
                    row.text.slice(link.start, link.end) === link.quote, 'Evidence text or date does not reconcile.');
                if (!groups.has(link.recordId)) groups.set(link.recordId, []);
                groups.get(link.recordId).push({ recordId: link.recordId, text: link.quote,
                    sourceLabel: row.source, date: row.feedbackDate, touchpoint: link.touchpoint,
                    signalId: link.signalId, start: link.start, end: link.end });
            }
            return [...groups].map(([recordId, sources]) => ({ recordId, sources }));
        }
        const cases = strategic.opportunities.map(opportunity => {
            const impact = opportunity.observedImpact;
            const observations = verifyLinks(impact.evidence);
            const denominator = verifyLinks(impact.denominatorEvidence);
            const eligible = new Set(denominator.map(row => row.recordId));
            requireThat(observations.length === impact.numerator && denominator.length === impact.denominator &&
                observations.every(row => eligible.has(row.recordId)), 'Opportunity population does not reconcile.');
            if(publicSynthetic&&['established_trend','emerging_trend'].includes(opportunity.source.kind)){
                const members=snapshot.experiences.find(e=>e.id===opportunity.source.key)?.recordIds;
                const observed=new Set(observations.map(row=>row.recordId));
                requireThat(members&&members.length===observed.size&&members.every(id=>observed.has(id)),
                    'Strategic theme evidence must match the reviewed analytical membership.');
            }
            const population = impact.denominatorKind === 'eligible_digital_friction' ?
                'historically eligible digital-touchpoint feedback records' : 'analyzed feedback records';
            const share = impact.denominator ? (100 * impact.numerator / impact.denominator).toFixed(2) + '%' : 'Unavailable';
            return { id: opportunity.id, label: opportunity.source.kind === 'digital_to_assisted' ? 'Digital → Assisted' :
                opportunity.source.kind === 'emerging_trend' ? 'Emerging experience' : 'Established experience',
                title: opportunity.title, family: opportunity.family, experience: opportunity.source.key,
                rule: opportunity.source.kind + ':' + opportunity.source.key,
                impact: impact.numerator.toLocaleString('en-US') + ' of ' + impact.denominator.toLocaleString('en-US') +
                    ' ' + population + ' (' + share + ').',
                next: opportunity.suggestion, question: opportunity.question, limitations: opportunity.limitations,
                analysis: { observations, denominator, qualifications: [], descriptiveMetrics: [],
                    evidenceStrength: { supportingRecordCount: observations.length },
                    recommendation: { proposedImprovement: opportunity.suggestion },
                    potentialContributingFactor: { statement: 'Cause not established by feedback.' } },
                impactCounts:{ numerator: observations.length, denominator: denominator.length },
                population, contextEvidence: [], decision: { disposition: 'pending', status: 'Awaiting human review', rationale: 'No leadership decision recorded.' },
            };
        });
        requireThat(new Set(cases.map(item => item.id)).size === cases.length, 'Duplicate opportunity identity.');
        return freeze({ context: { institution: snapshot.synthetic ? 'Fabricated feedback engagement' : 'Approved institutional engagement', priorities: 'Awaiting human input',
                constraints: 'Awaiting human input', provenance: snapshot.synthetic ? 'Previously validated fabricated analytical evidence' : 'Reconciled institutional feedback evidence' },
            evidenceReceipt: { id: (publicSynthetic ? [receipt.datasetId, snapshot.sourceDigest, ...(receipt.classificationRevision?[receipt.classificationRevision]:[])] : [snapshot.sourceDigest, receipt.datasetId, receipt.binding, receipt.reviewRevision, receipt.authenticationEpoch]).join(' / '), current: dates.length ? [dates[0], dates.at(-1)] : null,
                comparison: null, registryVersions: receipt.registryVersions },
            cases, limitations: ['Observations describe feedback records, not linked people, episodes or verified causality.',
                'Strategic opportunities use the reconciled historical digital-touchpoint population. The friction-specific measure is reported separately. No default institutional priorities, costs, or approval assumptions.'],
            plan: { scheduled: [], unscheduled: [], deferred: [], released: false } });
    }
    if (typeof module !== 'undefined' && module.exports) module.exports = { build };
    else root.STRATEGIC_INTELLIGENCE = { build };
})(globalThis);
