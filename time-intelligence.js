/* Application-owned calendar dates and record populations. No provider time reasoning. */
(function (root) {
    const dateHeaders = new Set(['date', 'feedback date', 'feedback_date', 'response date', 'response_date',
        'submitted date', 'submitted_at', 'created date', 'created_at', 'timestamp']);
    function calendarDate(year, month, day) {
        if (!Number.isInteger(year) || year < 1 || year > 9999 || month < 1 || month > 12 || day < 1) return null;
        const days = [31, year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0) ? 29 : 28,
            31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
        if (day > days[month - 1]) return null;
        return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    }
    function parseDate(rawValue) {
        const raw = rawValue == null ? '' : String(rawValue);
        const value = raw.trim();
        if (!value) return { feedbackDate: null, dateMetadata: { rawValue: null, status: 'missing' } };
        let date = null;
        let match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value) || /^(\d{4})\/(\d{2})\/(\d{2})$/.exec(value);
        if (match) date = calendarDate(+match[1], +match[2], +match[3]);
        else {
            match = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(value);
            if (match) date = calendarDate(+match[3], +match[1], +match[2]);
            else {
                match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.\d+)?(Z|[+-]\d{2}:\d{2})$/.exec(value);
                if (match && +match[4] < 24 && +match[5] < 60 && +match[6] < 60 &&
                    (match[7] === 'Z' || (+match[7].slice(1, 3) <= 23 && +match[7].slice(4) < 60)))
                    date = calendarDate(+match[1], +match[2], +match[3]);
            }
        }
        return { feedbackDate: date, dateMetadata: { rawValue: raw, status: date === null ? 'invalid' : 'valid' } };
    }
    function dateColumn(headers) {
        const matches = headers.flatMap((header, index) => dateHeaders.has(header.replace(/^\uFEFF/, '').trim().toLowerCase()) ? [index] : []);
        if (matches.length > 1) throw new Error('CSV has multiple plausible date columns. Keep one date column.');
        return matches.length ? matches[0] : null;
    }
    function bounds(records) {
        if (!Array.isArray(records)) throw new Error('Records must be an array.');
        const dates = records.map(row => row.feedbackDate).filter(date => date !== null && date !== undefined);
        if (dates.some(date => typeof date !== 'string' || parseDate(date).feedbackDate !== date))
            throw new Error('Record has an invalid normalized feedbackDate.');
        dates.sort();
        return { totalRecordCount: records.length, datedRecordCount: dates.length,
            undatedRecordCount: records.length - dates.length,
            minFeedbackDate: dates[0] || null, maxFeedbackDate: dates.at(-1) || null };
    }
    function validateRange(range) {
        if (!range || typeof range !== 'object' || Array.isArray(range) ||
            Object.keys(range).sort().join() !== 'endDate,startDate') throw new Error('Period requires startDate and endDate.');
        const { startDate, endDate } = range;
        if (typeof startDate !== 'string' || typeof endDate !== 'string' ||
            !/^\d{4}-\d{2}-\d{2}$/.test(startDate) || !/^\d{4}-\d{2}-\d{2}$/.test(endDate) ||
            parseDate(startDate).feedbackDate !== startDate || parseDate(endDate).feedbackDate !== endDate ||
            startDate > endDate) throw new Error('Invalid analysis period.');
        return { startDate, endDate };
    }
    function selectPeriod(records, range = null) {
        const available = bounds(records);
        const period = range === null ? null : validateRange(range);
        const selected = period === null ? [...records] : records.filter(row => row.feedbackDate !== null &&
            row.feedbackDate !== undefined && row.feedbackDate >= period.startDate && row.feedbackDate <= period.endDate);
        return { records: selected, analysisPeriod: { startDate: period?.startDate ?? null, endDate: period?.endDate ?? null,
            ...available, selectedRecordCount: selected.length,
            excludedUndatedRecordCount: period === null ? 0 : available.undatedRecordCount } };
    }
    function comparePeriods(records, { current, comparison }) {
        return { current: selectPeriod(records, validateRange(current)),
            comparison: selectPeriod(records, validateRange(comparison)) };
    }
    // Controlled runs compare stable trendId only; provisional experiences remain separate. Legacy full-run grouping remains available.
    function compareTrendMovement(records, enrichment, periods, { emergingCoverage = null } = {}) {
        const trends = typeof module !== 'undefined' && module.exports ? require('./semantic-trends') : root.SemanticTrends;
        const selected = comparePeriods(records, periods);
        const eligible = trends.eligible(records);
        trends.validateGroups(enrichment, eligible);
        const topTrends = trends.buildTrends(records, enrichment, enrichment.controlledTrendVersion ? { ...trends.defaults, recurringCount: 1 } : trends.defaults);
        const byRecord = new Map(records.map(row => [row.record, row]));
        if (byRecord.size !== records.length) throw new Error('Duplicate run-local record identity.');
        const currentIds = new Set(selected.current.records.map(row => row.record));
        const comparisonIds = new Set(selected.comparison.records.map(row => row.record));
        const placementBySignal = new Map((enrichment.placements || []).map(item => [item.signalId, item]));
        const assessments = emergingCoverage?.status === 'ready' ? emergingCoverage.coverageAssessments : null;
        const movements = topTrends.map(trend => {
            const groupIndex = enrichment.groups.findIndex(group => {
                const ids = group.signalIds || group.records;
                return ids.length === (trend.supportingSignals || trend.supportingRecordIds).length &&
                    ids.every(id => (trend.supportingSignals || trend.supportingRecordIds).some(support =>
                        (typeof support === 'object' ? support.signalId : support) === id));
            });
            if (groupIndex < 0) throw new Error('Trend has no validated semantic group.');
            const supportingRecordIds = [...new Set(trend.supportingRecordIds)];
            if (supportingRecordIds.some(id => !byRecord.has(id))) throw new Error('Unknown supporting record.');
            const period = (range, ids) => {
                const recordIds = supportingRecordIds.filter(id => ids.has(id));
                const totalRecordCount = range.records.length;
                return { startDate: range.analysisPeriod.startDate, endDate: range.analysisPeriod.endDate,
                    totalRecordCount, supportingRecordCount: recordIds.length,
                    prevalence: totalRecordCount ? recordIds.length / totalRecordCount : null,
                    supportingRecordIds: recordIds,
                    supportingSignalIds: (trend.supportingSignals || []).filter(item => ids.has(item.record))
                        .map(item => item.signalId) };
            };
            const currentPeriod = period(selected.current, currentIds);
            const comparisonPeriod = period(selected.comparison, comparisonIds);
            const current = currentPeriod.supportingRecordCount;
            const comparison = comparisonPeriod.supportingRecordCount;
            const absoluteChange = current - comparison;
            const percentageChange = comparison ? absoluteChange / comparison * 100 : null;
            const movement = !current && !comparison ? 'insufficient_data' : !comparison ? 'new' :
                !current ? 'no_longer_observed' : Math.abs(absoluteChange) <= 1 || Math.abs(percentageChange) <= 10 ?
                    'stable' : absoluteChange > 0 ? 'increasing' : 'decreasing';
            const supportingSignalIds = (trend.supportingSignals || []).map(item => item.signalId);
            return { trendId: trend.trendId, groupIndex, name: trend.canonicalTrendName,
                description: trend.description, currentPeriod, comparisonPeriod, absoluteChange,
                percentageChange, prevalencePointChange: currentPeriod.prevalence === null || comparisonPeriod.prevalence === null ?
                    null : (currentPeriod.prevalence - comparisonPeriod.prevalence) * 100,
                movement, supportingRecordIds, supportingSignalIds,
                taxonomyPlacements: supportingSignalIds.flatMap(id => placementBySignal.has(id) ? [placementBySignal.get(id)] : []),
                emergingExperience: assessments?.find(item => item.groupIndex === groupIndex) || null };
        });
        const summary = { totalComparedTrends: movements.length, increasing: 0, stable: 0, decreasing: 0,
            new: 0, noLongerObserved: 0, insufficientData: 0 };
        for (const item of movements) {
            const key = { no_longer_observed: 'noLongerObserved', insufficient_data: 'insufficientData' }[item.movement] || item.movement;
            summary[key]++;
        }
        return { movements, summary };
    }
    const api = { parseDate, dateColumn, bounds, validateRange, selectPeriod, comparePeriods, compareTrendMovement };
    if (typeof module !== 'undefined' && module.exports) module.exports = api;
    else root.TimeIntelligence = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
