/* Local, vector PDF renderer. No DOM capture, network request, or persistent storage. */
(function (root) {
    const W = 612, H = 792, M = 48, CONTENT = W - 2 * M;
    // All report inks and fills live here so semantic meaning stays consistent.
    const REPORT_COLORS = Object.freeze({
        navy: [0.055, 0.13, 0.22], blue: [0.12, 0.37, 0.60], lightBlue: [0.93, 0.96, 0.98],
        negative: [0.59, 0.25, 0.29], positive: [0.16, 0.42, 0.32], neutral: [0.34, 0.42, 0.50],
        effort: [0.52, 0.34, 0.12], priority: [0.50, 0.22, 0.25], migration: [0.08, 0.41, 0.43],
        emerging: [0.36, 0.31, 0.53], stable: [0.34, 0.42, 0.50], new: [0.12, 0.37, 0.60],
        noLongerObserved: [0.30, 0.46, 0.45], comparison: [0.57, 0.64, 0.69],
        chartTrack: [0.92, 0.94, 0.96], quoteFill: [0.965, 0.976, 0.986], rule: [0.80, 0.85, 0.89]
    });
    const { navy, blue, lightBlue, neutral, rule } = REPORT_COLORS;
    const movementColor = classification => ({
        increasing: REPORT_COLORS.negative, stable: REPORT_COLORS.stable, decreasing: REPORT_COLORS.positive,
        'New in selected comparison window': REPORT_COLORS.new,
        'No longer observed in selected current period': REPORT_COLORS.noLongerObserved
    })[classification] || REPORT_COLORS.blue;
    const fmt = n => Number(n.toFixed(2));
    const color = a => a.join(' ');
    const clean = value => String(value ?? '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
        .replace(/[\u2018\u2019]/g, "'").replace(/[\u201c\u201d]/g, '"')
        .replace(/[\u2013\u2014\u2192]/g, '-').replace(/[^\x20-\x7e]/g, ' ');
    const esc = value => clean(value).replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
    const date = value => value ? new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' })
        .format(new Date(`${value.slice(0, 10)}T00:00:00Z`)) : 'Undated';
    const period = value => value ? `${date(value.startDate)} - ${date(value.endDate)}` : 'No dated period available';
    function filename(model) {
        const p = model.metadata.period;
        return p ? `feedback-intelligence-report-${p.startDate}-to-${p.endDate}.pdf` : 'feedback-intelligence-report.pdf';
    }
    function renderExecutiveReportPdf(model, options = {}) {
        const brief = options.brief === true && !model.institutional && !Array.isArray(model.strategicSections);
        const pages = [];
        const pageTags = [];
        const strategic = Array.isArray(model.strategicSections);
        let page, tags, y, currentSection = strategic ? 'Strategic roadmap' : 'Executive Experience Report';
        function start(title, cover = false, accent = blue) {
            currentSection = title || currentSection;
            page = []; tags = []; pages.push(page); pageTags.push(tags); y = cover ? 0 : 67;
            if (!cover) { text('FEEDBACK INTELLIGENCE', M, 35, 8, true, neutral, 'Artifact');
                line(M, 48, W - M, 48, rule);
                text(title, M, y, 22, true, navy, strategic && pages.length === 1 ? 'H1' : 'H2'); rect(M, y + 13, 42, 2, accent); y += 39; }
        }
        function beginTag(role) {
            if (role === 'Artifact') page.push('/Artifact BMC');
            else {
                page.push(`/${role} <</MCID ${tags.length}>> BDC`);
                tags.push(role);
            }
        }
        function endTag() { page.push('EMC'); }
        function text(value, x, top, size = 10, bold = false, ink = navy, role = 'P') {
            if (role) beginTag(role);
            page.push(`${color(ink)} rg BT /${bold ? 'F2' : 'F1'} ${size} Tf 1 0 0 1 ${fmt(x)} ${fmt(H - top)} Tm (${esc(value)}) Tj ET`);
            if (role) endTag();
        }
        function rect(x, top, width, height, fill = lightBlue) {
            page.push(`/Artifact BMC ${color(fill)} rg ${fmt(x)} ${fmt(H - top - height)} ${fmt(width)} ${fmt(height)} re f EMC`);
        }
        function line(x1, top1, x2, top2, ink = rule) {
            page.push(`/Artifact BMC ${color(ink)} RG 0.6 w ${fmt(x1)} ${fmt(H - top1)} m ${fmt(x2)} ${fmt(H - top2)} l S EMC`);
        }
        function ensure(height, title) { if (y + height > 722) start(title || currentSection); }
        function wrap(value, width = CONTENT, size = 10) {
            const words = clean(value).split(/\s+/).filter(Boolean), lines = []; let row = '';
            const max = width / (size * 0.51);
            for (const word of words) {
                if ((row + ' ' + word).length > max && row) { lines.push(row); row = ''; }
                if (word.length > max) {
                    for (let i = 0; i < word.length; i += Math.floor(max)) {
                        if (row) { lines.push(row); row = ''; }
                        lines.push(word.slice(i, i + Math.floor(max)));
                    }
                } else row += (row ? ' ' : '') + word;
            }
            if (row) lines.push(row); return lines.length ? lines : [''];
        }
        function paragraph(value, opts = {}) {
            const size = opts.size || 10, lh = opts.lineHeight || 15, width = opts.width || CONTENT;
            const lines = wrap(value, width, size);
            if (lines.length * lh + 5 < H - 150) ensure(lines.length * lh + 5, opts.title);
            let paragraphOpen = false;
            for (const [index, row] of lines.entries()) {
                if (paragraphOpen && y + lh + 5 > 722) { endTag(); paragraphOpen = false; }
                ensure(lh + 5, opts.title);
                if (!paragraphOpen) { beginTag('P'); paragraphOpen = true; }
                text(index < lines.length - 1 ? row + ' ' : row, opts.x || M, y, size, opts.bold || false, opts.ink || navy, null);
                y += lh;
            }
            if (paragraphOpen) endTag();
            y += opts.after ?? 7;
        }
        function heading(value) { currentSection = value; ensure(60, value); text(value, M, y, 15, true, navy, 'H2'); line(M, y + 8, W - M, y + 8, rule); y += 24; }
        function sub(value, ink = navy) { ensure(32); text(value, M, y, 11, true, ink, 'H3'); y += 18; }
        function quote(item, compact = false) {
            if (!item?.quote) return;
            const q = wrap(`"${item.quote}"`, CONTENT - 28, 9).slice(0, 4);
            ensure(q.length * 13 + 30);
            rect(M, y - 10, CONTENT, q.length * 13 + (compact ? 19 : 28), REPORT_COLORS.quoteFill);
            for (const row of q) { text(row, M + 13, y, 9); y += 13; }
            const meta = [item.date && date(item.date), item.source, item.touchpoint].filter(Boolean).join('  |  ');
            if (meta) { text(meta, M + 13, y + 1, 8, false, neutral); y += 13; }
            y += compact ? 9 : 18;
        }
        function bars(title, entries, denominator, limit = 6, inkFor = () => blue) {
            ensure(75, title);
            heading(title);
            if (!entries.length) { paragraph('No data available for this view.'); return; }
            for (const item of entries.slice(0, limit)) {
                ensure(39, title);
                text(item.name, M, y, 9, true); text(`${item.count}  (${denominator ? (item.count * 100 / denominator).toFixed(1) : 0}%)`, W - M - 80, y, 9, false, neutral);
                y += 9; rect(M, y, CONTENT, 7, REPORT_COLORS.chartTrack);
                rect(M, y, Math.max(1, CONTENT * item.count / Math.max(denominator, 1)), 7, inkFor(item)); y += 27;
            }
            y += 5;
        }
        if (strategic) {
            start(model.title);
            paragraph(model.institutional ? 'Institutional planning draft - review required before institutional approval' : 'Synthetic executive report - simulated human decisions', { bold: true, ink: blue, size: 11 });
            paragraph(model.periodLabel);
            for (const section of model.strategicSections) {
                heading(section.title);
                for (const field of section.fields) {
                    paragraph(field.label + ': ' + field.value, { size: 10, lineHeight: 14, after: 4 });
                }
            }
            if (model.evidenceAppendix.length) {
                start('Evidence appendix');
                paragraph('Exact supporting feedback record identifiers. The identifiers refer to the validated synthetic evidence receipt.');
                for (const item of model.evidenceAppendix) {
                    heading(item.title);
                    for (let index = 0; index < item.ids.length; index += 2) {
                        paragraph(item.ids.slice(index, index + 2).join('  |  '), { size: 8, lineHeight: 10.5, after: 0 });
                    }
                }
            }
        } else {
        // Cover
        start('', true);
        rect(0, 0, W, 8, navy); rect(0, 8, W, 3, blue);
        text('FEEDBACK INTELLIGENCE', M, 93, 11, true, blue);
        beginTag('H1');
        text(brief?'Executive':'Executive', M, 165, 38, true, navy, null);
        text(brief?'Briefing':'Experience Report', M, 211, 38, true, navy, null);
        endTag();
        rect(M, 260, 76, 4, blue);
        rect(M, 301, CONTENT, 66, lightBlue);
        text('ANALYSIS PERIOD', M + 12, 325, 9, true, blue);
        text(period(model.metadata.period), M + 12, 350, 17, true);
        text('FEEDBACK ANALYZED', M, 414, 9, true, neutral);
        text(`${model.metadata.total.toLocaleString('en-US')} records`, M, 439, 17, true);
        text('GENERATED', M, 503, 9, true, neutral);
        text(new Date(model.metadata.generatedAt).toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'UTC' }) + ' UTC', M, 528, 13);
        text(model.institutional ? 'Approved institutional feedback - reviewed delivery copy' : 'Synthetic feedback - precomputed analysis', M, 675, 11, true, blue);
        // Leadership decision brief: observations, questions and explicit limitations.
        if(model.decisionBrief){
            start('Leadership Decision Brief');
            const b=model.decisionBrief, k=model.executiveSummary;
            paragraph(`${k.total.toLocaleString('en-US')} analyzed feedback records | ${period(model.metadata.period)}`,{bold:true,ink:blue});
            heading('Key feedback signals');
            paragraph(`Negative sentiment: ${k.negative}/${k.total} (${k.negativePercent}%); High effort: ${k.highEffort}/${k.total} (${k.highEffortPercent}%); High priority: ${k.highPriority}/${k.total} (${k.highPriorityPercent}%).`,{size:10});
            const positive=model.charts.sentiment.find(row=>row.name==='Positive')?.count||0;
            paragraph(`Positive sentiment: ${positive}/${k.total} (${(100*positive/k.total).toFixed(1)}%).`,{size:10});
            heading('What leadership should examine');
            if(b.negative)paragraph(`Leading negative category: ${b.negative.name} - ${b.negative.count} of ${b.negative.total} category records (${(100*b.negative.count/b.negative.total).toFixed(1)}%). Review underlying feedback and validate operational friction before intervention.`);
            if(b.positive)paragraph(`Leading positive category: ${b.positive.name} - ${b.positive.count} of ${b.positive.total} category records (${(100*b.positive.count/b.positive.total).toFixed(1)}%). Investigate which service practices can be sustained.`);
            if(b.comparison){
                heading('Selected-period movement');
                paragraph(`Current ${k.total} records; prior ${b.comparison.total} records. Changes are percentage points of analyzed feedback, not performance verdicts.`,{size:9});
                for(const row of b.comparison.changes)paragraph(`${row.name}: ${row.pp>=0?'+':''}${row.pp.toFixed(2)} pp | current ${row.current}/${k.total}; prior ${row.prior}/${b.comparison.total}`,{size:10,after:3});
            } else paragraph('Comparison not selected or insufficient evidence; no directional claim is made.',{size:9,ink:neutral});
            heading('Leadership decisions requested');
            paragraph('Choose which observed friction warrants investigation, assign a responsible reviewer, and define the operating data needed to validate root cause. Set baselines and success measures only after verification.');
            paragraph('No business case, target, approval or financial benefit is inferred from feedback alone. These observations are not CSAT, CES or population-level performance rates.',{size:9,ink:neutral});
        }
        // Summary
        start('Executive Summary');
        const k = model.executiveSummary;
        const metrics = [
            ['Total Feedback', k.total.toLocaleString('en-US'), blue, 'Analyzed records'], ['Negative Sentiment', `${k.negativePercent}%`, REPORT_COLORS.negative, `${k.negative} of ${k.total}`],
            ['High Effort', `${k.highEffortPercent}%`, REPORT_COLORS.effort, `${k.highEffort} of ${k.total}`], ['High Priority', `${k.highPriorityPercent}%`, REPORT_COLORS.priority, `${k.highPriority} of ${k.total}`],
            ['Digital to Assisted', k.digitalAssistedPercent === null ? 'N/A' : `${k.digitalAssistedPercent}%`, REPORT_COLORS.migration, `${model.digitalAssisted.migrated} of ${model.digitalAssisted.eligible} eligible`],
            ['Positive Sentiment', `${((model.charts.sentiment.find(row=>row.name==='Positive')?.count ?? 0)*100/k.total).toFixed(1)}%`, REPORT_COLORS.positive, `${model.charts.sentiment.find(row=>row.name==='Positive')?.count ?? 0} of ${k.total}`]
        ];
        for (const [i, [label, value, ink, detail]] of metrics.entries()) {
            const col = i % 3, row = Math.floor(i / 3), x = M + col * 172, top = 119 + row * 90;
            rect(x, top, 160, 78); rect(x, top, 160, 2, ink);
            text(label, x + 12, top + 48, 9, true); text(value, x + 12, top + 30, 24, true, ink); text(detail,x+12,top+64,8,false,neutral);
        }
        y = 331; paragraph(k.narrative, { size: 12, lineHeight: 19, after: 12 });
        if (k.digitalAssistedPercent !== null) paragraph(`Among ${model.digitalAssisted.eligible} eligible digital-touchpoint records, ${model.digitalAssisted.migrated} showed movement to assisted support (${k.digitalAssistedPercent}%).`);
        paragraph('All proportions describe analyzed feedback; they should not be read as rates across every customer or interaction.', { size: 9, ink: neutral });
        bars('Sentiment Mix', model.charts.sentiment, k.total, 3, item => ({
            Negative: REPORT_COLORS.negative, Positive: REPORT_COLORS.positive, Neutral: REPORT_COLORS.neutral
        })[item.name] || blue);
        if(model.decisionCharts){
            const dc=model.decisionCharts;
            start('Monthly Experience Trends');
            paragraph('Each bar uses the selected month denominator; 100% is the fixed scale. Values below bars are numerator / denominator. N/A means no records.',{size:9});
            if(dc.monthlyEarlier||dc.monthlyUndated)paragraph(`Chart shows up to 12 calendar months; ${dc.monthlyEarlier} earlier months and ${dc.monthlyUndated} undated selected records are not in the chart.`,{size:9});
            if(!dc.monthly.length)paragraph('No eligible dated records.');
            for(const [i,label,ink] of [[0,'Negative sentiment',REPORT_COLORS.negative],[1,'High effort',REPORT_COLORS.effort],[2,'High priority',REPORT_COLORS.priority],[3,'Positive sentiment',REPORT_COLORS.positive]]){
                if(!dc.monthly.length)break;
                ensure(125,'Monthly Experience Trends');sub(label);
                const cw=CONTENT/dc.monthly.length, h=52, top=y+13;
                for(const [j,b] of dc.monthly.entries()){
                    const x=M+j*cw, n=b.counts[i], share=b.total?n/b.total:0;
                    rect(x+cw*.18,top,cw*.64,h,REPORT_COLORS.chartTrack);
                    if(b.total&&n)rect(x+cw*.18,top+h-h*share,cw*.64,h*share,ink);
                    text(b.total?(100*share).toFixed(1)+'%':'N/A',x+2,top-3,7.2,true);
                    text(b.month.slice(2),x+2,top+h+12,7.2,false,neutral);
                    text(`${n}/${b.total}`,x+2,top+h+23,7.2,false,neutral);
                }
                y=top+h+39;
            }
            start('Experience Drivers');
            paragraph('Ranked by selected feedback count within each sentiment. Bars use a common count scale; shares use each category total.',{size:9});
            const max=Math.max(1,...dc.negative.map(r=>r.count),...dc.positive.map(r=>r.count));
            for(const [title,rows,ink] of [['Negative feedback drivers',dc.negative,REPORT_COLORS.negative],['Positive feedback drivers',dc.positive,REPORT_COLORS.positive]]){
                heading(title);
                for(const r of rows){
                    ensure(33,title);text(r.name,M,y,10,true);text(`${r.count}/${r.total} (${(100*r.count/r.total).toFixed(1)}%)`,W-M-105,y,9,false,neutral);
                    y+=6;rect(M,y,CONTENT,6,REPORT_COLORS.chartTrack);rect(M,y,CONTENT*r.count/max,6,ink);y+=21;
                }
                if(!rows.length)paragraph('No matching evidence.');
            }
            if(!brief){
            start('Channel Friction Snapshot');
            paragraph('Top six observed categories and top five validated touchpoints, plus unavailable if present. Negative share within each cell; multi-touchpoint records may overlap. Cells with fewer than five records are unshaded.',{size:9});
            paragraph(`${dc.matrix.unknown} of ${model.metadata.total} records have unavailable touchpoint evidence. Dash indicates no cell records; values below shares are negative / total.`,{size:9});
            if(dc.matrix.columns.length&&dc.matrix.rows.length){
                const nameW=132,cw=(CONTENT-nameW)/dc.matrix.columns.length,headerH=54,rowH=48;
                ensure(headerH+dc.matrix.rows.length*rowH+15,'Channel Friction Snapshot');
                rect(M,y,CONTENT,headerH,lightBlue);
                text('Category',M+5,y+18,9,true);
                dc.matrix.columns.forEach((c,i)=>wrap(c,cw-8,8).slice(0,4).forEach((l,k)=>text(l,M+nameW+i*cw+4,y+12+k*10,8,true)));
                y+=headerH;
                for(const row of dc.matrix.rows){
                    rect(M,y,nameW,rowH,lightBlue);
                    wrap(row.name,nameW-10,9).slice(0,3).forEach((l,i)=>text(l,M+5,y+14+i*11,9,true));
                    row.cells.forEach((c,i)=>{
                        const x=M+nameW+i*cw;const share=c.total?c.negative/c.total:0;
                        const fill=c.total>=5?[1-.19*share,.98-.42*share,.97-.35*share]:[.98,.98,.98];
                        rect(x+1,y+1,cw-2,rowH-2,fill);
                        text(c.total?(100*share).toFixed(0)+'%':'-',x+5,y+19,10,true);
                        if(c.total)text(`${c.negative}/${c.total}`,x+5,y+34,8,false,neutral);
                    });y+=rowH;
                }
            } else paragraph('No touchpoint evidence available.');
            }
        }
        if(brief){
          start('Strategic Opportunities');
          paragraph('Proposed investigations only. Validate root causes and business impact before approving actions.',{size:10,ink:neutral});
          const tied=model.topTrends.filter(row=>row.count===model.topTrends[0]?.count);
          if(tied.length>1)paragraph(tied.map(row=>row.name).join(', ')+' tie for the highest supporting count ('+tied[0].count+' each).');
          if(model.strategicBrief){paragraph('Fixed strategic evidence period: '+period(model.strategicBrief.period),{size:9,ink:neutral});for(const item of model.strategicBrief.items){heading(item.title.length>80?'Provisional emerging experience':item.title);paragraph(item.title.length>80?item.title+' - '+item.impact:item.impact,{bold:true});paragraph(item.question);}}
          const d=model.digitalAssisted;heading('Digital assistance');paragraph(d.rate===null?'No eligible digital feedback.':d.migrated+' of '+d.eligible+' historically eligible records ('+d.rate+'%) include validated assisted contact.');
          if(d.friction)paragraph(d.friction.migrated+' of '+d.friction.eligible+' friction-qualified records ('+d.friction.rate+'%) include validated assisted contact.');
          paragraph('Assign reviewers, validate against operating evidence and agree on measures before approving initiatives. See the comprehensive report for definitions and supporting feedback.',{size:9,ink:neutral});
        } else {
        // Visuals
        start('Experience Concentration'); bars(model.classificationTotals ? 'Established Experiences - Distinct Records' : 'Leading Experience Categories', model.classificationTotals ? (model.charts.experienceConcentration || []) : model.charts.categories, k.total);
        heading('What this report covers');
        paragraph('Recurring themes, selected-period movement, taxonomy gaps, digital-to-assisted relationships, current-state journeys, and the language found in supporting feedback.');
        if(model.metadata.periodSelection) {
            const selection=model.metadata.periodSelection,c=selection.coverage;
            paragraph(`Current period: ${selection.currentLabel}. Comparison: ${selection.comparisonRange ? period(selection.comparisonRange) : 'Off'}.`, {size:9});
            paragraph(`Date coverage: ${c.datedRecordCount} of ${c.totalRecordCount} records include usable dates; ${c.undatedRecordCount} missing or invalid. ${selection.currentRange ? 'Undated records excluded from dated analysis.' : 'All available data includes undated records.'}`, {size:9});
            if(model.comparisonSummary) {
                const c=model.comparisonSummary,t=c.classificationTotals;
                paragraph(`Comparison: ${c.total} feedback records; ${c.negativePercent}% Negative; ${c.highEffort} High Effort; ${c.highPriority} High Priority. Digital to Assisted: ${c.digitalAssisted.rate === null ? 'Unavailable' : c.digitalAssisted.rate+'%'}.`, {size:9});
                paragraph(`Comparison sentiment: ${c.sentiment.map(s=>s.name+': '+s.count).join('; ')}.`, {size:9});
                if(t) paragraph(`Comparison presence: ${t.establishedTrends} Established; ${t.emergingExperiences === null ? 'Emerging analysis unavailable' : t.emergingExperiences + ' Emerging (provisional, movement unavailable)'}; ${t.unclassifiedSignals} Needs More Evidence signals.`, {size:9});
            }
        }

        // Trends
        ensure(180,'Top Trends'); heading('Top Trends');
        if (!model.topTrends.length) paragraph('No recurring experience groups were available for this analysis.');
        for (const [i, trend] of model.topTrends.entries()) {
            ensure(143, 'Top Trends'); const rank=1+model.topTrends.filter(row=>row.count>trend.count).length; sub(`${rank}. ${trend.name}`);
            text(`${trend.count} supporting records`, M, y, 9, false, neutral);
            text(`${trend.negativePercent}% negative`, M + 141, y, 9, false, REPORT_COLORS.negative);
            text(`${trend.highEffortCount} high effort`, M + 252, y, 9, false, REPORT_COLORS.effort);
            text(`${trend.highPriorityCount} high priority`, M + 359, y, 9, false, REPORT_COLORS.priority);
            y += 20;
            paragraph(trend.description || trend.insight || '', { after: 3 });
            if (trend.evidence[0]) quote(trend.evidence[0]);
        }
        // Movement
        ensure(220,'Trend Movement'); heading('Trend Movement');
        if (!model.trendMovement.periods) paragraph('Trend Movement was not available because valid comparison periods were not configured.');
        else {
            paragraph(`Current: ${period(model.trendMovement.periods.current)}. Comparison: ${period(model.trendMovement.periods.comparison)}.`, { size: 9, ink: neutral });
            if (!model.trendMovement.items.length) paragraph('No recurring experiences were available for this comparison.');
            for (const item of model.trendMovement.items) {
                ensure(160, 'Trend Movement'); paragraph(`${item.name} - ${item.classification}`, {bold:true,size:11,after:5});
                paragraph(`Current ${item.current.supportingRecordCount}/${item.current.totalRecordCount} (${item.current.prevalence === null ? 'N/A' : (100 * item.current.prevalence).toFixed(1) + '%'})  |  Comparison ${item.comparison.supportingRecordCount}/${item.comparison.totalRecordCount} (${item.comparison.prevalence === null ? 'N/A' : (100 * item.comparison.prevalence).toFixed(1) + '%'})`, { size: 9, after: 2 });
                paragraph(`${item.percentageChange===null?'Count change unavailable':item.percentageChange.toFixed(1)+'% count change'}; ${item.prevalencePointChange?.toFixed(2) ?? 'N/A'} percentage-point prevalence change (bars use prevalence).`, { size: 9, ink: neutral, after: 8 });
                const max = Math.max(.000001, ...model.trendMovement.items.flatMap(row=>[row.current.prevalence||0,row.comparison.prevalence||0]));
                text('Current', M, y, 8, false, neutral); rect(M + 75, y - 7, 210 * (item.current.prevalence||0) / max, 7, blue); y += 15;
                text('Comparison', M, y, 8, false, neutral); rect(M + 75, y - 7, 210 * (item.comparison.prevalence||0) / max, 7, REPORT_COLORS.comparison); y += 20;
                if (item.evidence[0]) quote(item.evidence[0]);
            }
        }
        // Gaps
        start('Emerging Experiences', false, REPORT_COLORS.emerging);
        paragraph('These are gaps in taxonomy coverage. Their inclusion does not indicate temporal growth.', { size: 9, ink: neutral });
        if (model.emergingExperiences.status === 'failed') paragraph('Emerging Experience analysis could not be completed. Established Trends and other validated results remain available.');
        else if (model.emergingExperiences.status !== 'ready') paragraph('Taxonomy coverage was unavailable for this analysis.');
        else if (!model.emergingExperiences.items.length) paragraph('No recurring taxonomy gaps were detected.');
        if (model.classificationTotals) paragraph(`${model.classificationTotals.establishedTrends} Established Trends; ${model.emergingExperiences.status === 'failed' ? 'Emerging analysis unavailable' : model.classificationTotals.emergingExperiences + ' provisional Emerging Experiences'}; ${model.classificationTotals.unclassifiedSignals} unclassified signals across ${model.classificationTotals.unclassifiedRecords ?? 'an unspecified number of'} distinct feedback records. Unclassified signals are not confirmed trends.`);
        for (const item of model.emergingExperiences.items) {
            ensure(94, 'Emerging Experiences'); sub(item.name); paragraph(`${item.gapType==='domain_gap'?'Coverage gap':item.gapType==='specificity_gap'?'Specificity gap':item.gapType}  |  ${item.count} supporting records`, { size: 9, ink: REPORT_COLORS.emerging, after: 2 });
            if(!/^dom_\d+$/.test(item.taxonomyContext||''))paragraph(item.taxonomyContext || item.explanation, { size: 9, after: 2 });
            if (item.evidence[0]) quote(item.evidence[0], true);
        }
        // Migration
        start('Digital to Assisted', false, REPORT_COLORS.migration);
        const d = model.digitalAssisted;
        paragraph(d.rate === null ? 'No eligible digital-touchpoint feedback was available for a migration rate.' :
            `${d.migrated} of ${d.eligible} eligible digital-touchpoint records showed validated movement to assisted support (${d.rate}%).`, { size: 12, lineHeight: 18, ink: REPORT_COLORS.migration });
        paragraph('Historical rate denominator: all validated digital-touchpoint signals. Distinct feedback records; destination groups may overlap.', { size: 9, ink: neutral });
        if (d.friction) {
            heading('Digital Friction to Assisted');
            paragraph(d.friction.rate === null ? 'No friction-qualified digital feedback in this period.' : `${d.friction.migrated} of ${d.friction.eligible} friction-qualified digital feedback records showed validated assisted contact (${d.friction.rate}%).`);
            paragraph('Friction-qualified: validated digital-origin signal with negative sentiment, medium or high effort, or explicit validated assistance. The historical rate remains separate.', { size: 9, ink: neutral });
        }
        if (d.reviewed?.length) {
            heading('Additional reviewed evidence');
            paragraph(d.reviewed.length + ' separately reviewed records describe assistance after a digital problem. Supplied origin metadata was present, but a validated digital-origin signal was unavailable. The historical validated migration rate is unchanged.');
            for (const row of model.institutional ? [] : d.reviewed) {
                paragraph(row.recordId + ' | ' + row.suppliedOrigin + ' | ' + row.destination, {size:8, ink:neutral, after:1});
                paragraph(row.quote, {size:9, after:5});
            }
        }
        if(model.decisionCharts){
            const dc=model.decisionCharts;
            heading('Validated paired routes');
            paragraph(`${dc.paired} of ${dc.migrated} migrated records have explicit origin/destination pairs. Showing ${dc.routes.length} of ${dc.routeCount} routes. Routes may overlap; no inferred sequences.`,{size:9});
            bars('Explicit origin to destination',dc.routes,dc.migrated,8,()=>REPORT_COLORS.migration);
        }
        if (d.origins.length) bars('Digital Origins', d.origins, d.eligible, 4);
        if (d.destinations.length) bars('Assisted Destinations', d.destinations, d.migrated, 4, () => REPORT_COLORS.migration);
        if (d.drivers.length) { heading('Migration-Driving Experiences'); paragraph(d.drivers.map(x => `${x.name} (${x.count})`).join('  |  ')); }
        if(model.strategicBrief){
            start('Strategic Decision Questions');
            paragraph(`Fixed reconciled evidence scope: ${period(model.strategicBrief.period)}. This independent receipt does not change with selected analytics dates. No planning approvals, targets, or roadmap commitments are asserted.`,{size:10,ink:neutral});
            for(const item of model.strategicBrief.items){
                ensure(155,'Strategic Decision Questions');paragraph(item.title,{bold:true,size:11,after:5});
                paragraph(item.impact,{bold:true});
                paragraph(item.question);
                paragraph('Proposed investigation: '+item.next,{size:9});
            }
        }
        // Journeys
        start('Journey Opportunities');
        const journeysV2 = model.journeysV2 || [];
        if(journeysV2.length)paragraph(`Includes ${journeysV2.length} linked journey maps generated in the workspace before export; this is not an inventory of every available journey.`,{size:9,ink:neutral});
        if (!model.journeys.length && !journeysV2.length) paragraph('No journey maps were generated for this analysis. Generate journeys in the app before exporting to include them here.');
        for (const journey of model.journeys) {
            ensure(115, 'Journey Opportunities'); sub(journey.name);
            paragraph(`Current-state journey: ${journey.journey}. ${journey.goal || ''}`, { size: 9, after: 2 });
            paragraph(`Stages with feedback: ${journey.stages.map(s => `${s.name} (${s.count}; ${s.highEffort || 0} high effort, ${s.highPriority || 0} high priority)`).join(', ') || 'None identified'}`, { size: 9, after: 2 });
            if (journey.proposedAction) paragraph(`Proposed focus: ${journey.proposedAction}`, { size: 9, ink: blue });
            if (journey.evidence[0]) quote(journey.evidence[0], true);
        }
        for (const [index, journey] of journeysV2.entries()) {
            if (index || model.journeys.length) start('Journey Opportunities');
            heading(journey.name);
            paragraph(`${journey.period} | Explicit authored linked metadata. Feedback records are counted once in the main analysis.`,
                { size: 9, ink: neutral });
            paragraph(journey.overview.join(' '), { size: 9 });
            function section(label, rows) {
                const options = { size: 9, lineHeight: 12, after: 3 };
                const height = rows.reduce((total, row) => total + wrap(row, CONTENT, options.size).length * options.lineHeight + options.after, 28);
                ensure(height, `${journey.name} (continued)`);
                sub(label);
                for (const row of rows) paragraph(row, options);
                y += 6;
            }
            if(journey.stageChart?.length){
                ensure(103,'Journey Opportunities');sub('Sentiment across reference stages');const top=y+8,h=48,cw=CONTENT/journey.stageChart.length;line(M,top+h/2,W-M,top+h/2,rule);let prior=null;
                for(const [i,stage] of journey.stageChart.entries()){const x=M+cw*(i+.5);if(stage.value!==null){const yy=top+(1-stage.value)*h/2;if(prior)line(prior.x,prior.y,x,yy,blue);rect(x-2.5,yy-2.5,5,5,stage.value<0?REPORT_COLORS.negative:REPORT_COLORS.positive);prior={x,y:yy};}else prior=null;text('Stage '+(i+1)+': '+(stage.value===null?'N/A':stage.value.toFixed(2)),M+i*cw+4,top+h+15,8,true,neutral);}
                y=top+h+28;
            }
            section('Reference Stages and Sentiment', [
                ...journey.stages, 'Index: -1 to +1. Reference stages describe a framework for varied journey paths.',
            ]);
            section('Leading Observed Friction and Outcomes', journey.friction);
            if (journey.improvement) {
                const { action, qualification, quote, recordId, sourceLabel } = journey.improvement;
                section('Primary Improvement Opportunity', [
                    `Proposed improvement: ${action}`, qualification, ...(!model.institutional && quote ? [`"${quote}"`, `${sourceLabel} | Evidence ID: ${recordId}`] : []),
                ]);
            } else {
                section('Primary Improvement Opportunity', ['No opportunity qualified in the selected period.']);
            }
            section('Operational Implications', journey.operations);
            if (journey.financial) section('Hypothetical Financial Scenario', journey.financial);
        }
        // Language
        start('How Customers Describe Experiences');
        paragraph('Recurring concepts require at least 3 distinct records. Counts describe this feedback sample.', { size: 9, ink: neutral });
        for (const item of model.recurringLanguage) {
            ensure(92, 'How Customers Describe Experiences'); sub(`${item.experienceType} · ${item.theme} - ${item.count} supporting records`);
            const phrases = model.institutional ? "Supporting phrase text excluded from this delivery copy." : `Recurring language: ${item.phrases.map(p => `"${p.text}" (${p.count})`).join('  |  ')}`;
            const phraseLines = wrap(phrases, CONTENT - 24, 9);
            ensure(phraseLines.length * 15 + 12);
            rect(M, y - 10, CONTENT, phraseLines.length * 15 + 13, lightBlue);
            paragraph(phrases, { size: 9, x: M + 12, width: CONTENT - 24, ink: navy, after: 8 });
            if (item.evidence[0]) { paragraph('Supporting evidence', { size: 8, bold: true, ink: neutral, after: 0 }); quote(item.evidence[0]); }
        }
        if (model.strategicOpportunities?.length) {
            start('Strategic Intelligence - Whole Dataset');
            paragraph('Evidence-backed opportunities for human review. No institutional priorities or decisions are presumed.');
            for (const item of model.strategicOpportunities) {
                heading(item.title);
                paragraph(item.impact);
                paragraph(item.suggestion);
                paragraph(item.limitations, { size: 9, ink: neutral });
            }
        }
        // Appendix / method
        start('Supporting Evidence');
        if (!model.evidence.length) paragraph(model.institutional ? 'Supporting feedback remains available in the authenticated workspace; excerpts are excluded from this delivery copy.' : 'No supporting excerpts were available.');
        for (const item of model.evidence) quote(item);
        ensure(70 + wrap(model.methodology, CONTENT, 9).length * 14 + wrap(model.metadata.sources.join(', '),CONTENT,9).length*15, 'Methodology and Scope');
        heading('Methodology and Scope'); paragraph(model.methodology, { size: 9, lineHeight: 14 });
        paragraph(`Scope: ${model.metadata.total} successfully analyzed records; ${model.metadata.period ? `${model.metadata.period.dated} dated and ${model.metadata.period.undated} undated.` : 'No valid feedback dates available.'}`, { size: 9 });
        if (model.metadata.sources.length) paragraph(`Sources represented: ${model.metadata.sources.join(', ')}.`, { size: 9 });
        }
        }
        // Footers, then serialize a compact PDF 1.4 using base fonts and vector paths.
        const periodLabel = strategic ? model.periodLabel : period(model.metadata.period);
        pages.forEach((commands, index) => {
            commands.push(`/Artifact BMC ${color(rule)} RG 0.6 w ${M} 45 m ${W - M} 45 l S`);
            commands.push(`${color(neutral)} rg BT /F1 8 Tf 1 0 0 1 ${M} 30 Tm (${esc(periodLabel)}) Tj ET`);
            commands.push(`${color(neutral)} rg BT /F1 8 Tf 1 0 0 1 ${W - M - 67} 30 Tm (Page ${index + 1} of ${pages.length}) Tj ET EMC`);
        });
        const objects = ['<< /Type /Catalog /Pages 2 0 R >>', '',
            '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
            '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>'];
        const refs = [];
        for (const [index, commands] of pages.entries()) {
            const content = commands.join('\n') + '\n', pageId = objects.length + 1, streamId = pageId + 1;
            refs.push(`${pageId} 0 R`);
            objects.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${W} ${H}] /StructParents ${index} /Tabs /S /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${streamId} 0 R >>`);
            objects.push(`<< /Length ${content.length} >>\nstream\n${content}endstream`);
        }
        objects[1] = `<< /Type /Pages /Kids [${refs.join(' ')}] /Count ${pages.length} >>`;
        // The parent tree maps each page's marked-content IDs to its exact structure elements.
        // Decorative graphics and running page furniture are artifacts, not reading-order content.
        const rootId = objects.length + 1, documentId = rootId + 1, parentTreeId = rootId + 2;
        objects.push('', '', '');
        const children = [], parents = [];
        for (const [index, roles] of pageTags.entries()) {
            const entries = [];
            for (const [mcid, role] of roles.entries()) {
                const id = objects.length + 1;
                objects.push(`<< /Type /StructElem /S /${role} /P ${documentId} 0 R /Pg ${refs[index]} /K ${mcid} >>`);
                children.push(`${id} 0 R`); entries.push(`${id} 0 R`);
            }
            parents.push(`${index} [${entries.join(' ')}]`);
        }
        objects[rootId - 1] = `<< /Type /StructTreeRoot /K ${documentId} 0 R /ParentTree ${parentTreeId} 0 R /ParentTreeNextKey ${pages.length} >>`;
        objects[documentId - 1] = `<< /Type /StructElem /S /Document /P ${rootId} 0 R /K [${children.join(' ')}] >>`;
        objects[parentTreeId - 1] = `<< /Nums [${parents.join(' ')}] >>`;
        const infoId = objects.length + 1;
        objects.push(`<< /Title (${esc(strategic ? model.title : 'Feedback Intelligence Executive Experience Report')}) >>`);
        objects[0] = `<< /Type /Catalog /Pages 2 0 R /Lang (en-US) /MarkInfo << /Marked true >> /StructTreeRoot ${rootId} 0 R /ViewerPreferences << /DisplayDocTitle true >> >>`;
        let output = '%PDF-1.4\n', offsets = [0];
        for (const [index, object] of objects.entries()) { offsets.push(output.length); output += `${index + 1} 0 obj\n${object}\nendobj\n`; }
        const xref = output.length;
        output += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
        for (const offset of offsets.slice(1)) output += `${String(offset).padStart(10, '0')} 00000 n \n`;
        output += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R /Info ${infoId} 0 R >>\nstartxref\n${xref}\n%%EOF`;
        return { bytes: Uint8Array.from(output, char => char.charCodeAt(0)), pageCount: pages.length, filename: strategic ? model.filename : brief ? filename(model).replace('-report-','-briefing-') : filename(model) };
    }
    const api = { renderExecutiveReportPdf, renderStrategicReportPdf: renderExecutiveReportPdf, filename, REPORT_COLORS };
    if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.ExecutiveReportPdf = api;
})(globalThis);
