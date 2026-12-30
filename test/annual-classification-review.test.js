'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');
const crypto=require('node:crypto');
const root=path.join(__dirname,'..');
const read=p=>fs.readFileSync(path.join(root,p),'utf8');
const fixtureSource=read('data/annual-synthetic.js');
const fixture=JSON.parse(fixtureSource.slice(fixtureSource.indexOf('{'),fixtureSource.lastIndexOf('}')+1));
const baseline=fixture.snapshot;
const review=require('../data/annual-classification-review');
const project=require('../shared-executive-projection').project;
const report=require('../executive-workspace/report-adapter');
const corrected=review.apply(baseline);
const lookup=new Map(baseline.records.map(r=>[r.id,r]));
function checkMemberships(s){
  const by=new Map(s.records.map(r=>[r.id,r]));
  assert.equal(by.size,5000);
  const exp=new Map(s.experiences.map(e=>[e.name,e]));
  for(const r of s.records){
    for(const f of ['category','sentiment','effort','priority','painPoint','recommendedAction'])
      assert.equal(r[f],r.analysis[f]);
    assert.equal(r.trend,r.trends.length?r.trends.join(' · '):null);
    assert.equal(new Set(r.trends).size,r.trends.length);
    for(const t of r.trends)assert.ok(exp.get(t)?.recordIds.includes(r.id),r.id+' '+t);
  }
  for(const e of s.experiences){
    assert.equal(new Set(e.recordIds).size,e.recordIds.length);
    for(const id of e.recordIds)assert.ok(by.get(id)?.trends.includes(e.name),e.name+' '+id);
    for(const p of e.phrases)for(const id of p.recordIds)assert.ok(e.recordIds.includes(id));
  }
  for(const u of s.unclassified)assert.ok(by.has(u.recordId));
  assert.equal(s.experiences.reduce((n,e)=>n+e.recordIds.length,0),s.classificationReview?732:733);
}
test('all 5,000 record attributes and theme memberships reconcile before and after review',()=>{
  checkMemberships(baseline);checkMemberships(corrected);
  const bytes=Buffer.from(fixtureSource);
  assert.equal(crypto.createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex'),'5f4bca41ef2d6d448a3f199c0d015e1f262dd718');
});
test('exactly the 36 individually reviewed non-fee branch comments move to Employee Interaction',()=>{
  const moved=new Set(review.recordIds);assert.equal(moved.size,36);
  for(const r of corrected.records){
    const original=lookup.get(r.id);
    if(moved.has(r.id))assert.deepEqual(r,{...original,trend:'Employee Interaction',trends:['Employee Interaction']});
    else if(r.id==='JH-SYN-1468')assert.deepEqual(r,{...original,trends:[],trend:null});
    else if(r.id==='JH-SYN-0971')assert.deepEqual(r,{...original,trends:['Missing Notification'],trend:'Missing Notification'});
    else assert.strictEqual(r,original);
  }
  const f=corrected.experiences.find(e=>e.name==='Fee Explanation');
  const e=corrected.experiences.find(e=>e.name==='Employee Interaction');
  assert.equal(f.recordIds.length,35);assert.equal(e.recordIds.length,72);
  assert.ok(f.recordIds.every(id=>/\bfee\b/i.test(lookup.get(id).text)));
  assert.ok(review.recordIds.every(id=>e.recordIds.includes(id)&&!f.recordIds.includes(id)));
  assert.equal(baseline.experiences.find(e=>e.name==='Fee Explanation').recordIds.length,71);
  assert.equal(corrected.classificationReview.correctedRecords,38);
});
test('original raw data, source digest, strategic receipt and linked journey evidence are preserved',()=>{
  for(const key of ['sourceDigest','journeys','linkedJourneys','migrationReview'])assert.strictEqual(corrected[key],baseline[key]);
  const moved=new Set(review.recordIds);
  assert.equal(baseline.linkedJourneys.interactions.filter(i=>review.recordIds.some(id=>JSON.stringify(i).includes(id))).length,0);
  assert.equal(fixture.strategic.evidenceReceipt.binding,corrected.sourceDigest);
  for(const o of fixture.strategic.opportunities)for(const i of o.observedImpact.evidence)assert.ok(!moved.has(fixture.links[i][0]));
  assert.deepEqual(project(corrected,null).summary,project(baseline,null).summary);
  assert.deepEqual(corrected.unclassified.slice(0,-1),baseline.unclassified);
  assert.deepEqual(corrected.unclassified.at(-1),{signalId:'r1469-s1',recordId:'JH-SYN-1468',state:'unclassified',reason:'ambiguous_mechanism'});
  assert.equal(corrected.experiences.find(e=>e.id==='tr_010').recordIds.length,91);
  assert.equal(corrected.experiences.find(e=>e.id==='tr_032').recordIds.length,16);
  assert.equal(corrected.experiences.find(e=>e.id==='tr_033').recordIds.length,0);
});
test('version and baseline guards reject other datasets, altered evidence and repeat application',()=>{
  assert.throws(()=>review.apply({...baseline,synthetic:false}),/does not match/);
  assert.throws(()=>review.apply({...baseline,sourceDigest:'another'}),/does not match/);
  assert.throws(()=>review.apply(corrected),/already applied/);
  const records=baseline.records.map(r=>r.id===review.recordIds[0]?{...r,text:'I was charged a fee.'}:r);
  assert.throws(()=>review.apply({...baseline,records}),/evidence changed/);
  const experiences=baseline.experiences.map(e=>e.name==='Fee Explanation'?{...e,recordIds:e.recordIds.slice(1)}:e);
  assert.throws(()=>review.apply({...baseline,experiences}),/baseline changed/);
});
test('actual public startup mounts corrected snapshot and unchanged original evidence quotes',()=>{
  let mounted;const context={window:{FEEDBACK_PUBLIC_ANNUAL:structuredClone(fixture)},document:{getElementById:()=>({})},mountExecutiveWorkspace:(_host,s,options)=>{mounted={s,options};}};
  vm.createContext(context);
  vm.runInContext(read('data/annual-classification-review.js'),context);
  vm.runInContext(read('public-demo.js'),context);
  assert.equal(mounted.s.classificationReview.correctedRecords,38);
  assert.equal(mounted.options.publicDemo,true);
  assert.equal(mounted.s.records.find(r=>r.id==='JH-SYN-2671').trend,'Employee Interaction');
  for(const o of mounted.options.strategic.opportunities)for(const evidence of [...o.observedImpact.evidence,...o.observedImpact.denominatorEvidence]){
    assert.equal(evidence.quote,lookup.get(evidence.recordId).text.slice(evidence.start,evidence.end));
    assert.equal(evidence.binding,baseline.sourceDigest);
  }
  const html=read('index.html');
  assert.ok(html.indexOf('data/annual-classification-review.js')<html.indexOf('public-demo.js'));
});
test('executive report distinguishes reviewed synthetic assignments from source comments',()=>{
  const data=project({...corrected,meta:{startDate:'2026-01-01',endDate:'2026-12-31'}},null);
  const model=report.build(data);
  assert.match(model.executiveSummary.narrative,/38 synthetic comments were reviewed and corrected/);
  assert.doesNotMatch(report.build(data,{institutional:true}).executiveSummary.narrative,/38 synthetic comments/);
});
