'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const root=path.join(__dirname,'..'),read=p=>fs.readFileSync(path.join(root,p),'utf8');
const source=read('data/annual-synthetic.js'),raw=JSON.parse(source.slice(source.indexOf('{'),source.lastIndexOf('}')+1));
let mounted;const boot={window:{FEEDBACK_PUBLIC_ANNUAL:raw},document:{getElementById:()=>({})},mountExecutiveWorkspace:(_host,s,options)=>{mounted={s,options};}};
vm.createContext(boot);vm.runInContext(read('data/annual-classification-review.js'),boot);vm.runInContext(read('public-demo.js'),boot);
const snapshot=mounted.s,model=require('../strategic-workspace/model').build(snapshot,mounted.options.strategic);
const domain=require('../strategic-workspace/planning'),report=require('../strategic-workspace/strategic-report');
const guideCtx={window:{}};vm.createContext(guideCtx);vm.runInContext(read('strategic-workspace/guide.js'),guideCtx);const guide=guideCtx.window.STRATEGIC_GUIDE;
const id=model.cases[0].id,item=model.cases[0];
const auth=role=>({actor:'Test reviewer',role,rationale:'Synthetic test only',confirm:true});
function context(s,objectives='Test objective'){return s.saveContext({contextRevision:s.snapshot().contexts.length,objectives});}
function select(s){
  const current=s.snapshot(),r=current.contexts.length,state=current.cases[id],base={contextRevision:r,relevance:'Test relevance',assessment:'Test assessment',...auth(domain.strategy)};
  let a=s.assess(id,{...base,assessmentRevision:state.assessments.length,action:'investigate'});
  s.investigate(id,{contextRevision:r,investigationRevision:state.investigations.length,symptoms:'Observed feedback',requirements:'Inspect process'});
  a=s.assess(id,{...base,assessmentRevision:a.revision,action:'validate'});
  s.assess(id,{...base,assessmentRevision:a.revision,action:'select'});
}
function proposal(s,name='Review transfer process'){
  const state=s.snapshot().cases[id],p=s.saveProposal(id,{contextRevision:s.snapshot().contexts.length,proposalRevision:state.proposals.length,newRevision:true,
    name,objective:'Understand causes',kind:'Diagnostic review',outcome:'Document findings',scope:'Bounded diagnostic',alternatives:'No change',owner:'Test owner',departments:'Operations',resources:'Review capacity',dependencies:'Source evidence',risks:'Limited capture',conditions:'Review results',timing:'Scheduled',start:'2027-01-01',end:'2027-02-01'});
  return p;
}
function approve(s,p){
  const state=s.snapshot().cases[id],r=s.snapshot().contexts.length;
  const m=s.saveMeasure(id,{contextRevision:r,proposalRevision:p.revision,measureRevision:state.measures.length,name:'Reviewed records',purpose:'Assess evidence',definition:'Reviewed sampled records',unit:'count',calculation:'Other',population:'Eligible feedback',source:'Test source',methodology:'Review',owner:'Test owner',cadence:'Monthly',criteria:'Review before action'});
  return s.decide(id,{contextRevision:r,proposalRevision:p.revision,measureRevision:m.revision,action:'approve',reviewed:true,conditions:true,...auth(domain.leadership)});
}
function release(s,items=s.snapshot().available){
  const snap=s.snapshot();return s.release({contextRevision:snap.contexts.length,releaseRevision:snap.releases.length,available:snap.available,items,reviewed:true,...auth(domain.leadership)});
}
test('whole-dataset strategic receipt reconciles actual reviewed 5000-record fixture and stays unapproved by default',()=>{
  assert.deepEqual(Array.from(model.cases,c=>[c.impactCounts.numerator,c.impactCounts.denominator]),[[91,5000],[20,5000],[222,1868]]);
  assert.equal(model.evidenceReceipt.current.join('/'),'2026-01-01/2026-12-31');assert.equal(model.evidenceReceipt.comparison,null);
  assert.ok(model.cases.every(c=>c.decision.disposition==='pending'));
  const s=domain.create(model);assert.deepEqual(s.snapshot().available,[]);assert.deepEqual(s.snapshot().releases,[]);
  assert.throws(()=>release(s),/context/i);
});
test('new context blocks reuse of old approval, preserves historical release and report, permits newly reviewed revision',()=>{
  const s=domain.create(model);context(s);select(s);const p=proposal(s);approve(s,p);
  assert.deepEqual(s.snapshot().available,[{id,revision:1}]);
  const oldRelease=release(s);const oldReport=report.reportFor(s.snapshot(),1);
  context(s,'New objective');
  assert.deepEqual(s.snapshot().available,[]);assert.deepEqual(s.snapshot().releases[0],oldRelease);
  assert.deepEqual(report.reportFor(s.snapshot(),1),oldReport);
  assert.throws(()=>release(s,[{id,revision:1}]),/Only exact approved/);
  assert.equal(guide.progress(s.snapshot(),item,domain).next.editor,'assessment');
  select(s);const p2=proposal(s,'Revised diagnostic');approve(s,p2);
  assert.deepEqual(s.snapshot().available,[{id,revision:2}]);const released=release(s);assert.equal(released.revision,2);
  assert.deepEqual(s.snapshot().releases[0],oldRelease);
});
test('a newer unapproved initiative and investigation invalidate new-release eligibility but not prior approvals',()=>{
  const s=domain.create(model);context(s);select(s);const p=proposal(s);approve(s,p);assert.equal(s.snapshot().available.length,1);
  proposal(s,'New draft');assert.deepEqual(s.snapshot().available,[]);assert.equal(s.snapshot().cases[id].decisions[0].action,'approve');
  const other=domain.create(model);context(other);select(other);approve(other,proposal(other));
  other.investigate(id,{contextRevision:1,investigationRevision:1,symptoms:'New evidence',requirements:'Investigate'});
  assert.deepEqual(other.snapshot().available,[]);assert.equal(guide.progress(other.snapshot(),item,domain).next.editor,'assessment');
});
test('actual scope notice discloses independent evidence and changes analytics only on explicit action',()=>{
  class Node{constructor(t,v,c){this.tag=t;this.textContent=v||'';this.className=c;this.children=[];this.handlers={};}append(...c){this.children.push(...c);}replaceChildren(){this.children=[];}addEventListener(k,v){this.handlers[k]=v;}focus(){this.focused=true;}}
  const fields=Object.fromEntries(['strategicScopeNotice','periodPreset','compareEnabled','strategicWorkspaceHeading'].map(id=>[id,new Node('div')]));
  const original={current:['2026-10-03','2026-12-31'],comparison:['2026-07-05','2026-10-02']};
  const events=[],ctx={strategic:mounted.options.strategic,fixture:snapshot,scope:structuredClone(original),data:{summary:{total:1310}},document:{getElementById:id=>fields[id]},el:(t,v,c)=>new Node(t,v,c),add:(p,...c)=>{p.append(...c);return p;},format:v=>String(v),dateLabel:r=>r?.join(' to ')||'All Data',configureDates:()=>events.push('configure'),refreshPeriod:()=>events.push('refresh')};
  vm.createContext(ctx);const js=read('executive-workspace/workspace.js');vm.runInContext(js.slice(js.indexOf('function renderStrategicScope('),js.indexOf('function activateWorkspace(')),ctx);ctx.renderStrategicScope();
  assert.deepEqual(ctx.scope,original);
  const section=fields.strategicScopeNotice.children[0];assert.match(section.children[1].textContent,/5000 feedback records/);assert.match(section.children[2].textContent,/1310 selected records/);
  section.children[3].handlers.click();assert.equal(ctx.scope.current,null);assert.equal(ctx.scope.comparison,null);assert.deepEqual(events,['configure','refresh']);
  assert.equal(fields.strategicWorkspaceHeading.focused,true);
});
