'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const root=path.join(__dirname,'..'),read=p=>fs.readFileSync(path.join(root,p),'utf8');
const source=read('data/annual-synthetic.js'),raw=JSON.parse(source.slice(source.indexOf('{'),source.lastIndexOf('}')+1));
let mounted;const boot={window:{FEEDBACK_PUBLIC_ANNUAL:raw},document:{getElementById:()=>({})},mountExecutiveWorkspace:(_host,s,options)=>{mounted={s,options};}};
vm.createContext(boot);vm.runInContext(read('data/annual-classification-review.js'),boot);vm.runInContext(read('public-demo.js'),boot);
const snapshot=mounted.s,strategicReference=require('../strategic-workspace/model').build(snapshot,mounted.options.strategic);
snapshot.meta={startDate:'2026-01-01',endDate:'2026-12-31'};
const projection=require('../shared-executive-projection'),adapter=require('../executive-workspace/report-adapter'),pdf=require('../executive-workspace/report-pdf');
const all={current:null,comparison:null},recent={current:['2026-10-03','2026-12-31'],comparison:['2026-07-05','2026-10-02']};
function models(scope,options={}){
  const data=projection.project(snapshot,null,scope),comparison=scope.comparison?projection.project(snapshot,null,{current:scope.comparison,comparison:null}):null;
  return {data,comparison,report:adapter.build(data,{comparison,strategicReference,...options})};
}
test('annual report counts reconcile to shared monthly, category, channel and paired-route populations',()=>{
  const {data,report}=models(all),c=report.decisionCharts,v=data.decisionVisuals;
  assert.equal(c.monthly.length,12);assert.equal(c.monthly.reduce((sum,b)=>sum+b.total,0),5000);
  for(const [i,b] of c.monthly.entries()){
    assert.equal(b.total,data.monthlyTrend.buckets[i].recordIds.length);
    assert.deepEqual(b.counts,data.monthlyTrend.buckets[i].counts.map(r=>r.length));
  }
  for(const [key,rank,field] of [['negative',v.negativeDrivers,'negativeIds'],['positive',v.positiveDrivers,'positiveIds']]){
    assert.deepEqual(c[key],rank.slice(0,6).map(r=>({name:r.name,count:r[field].length,total:r.recordIds.length})));
  }
  assert.equal(c.matrix.unknown,v.channelMatrix.unknownIds.length);
  c.matrix.rows.forEach((r,i)=>r.cells.forEach((cell,j)=>{
    const expected=v.channelMatrix.rows[i].cells[v.channelMatrix.columns.findIndex(col=>col.name===c.matrix.columns[j])];
    assert.deepEqual(cell,{negative:expected.negativeIds.length,total:expected.recordIds.length});
  }));
  assert.equal(c.paired,v.pairedIds.length);assert.equal(c.migrated,v.migratedIds.length);
  assert.deepEqual(c.routes,v.routes.slice(0,8).map(r=>({name:r.origin+' to '+r.destination,count:r.recordIds.length})));
  assert.equal(report.decisionBrief.comparison,null);
});
test('comparison movement and independent strategic evidence scope reconcile',()=>{
  const {data,comparison,report}=models(recent);
  assert.equal(report.metadata.total,1310);assert.equal(report.decisionBrief.comparison.total,1253);
  for(const r of report.decisionBrief.comparison.changes)assert.equal(r.pp,100*(r.current/data.summary.total-r.prior/comparison.summary.total));
  assert.deepEqual(report.trendMovement.items.map(r=>r.name),data.decisionVisuals.normalizedMovement.slice(0,8).map(r=>r.name));
  assert.deepEqual(report.strategicBrief.period,{startDate:'2026-01-01',endDate:'2026-12-31'});
  assert.deepEqual(report.strategicBrief,models(all).report.strategicBrief);
  assert.equal(report.decisionCharts.monthly.reduce((n,r)=>n+r.total,0),1310);
});
test('public PDF contains decision and chart sections without asserting approval',()=>{
  for(const range of [all,recent]){
    const {report}=models(range),rendered=pdf.renderExecutiveReportPdf(report),body=Buffer.from(rendered.bytes).toString('latin1');
    assert.ok(body.startsWith('%PDF-1.4'));assert.ok(body.endsWith('%%EOF'));
    for(const heading of ['Leadership Decision Brief','Key feedback signals','Monthly Experience Trends','Experience Drivers','Channel Friction Snapshot','Validated paired routes','Strategic Decision Questions','No business case, target, approval or financial benefit'])assert.ok(body.includes(heading),heading);
    assert.ok(rendered.pageCount>1);
    if(process.env.ER7_RENDER_DIR)fs.writeFileSync(path.join(process.env.ER7_RENDER_DIR,range===all?'annual-final.pdf':'recent-final.pdf'),rendered.bytes);
  }
});
test('institutional report excludes regular and linked journey source quotations and record IDs',()=>{
  const context={window:{}};vm.createContext(context);
  for(const f of ['model','metrics','improvement'])vm.runInContext(read('executive-workspace/journey/'+f+'.js'),context);
  const m=context.window.FEEDBACK_JOURNEY_MODEL_V2,metrics=context.window.FEEDBACK_JOURNEY_METRICS_V2;
  const journey=metrics.measure(m.project(snapshot.linkedJourneys,{period:null})).journeys.find(j=>j.name==='Online transfer');
  const fakeQuote='PRIVATE_SOURCE_TEST_TOKEN',fakeId='PRIVATE_RECORD_TEST_TOKEN';
  const opportunity={evidenceScope:'recurring',evidenceStrength:{supportingJourneyCount:2,supportingObservationCount:2},recommendation:{proposedImprovement:'Review transfer process',suggestedBusinessOwner:'Operations'},observations:[{sources:[{quote:fakeQuote,recordId:fakeId,sourceLabel:'Feedback'}]}]};
  const options={institutional:true,strategicReference:null,journeysV2:[{journey,period:'All Data',opportunity,scenario:{results:null,assumptions:{}}}]};
  const {report}=models(all,options);
  assert.deepEqual(report.evidence,[]);assert.ok(report.topTrends.every(r=>!r.evidence.length));assert.ok(report.recurringLanguage.every(r=>!r.phrases.length&&!r.evidence.length));
  assert.ok(!JSON.stringify(report).includes(fakeQuote));assert.ok(!JSON.stringify(report).includes(fakeId));
  const publicReport=models(all,{...options,institutional:false}).report;
  assert.equal(publicReport.journeysV2[0].improvement.quote,fakeQuote);
  assert.equal(publicReport.journeysV2[0].improvement.recordId,fakeId);
  assert.ok(!Buffer.from(pdf.renderExecutiveReportPdf(report).bytes).toString('latin1').includes(fakeQuote));
});

test('briefing and comprehensive exports preserve source scope, exact KPI precision and planning boundaries',()=>{
  for(const scope of [all,recent]){
    const {report}=models(scope);
    assert.equal(report.executiveSummary.negativePercent,Number((100*report.executiveSummary.negative/report.metadata.total).toFixed(1)));
    const full=pdf.renderExecutiveReportPdf(report),brief=pdf.renderExecutiveReportPdf(report,{brief:true});
    const contents=Buffer.from(brief.bytes).toString('latin1');
    assert.ok(brief.filename.includes('-briefing-'));assert.ok(brief.pageCount<=8);assert.ok(brief.pageCount<full.pageCount);
    for(const heading of ['Leadership Decision Brief','Strategic Opportunities','Executive Summary','Experience Drivers','Assign reviewers'])assert.ok(contents.includes(heading),heading);
    assert.ok(!contents.includes('Supporting Evidence'));
    if(process.env.ER7_RENDER_DIR)fs.writeFileSync(path.join(process.env.ER7_RENDER_DIR,scope===all?'annual-brief.pdf':'recent-brief.pdf'),brief.bytes);
  }
  const {report}=models(all);
  const full=Buffer.from(pdf.renderExecutiveReportPdf(report).bytes).toString('latin1');
  assert.ok(full.includes('Added payee disappears from transfer workflow'));assert.ok(full.includes('1. Card Decline'));assert.ok(full.includes('1. Login Failure'));assert.ok(full.includes('1. Transfer Failure'));
  assert.ok(full.includes('1  \\(0.5%\\)'));
});
