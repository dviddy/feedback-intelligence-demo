'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');
const root=path.join(__dirname,'..');
const source=fs.readFileSync(path.join(root,'data/annual-synthetic.js'),'utf8');
const snapshot=require('../data/annual-classification-review').apply(JSON.parse(source.slice(source.indexOf('{'),source.lastIndexOf('}')+1)).snapshot);
const dates=snapshot.records.map(r=>r.feedbackDate).filter(Boolean).sort();
snapshot.meta={startDate:dates[0],endDate:dates.at(-1)};
const projection=require('../shared-executive-projection');
const report=require('../executive-workspace/report-adapter');
const pdf=require('../executive-workspace/report-pdf');
const scopes=[
  {current:null,comparison:null},
  {current:['2026-10-03','2026-12-31'],comparison:['2026-07-05','2026-10-02']},
  {current:['2026-01-15','2026-01-21'],comparison:null},
  {current:['2027-01-01','2027-02-28'],comparison:null},
];
function expected(scope){return snapshot.records.filter(r=>!scope.current||r.feedbackDate>=scope.current[0]&&r.feedbackDate<=scope.current[1]);}
function reconcile(scope) {
  const data=projection.project(snapshot,null,scope), want=expected(scope);
  assert.deepEqual(data.records.map(r=>r.id),want.map(r=>r.id));
  const series=projection.monthlyTrend(data.records,scope.current);
  assert.deepEqual(series.buckets.flatMap(b=>b.recordIds).sort(),want.map(r=>r.id).sort());
  for(const bucket of series.buckets){
    const rows=want.filter(r=>r.feedbackDate.startsWith(bucket.month));
    assert.deepEqual(bucket.recordIds,rows.map(r=>r.id));
    projection.trendDimensions.forEach((dimension,i)=>assert.deepEqual(bucket.counts[i],rows.filter(r=>r[dimension.field]===dimension.value).map(r=>r.id)));
  }
  for(const [i,d] of projection.trendDimensions.entries()){
    const recordCount=series.buckets.reduce((n,b)=>n+b.counts[i].length,0);
    assert.equal(recordCount,data.summary[d.field][d.value]);
  }
  return {data,series};
}
test('annual fixture: 48 month/measure memberships and all 5000 denominator IDs reconcile',()=>{
  assert.equal(snapshot.records.length,5000);assert.equal(new Set(snapshot.records.map(r=>r.id)).size,5000);
  const {data,series}=reconcile(scopes[0]);assert.equal(series.buckets.length,12);
  assert.deepEqual([data.summary.sentiment.Negative,data.summary.effort.High,data.summary.priority.High,data.summary.sentiment.Positive],[2636,881,1258,1643]);
  assert.equal(data.needsMoreEvidence.count,5768);assert.equal(data.needsMoreEvidence.recordIds.length,4311);
});
test('90-day dashboard reconciles against original current and comparison populations',()=>{
  const {data,series}=reconcile(scopes[1]);assert.equal(series.buckets.length,3);
  assert.deepEqual(data.periodTotals,{current:1310,comparison:1253});
  assert.deepEqual([data.summary.sentiment.Negative,data.summary.effort.High,data.summary.priority.High,data.summary.sentiment.Positive],[683,245,355,453]);
  assert.deepEqual(projection.previous(scopes[1].current),scopes[1].comparison);
});
test('partial month and empty date selection preserve evidence boundaries',()=>{
  assert.equal(reconcile(scopes[2]).series.buckets.length,1);
  const {series}=reconcile(scopes[3]);assert.equal(series.buckets.length,2);
  assert.ok(series.buckets.every(b=>b.recordIds.length===0));
});
test('report adapter and PDF still reconcile for annual and 90-day reporting scopes',()=>{
  for(const scope of scopes.slice(0,2)){
    const {data}=reconcile(scope);
    const model=report.build(data,{currentLabel:scope.current?'Last 90 days':'All Data',comparison:scope.comparison?projection.project(snapshot,null,{current:scope.comparison,comparison:null}):null});
    assert.equal(model.metadata.total,data.summary.total);
    assert.equal(model.executiveSummary.negative,data.summary.sentiment.Negative);
    assert.equal(model.executiveSummary.highEffort,data.summary.effort.High);
    assert.equal(model.executiveSummary.highPriority,data.summary.priority.High);
    if(scope.comparison)assert.equal(model.comparisonSummary.total,1253);
    const result=pdf.renderExecutiveReportPdf(model);
    assert.ok(result.pageCount>0);
    const text=Buffer.from(result.bytes).toString('latin1');
    assert.ok(text.startsWith('%PDF-1.4'));assert.ok(text.endsWith('%%EOF'));
  }
});
test('same linked cohort remains qualified annually but insufficient in narrow period',()=>{
  const ctx={window:{}};vm.runInNewContext(fs.readFileSync(path.join(root,'executive-workspace/journey/model.js'),'utf8'),ctx);
  const model=ctx.window.FEEDBACK_JOURNEY_MODEL_V2;
  const full=model.project(snapshot.linkedJourneys),short=model.project(snapshot.linkedJourneys,{period:{startDate:scopes[1].current[0],endDate:scopes[1].current[1]}});
  assert.equal(full.journeys.length,6);
  assert.ok(full.journeys.every(j=>j.mapQualification.status==='qualified'));
  assert.ok(short.journeys.every(j=>j.mapQualification.status==='insufficientCoverage'));
});
// Exercise the real chart render and click handlers in a minimal in-memory DOM.
// This validates evidence wiring, not browser layout or full workspace runtime.
class Node {
  constructor(tag,value,cls){this.tag=tag;this.value=value;this.className=cls;this.children=[];this.dataset={};this.style={};this.attrs={};this.handlers={};}
  replaceChildren(){this.children=[];}
  append(...nodes){this.children.push(...nodes);}
  setAttribute(k,v){this.attrs[k]=v;}
  addEventListener(k,v){this.handlers[k]=v;}
  click(){this.handlers.click?.();}
  focus(){this.focused=true;}
  querySelectorAll(selector){assert.equal(selector,'.executive-monthly-controls button');return this.children.find(n=>n.className==='executive-monthly-controls').children;}
}
function renderHarness(scope){
  const data=projection.project(snapshot,null,scope),target=new Node('section'),events=[];
  const ctx={presentation:projection,records:data.records,scope,document:{getElementById:id=>{assert.equal(id,'monthlyTrend');return target;}},
    el:(t,v,c)=>new Node(t,v,c),add:(p,...c)=>{p.append(...c);return p;},format:n=>n.toLocaleString('en-US'),
    currentContext:()=>scope.current?scope.current.join(' to '):'All Data',closeEvidence:()=>events.push({closed:true}),
    openEvidence:(title,groups,button)=>events.push({title,groups,button})};
  const js=fs.readFileSync(path.join(root,'executive-workspace/workspace.js'),'utf8');
  vm.createContext(ctx);
  vm.runInContext(js.slice(js.indexOf('let monthlyMetric = 0;'),js.indexOf('function setSummary(prior)'))+'\nrenderMonthlyTrend();',ctx);
  return {target,events};
}
test('actual chart handlers open exact monthly numerator and denominator for all 48 points',()=>{
  const {target,events}=renderHarness(scopes[0]);
  for(const [i,d] of projection.trendDimensions.entries()){
    target.querySelectorAll('.executive-monthly-controls button')[i].click();
    const chart=target.children.find(n=>n.className==='executive-monthly-scroll').children[0];
    assert.equal(chart.children.length,12);
    for(const point of chart.children){
      const month=point.children.find(n=>n.className==='executive-monthly-label').value;
      const rows=snapshot.records.filter(r=>r.feedbackDate.startsWith(month));
      point.click();const evt=events.at(-1);
      assert.equal(evt.title,d.label+' · '+month);
      assert.deepEqual(Array.from(evt.groups[0].recordIds),rows.filter(r=>r[d.field]===d.value).map(r=>r.id));
      assert.deepEqual(Array.from(evt.groups[1].recordIds),rows.map(r=>r.id));
      assert.equal(point.children[0].value,(100*evt.groups[0].recordIds.length/rows.length).toFixed(1)+'%');
      assert.equal(point.children.at(-1).value,'n='+rows.length);
    }
  }
  assert.equal(events.filter(e=>e.closed).length,3);
});
test('actual chart click handlers use only selected-period records, including partial month',()=>{
  const {target,events}=renderHarness(scopes[1]);
  const chart=target.children.find(n=>n.className==='executive-monthly-scroll').children[0];
  chart.children[0].click();
  const rows=expected(scopes[1]).filter(r=>r.feedbackDate.startsWith('2026-10'));
  assert.deepEqual(Array.from(events.at(-1).groups[1].recordIds),rows.map(r=>r.id));
});
test('executive comparison shortcut selects the actual latest and prior windows and refreshes',()=>{
  const data=projection.project(snapshot,null,scopes[0]),nodes=new Map(),calls=[];
  const doc={getElementById:id=>{if(!nodes.has(id))nodes.set(id,new Node('div'));return nodes.get(id);}};
  const ctx={document:doc,data,records:data.records,scope:scopes[0],fixture:snapshot,presentation:projection,
    percent:(n,d,digits)=>d?(100*n/d).toFixed(digits)+'%':'—',
    el:(t,v,c)=>new Node(t,v,c),add:(p,...c)=>{p.append(...c);return p;},
    evidenceAction:(name,title,groups)=>new Node('button',name),
    oneGroup:(ids,context)=>[{recordIds:ids,context}],currentContext:()=> 'All Data',
    root:{TimeIntelligence:require('../time-intelligence')},
    configureDates:()=>calls.push('configure'),refreshPeriod:()=>calls.push('refresh')};
  const js=fs.readFileSync(path.join(root,'executive-workspace/workspace.js'),'utf8');
  vm.createContext(ctx);
  vm.runInContext(js.slice(js.indexOf('function latestWindow(days = 90)'),js.indexOf('function defaultScope()'))+
    '\n'+js.slice(js.indexOf('function renderExecutivePerspective('),js.indexOf('let monthlyMetric = 0;'))+
    '\nrenderExecutivePerspective(false, []);',ctx);
  assert.equal(doc.getElementById('executiveHeadline').textContent,'Negative sentiment appears in 52.7% of analyzed feedback.');
  const compare=doc.getElementById('executivePerspectiveEvidence').children.find(n=>n.value==='Compare latest 90 days');
  assert.ok(compare);compare.click();
  assert.deepEqual(Array.from(ctx.scope.current),scopes[1].current);
  assert.deepEqual(Array.from(ctx.scope.comparison),scopes[1].comparison);
  assert.equal(doc.getElementById('periodPreset').value,'90');
  assert.equal(doc.getElementById('compareEnabled').checked,true);
  assert.deepEqual(calls,['configure','refresh']);
  assert.equal(doc.getElementById('summaryHeading').focused,true);
});
