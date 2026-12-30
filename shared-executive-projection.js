/* Pure executive projection over the shared validated snapshot. No provider or
   browser dependencies. All memberships are distinct source-record IDs. */
(function (root) {
    const time = typeof module !== 'undefined' && module.exports ? require('./time-intelligence') : root.TimeIntelligence;
    const range = pair => pair ? { startDate: pair[0], endDate: pair[1] } : null;
    function validateScope(scope) {
        if (scope.current) time.validateRange(range(scope.current));
        if (scope.comparison) {
            time.validateRange(range(scope.comparison));
            if (!scope.current || (scope.current[0] <= scope.comparison[1] && scope.comparison[0] <= scope.current[1]))
                throw new Error('Choose non-overlapping current and comparison periods.');
        }
    }
    function previous(period) {
        const start = Date.parse(period[0]);
        const days = (Date.parse(period[1]) - start) / 86400000 + 1;
        return [new Date(start - days * 86400000).toISOString().slice(0, 10), new Date(start - 86400000).toISOString().slice(0, 10)];
    }
    const ids = rows => rows.map(row => row.id);
    const distinct = values => [...new Set(values)];
    // Decision charts use only saved, selected-period record classifications.
    // Channel cells may overlap because a record can have several validated touchpoints.
    function decisionVisuals(records, prior, movement) {
        const categories = new Map(), channels = new Map(), intersections = new Map(), routes = new Map();
        const bucket = (map,key,make) => {
            if(!map.has(key))map.set(key,make());
            return map.get(key);
        };
        const make = name => ({name,recordIds:[],negativeIds:[],positiveIds:[]});
        const collect = (bin,row) => {
            bin.recordIds.push(row.id);
            if(row.sentiment==='Negative')bin.negativeIds.push(row.id);
            if(row.sentiment==='Positive')bin.positiveIds.push(row.id);
        };
        const migratedIds=[], pairedIds=[];
        for(const row of records){
            const category = row.category || 'Unavailable';
            collect(bucket(categories,category,()=>make(category)),row);
            const touchpoints = distinct((row.touchpoints || []).filter(Boolean));
            for(const channel of touchpoints.length?touchpoints:['Unavailable']){
                collect(bucket(channels,channel,()=>make(channel)),row);
                const cells=bucket(intersections,category,()=>new Map());
                collect(bucket(cells,channel,()=>make(channel)),row);
            }
            if(!row.digitalSignal || !row.explicitAssistance)continue;
            migratedIds.push(row.id);
            const pairs=new Set();
            for(const pair of row.migrations || []){
                if(!pair.origin || !pair.destination)continue;
                const key=JSON.stringify([pair.origin,pair.destination]);
                if(pairs.has(key))continue;
                pairs.add(key);
                bucket(routes,key,()=>({origin:pair.origin,destination:pair.destination,recordIds:[]})).recordIds.push(row.id);
            }
            if(pairs.size)pairedIds.push(row.id);
        }
        const volume = (a,b)=>b.recordIds.length-a.recordIds.length||a.name.localeCompare(b.name);
        const rows=[...categories.values()].sort(volume), columns=[...channels.values()].sort((a,b)=>(a.name==='Unavailable')-(b.name==='Unavailable')||volume(a,b));
        const categoryRanking=field=>rows.filter(row=>row[field].length).slice().sort((a,b)=>
            b[field].length-a[field].length||a.name.localeCompare(b.name));
        const channelMatrix={columns,rows:rows.map(row=>({name:row.name,recordIds:row.recordIds,
            cells:columns.map(channel=>intersections.get(row.name)?.get(channel.name)||make(channel.name))})),
            unknownIds:channels.get('Unavailable')?.recordIds||[]};
        const normalized=movement.map(row=>({...row,
            shareChange:(row.currentCount/records.length-row.comparisonCount/prior.length)*100
        })).sort((a,b)=>Math.abs(b.shareChange)-Math.abs(a.shareChange)||a.name.localeCompare(b.name));
        return {negativeDrivers:categoryRanking('negativeIds'),positiveDrivers:categoryRanking('positiveIds'),
            channelMatrix,normalizedMovement:normalized,currentIds:ids(records),priorIds:ids(prior),
            routes:[...routes.values()].sort((a,b)=>b.recordIds.length-a.recordIds.length||
                a.origin.localeCompare(b.origin)||a.destination.localeCompare(b.destination)),migratedIds,pairedIds};
    }
    // Rank only distinct selected feedback with observed negative sentiment or high effort.
    // High priority alone and positive/low-effort comments are not proof of friction.
    function journeyFriction(records, experiences) {
        const lookup=new Map(records.map(row=>[row.id,row]));
        return experiences.map(exp=>{
            const recordIds=distinct(exp.recordIds).filter(id=>lookup.has(id));
            const frictionIds=recordIds.filter(id=>{const row=lookup.get(id);return row.sentiment==='Negative'||row.effort==='High';});
            return {...exp,recordIds,count:recordIds.length,frictionIds,frictionCount:frictionIds.length};
        }).filter(exp=>exp.frictionCount>0).sort((a,b)=>b.frictionCount-a.frictionCount||a.name.localeCompare(b.name));
    }
    function project(snapshot, _language, scope = { current: null, comparison: null }) {
        validateScope(scope);
        const records = time.selectPeriod(snapshot.records, range(scope.current)).records;
        const prior = scope.comparison ? time.selectPeriod(snapshot.records, range(scope.comparison)).records : [];
        const selected = new Set(ids(records)), previousIds = new Set(ids(prior));
        const lookup = new Map(records.map(row => [row.id, row]));
        const countBy = (field, values) => Object.fromEntries(values.map(value =>
            [value, records.filter(row => row[field] === value).length]));
        const experiences = snapshot.experiences.map(exp => {
            const recordIds = exp.recordIds.filter(id => selected.has(id));
            return { ...exp, recordIds, count: recordIds.length, supportingRecordCount: recordIds.length,
                highPriorityCount: recordIds.filter(id => lookup.get(id).priority === 'High').length,
                evidenceIds: recordIds.slice(0, 3), phrases: exp.phrases.map(phrase => {
                    const support = phrase.recordIds.filter(id => selected.has(id));
                    return { ...phrase, recordIds: support, count: support.length };
                }).filter(p => p.count >= 3) };
        }).filter(e => e.count).sort((a,b) => b.count-a.count || a.name.localeCompare(b.name));
        const establishedPresence = experiences.filter(e => e.kind === 'Established');
        const established = establishedPresence.filter(e => e.count >= 2);
        const emerging = experiences.filter(e => e.kind === 'Emerging');
        const comparisonAvailable = Boolean(scope.comparison && prior.length && records.length);
        const movement = comparisonAvailable ? snapshot.experiences.filter(e => e.kind === 'Established').map(e => {
            const currentRecordIds = e.recordIds.filter(id => selected.has(id));
            const comparisonRecordIds = e.recordIds.filter(id => previousIds.has(id));
            const currentCount = currentRecordIds.length, comparisonCount = comparisonRecordIds.length;
            const change = comparisonCount ? (currentCount-comparisonCount)*100/comparisonCount : null;
            const label = !comparisonCount ? 'New in selected comparison window' : !currentCount ?
                'No longer observed in selected current period' : Math.abs(currentCount-comparisonCount)<=1 || Math.abs(change)<=10 ?
                'Stable' : currentCount>comparisonCount ? 'Increasing' : 'Decreasing';
            return { id:e.id,name:e.name,currentRecordIds,comparisonRecordIds,currentCount,comparisonCount,
                percentageChange:change,label,currentPrevalence:currentCount/records.length,comparisonPrevalence:comparisonCount/prior.length };
        }).filter(e => e.currentCount || e.comparisonCount) : [];
        const eligible = records.filter(r=>r.digitalSignal), migrated=eligible.filter(r=>r.explicitAssistance);
        const frictionAvailable = snapshot.records.every(row => typeof row.digitalFrictionSignal === 'boolean');
        const frictionEligible = frictionAvailable ? eligible.filter(row => row.digitalFrictionSignal) : [];
        const frictionMigrated = frictionEligible.filter(row => row.explicitAssistance);
        const friction = { available: frictionAvailable, eligible: frictionEligible.length, migrated: frictionMigrated.length,
            eligibleRecordIds: ids(frictionEligible), migratedRecordIds: ids(frictionMigrated) };
        const origins=distinct(eligible.flatMap(r=>r.origins)).map(name=>{
            const eligibleRecordIds=ids(eligible.filter(r=>r.origins.includes(name)));
            const migratedRecordIds=ids(migrated.filter(r=>r.migrations.some(m=>m.origin===name)));
            return {name,eligibleRecordIds,migratedRecordIds,eligible:eligibleRecordIds.length,migrated:migratedRecordIds.length};
        });
        const destinations=distinct(migrated.flatMap(r=>r.migrations.map(m=>m.destination))).map(name=>{
            const recordIds=ids(migrated.filter(r=>r.migrations.some(m=>m.destination===name)));
            return {name,recordIds,migrated:recordIds.length};
        });
        const migratedIds=new Set(ids(migrated));
        const drivers=experiences.map(e=>({name:e.name,recordIds:e.recordIds.filter(id=>migratedIds.has(id))}))
            .filter(e=>e.recordIds.length).map(e=>({...e,migrated:e.recordIds.length})).sort((a,b)=>b.migrated-a.migrated).slice(0,3);
        const journeys=snapshot.journeys.map(j=>{
            const stages=j.stages.map(s=>{
                const members=s.records.filter(r=>selected.has(r.id));
                const recordIds=ids(members);
                return {label:s.label,recordIds,evidenceIds:recordIds.slice(0,3),negative:members.filter(r=>r.sentiment==='Negative').length,
                    highEffort:members.filter(r=>r.effort==='High').length,highPriority:members.filter(r=>r.priority==='High').length};
            });
            return {...j,stages,supportingRecordCount:distinct(stages.flatMap(s=>s.recordIds)).length};
        }).filter(j=>j.supportingRecordCount);
        const unclassified=snapshot.unclassified.filter(s=>selected.has(s.recordId));
        return {monthlyTrend:monthlyTrend(records,scope.current),journeyFriction:journeyFriction(records,experiences),decisionVisuals:decisionVisuals(records,prior,movement),meta:snapshot.meta,classificationReview:snapshot.synthetic===true?snapshot.classificationReview:undefined,records,scope,establishedPresence,established,topTrends:established,emerging,movement,comparisonAvailable,
            periodTotals:{current:records.length,comparison:prior.length},
            summary:{total:records.length,sentiment:countBy('sentiment',['Positive','Neutral','Negative']),effort:countBy('effort',['Low','Medium','High']),
                priority:countBy('priority',['Low','Medium','High']),eligibleDigital:eligible.length,migrated:migrated.length,established:established.length,emerging:emerging.length},
            migration:{eligible:eligible.length,migrated:migrated.length,origins,destinations,drivers,friction,reviewed:(snapshot.migrationReview || []).filter(item=>selected.has(item.recordId))},
            recurringLanguage:experiences.filter(e=>e.phrases.length),journeys,
            needsMoreEvidence:{available:true,count:unclassified.length,recordIds:distinct(unclassified.map(s=>s.recordId))},
            visuals:{sentiment:{title:'Sentiment Mix',rows:['Positive','Neutral','Negative'].map(label=>({label,count:records.filter(r=>r.sentiment===label).length,recordIds:ids(records.filter(r=>r.sentiment===label))}))},
                domains:{title:'Experience Concentration'},movement:{title:'Trend Movement'},migration:{title:'Digital → Assisted'}}};
    }
    const trendDimensions = [
        {label:'Negative sentiment',field:'sentiment',value:'Negative'},
        {label:'High effort',field:'effort',value:'High'},
        {label:'High priority',field:'priority',value:'High'},
        {label:'Positive sentiment',field:'sentiment',value:'Positive'}
    ];
    function monthlyTrend(records, current = null) {
        const bounds = time.bounds(records);
        if (current) time.validateRange(range(current));
        const start = current?.[0] || bounds.minFeedbackDate, end = current?.[1] || bounds.maxFeedbackDate;
        if (!start || !end) return {buckets:[],undated:bounds.undatedRecordCount,earlier:0};
        const monthIndex = date => Number(date.slice(0,4))*12+Number(date.slice(5,7))-1;
        const monthKey = i => String(Math.floor(i/12)).padStart(4,'0')+'-'+String(i%12+1).padStart(2,'0');
        const first=monthIndex(start), last=monthIndex(end), visible=Math.max(first,last-11);
        const buckets=Array.from({length:last-visible+1},(_,i)=>({month:monthKey(visible+i),recordIds:[],counts:trendDimensions.map(()=>[])}));
        const selected=current?time.selectPeriod(records,range(current)).records:records;
        for(const row of selected){
            if(!row.feedbackDate)continue;
            const index=monthIndex(row.feedbackDate)-visible;
            if(index<0||index>=buckets.length)continue;
            const bin=buckets[index];bin.recordIds.push(row.id);
            trendDimensions.forEach((metric,i)=>{if(row[metric.field]===metric.value)bin.counts[i].push(row.id);});
        }
        return {buckets,undated:bounds.undatedRecordCount,earlier:visible-first};
    }
    const api={project,validateScope,previous,monthlyTrend,trendDimensions,decisionVisuals,journeyFriction};
    if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.SharedExecutiveProjection=api;
})(globalThis);
