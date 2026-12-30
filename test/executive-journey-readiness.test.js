'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const root=path.join(__dirname,'..'),read=p=>fs.readFileSync(path.join(root,p),'utf8');
const source=read('data/annual-synthetic.js');
const snapshot=require('../data/annual-classification-review').apply(JSON.parse(source.slice(source.indexOf('{'),source.lastIndexOf('}')+1)).snapshot);
snapshot.meta={startDate:'2026-01-01',endDate:'2026-12-31'};
const projection=require('../shared-executive-projection');
const report=require('../executive-workspace/report-adapter'),pdf=require('../executive-workspace/report-pdf');
const full={current:null,comparison:null},recent={current:['2026-10-03','2026-12-31'],comparison:['2026-07-05','2026-10-02']};
const context={window:{}};vm.createContext(context);for(const f of ['model','metrics','improvement'])vm.runInContext(read('executive-workspace/journey/'+f+'.js'),context);
const model=context.window.FEEDBACK_JOURNEY_MODEL_V2,metrics=context.window.FEEDBACK_JOURNEY_METRICS_V2;
const measure=scope=>{const period=scope.current?{startDate:scope.current[0],endDate:scope.current[1]}:null;return metrics.measure(model.project(snapshot.linkedJourneys,{period})).journeys;};
const annual=measure(full),narrow=measure(recent);
test('friction candidates are unique, scoped negative or high-effort records, not positive theme volume',()=>{
  for(const scope of [full,recent,{current:['2027-01-01','2027-01-31'],comparison:null}]){
    const data=projection.project(snapshot,null,scope),lookup=new Map(data.records.map(r=>[r.id,r]));
    for(const e of snapshot.experiences){const ids=e.recordIds.filter(id=>lookup.has(id));const expected=ids.filter(id=>lookup.get(id).sentiment==='Negative'||lookup.get(id).effort==='High');const actual=data.journeyFriction.find(x=>x.id===e.id);
      if(!expected.length){assert.equal(actual,undefined);continue;}
      assert.deepEqual(actual.frictionIds,expected);assert.deepEqual(actual.recordIds,ids);assert.equal(actual.frictionCount,expected.length);
    }
    for(let i=1;i<data.journeyFriction.length;i++)assert.ok(data.journeyFriction[i-1].frictionCount>=data.journeyFriction[i].frictionCount);
  }
  const data=projection.project(snapshot,null,full);
  assert.deepEqual(data.journeyFriction.slice(0,3).map(r=>r.name),['Transfer Failure','Card Decline','Login Failure']);
  const employee=data.journeyFriction.find(r=>r.name==='Employee Interaction');
  assert.equal(employee.count,72);assert.equal(employee.frictionCount,16);assert.ok(!data.journeyFriction.slice(0,5).includes(employee));
  const synthetic=projection.journeyFriction([{id:'a',sentiment:'Positive',effort:'Low',priority:'High'},{id:'b',sentiment:'Negative',effort:'High',priority:'High'}],[{id:'a',name:'Positive only',recordIds:['a']},{id:'b',name:'Mixed',recordIds:['a','b','b']}]);
  assert.equal(synthetic.length,1);assert.deepEqual(synthetic[0].frictionIds,['b']);assert.equal(synthetic[0].count,2);
});
test('existing linked qualification remains six annual maps and no qualified 90-day maps',()=>{
  assert.equal(annual.length,6);assert.ok(annual.every(j=>j.mapQualification.status==='qualified'));
  assert.ok(narrow.every(j=>j.mapQualification.status==='insufficientCoverage'));
});
test('outcome buckets partition all selected episodes without treating missing outcomes as failures',()=>{
  for(const journey of [...annual,...narrow]){
    for(const dimension of [journey.outcomes.issueResolution,journey.outcomes.objectiveCompletion]){
      const total=journey.population.episodes.value;
      const counts=Object.values(dimension.buckets).map(b=>b.count),missing=Object.values(dimension.availability);
      assert.equal([...counts,...missing].reduce((n,m)=>n+m.value,0),total);
      assert.equal(counts.reduce((n,m)=>n+m.value,0),dimension.knownCount.value);
      const all=[...counts,...missing].flatMap(m=>m.membership.numerator.memberIds);
      assert.equal(new Set(all).size,total);assert.equal(all.length,total);
    }
  }
  const transfer=annual.find(j=>j.name==='Online transfer'),d=transfer.outcomes.issueResolution;
  assert.equal(transfer.population.episodes.value,6);assert.equal(d.buckets.resolved.count.value,2);assert.equal(d.knownCount.value,2);assert.equal(d.availability.unrecorded.value,4);assert.equal(d.buckets.resolved.share.value,1);
});
class Node {
  constructor(tag,text,cls){this.tag=tag;this.textContent=text??'';this.className=cls??'';this.children=[];this.dataset={};this.style={};this.attrs={};this.handlers={};this.hidden=false;this.isConnected=true;}
  append(...children){this.children.push(...children);}
  replaceChildren(...children){this.children=children;}
  setAttribute(k,v){this.attrs[k]=v;}
  addEventListener(k,v){this.handlers[k]=v;}
  click(){if(!this.disabled)this.handlers.click?.();}
  focus(){this.focused=true;}
  get childElementCount(){return this.children.length;}
  querySelector(selector){return flatten(this).find(n=>n.className.split(' ').includes(selector.slice(1)));}
  querySelectorAll(selector){return flatten(this).filter(n=>selector==='input[type=checkbox]'&&n.tag==='input'&&n.type==='checkbox');}
}
function flatten(n){return n instanceof Node?[n,...n.children.flatMap(flatten)]:[];}
function text(n){return flatten(n).map(x=>x.textContent).join(' ');}
test('actual outcome panel emphasizes confirmed cohort count, known coverage, and separate known-only rate',()=>{
  const js=read('executive-workspace/journey/view.js'),events=[];
  const ctx={node:(t,v,c)=>new Node(t,v,c),countText:x=>String(x),valueText:m=>m.availability==='available'?(m.unit==='share'?100*m.value+'%':String(m.value)):'Unavailable',
    ratioText:(m,label)=>m.membership.denominator?.memberIds.length?`${m.membership.numerator.memberIds.length} of ${m.membership.denominator.memberIds.length} ${label}`:'No '+label,
    evidence:{control:(label,metric,content,cls)=>{const b=new Node('button',label,cls);b.append(...content);b.addEventListener('click',()=>events.push(metric));return b;}}};
  vm.createContext(ctx);vm.runInContext(js.slice(js.indexOf('  const outcomeLabels ='),js.indexOf('  function leadingFriction'))+js.slice(js.indexOf('  function outcomeCoverage('),js.indexOf('  const intersectionLabels')),ctx);
  const transfer=annual.find(j=>j.name==='Online transfer'),dimension=transfer.outcomes.issueResolution;
  const panel=ctx.outcomePanel('Issue Resolution',dimension,'resolved',transfer.population.episodes,ctx.evidence);
  assert.match(text(panel),/2 of 6 selected journeys confirmed/);assert.match(text(panel),/2 of 6 outcomes known · 4 not known/);assert.match(text(panel),/Among known outcomes only: 100% \(2 of 2 known outcomes\)/);
  const buttons=flatten(panel).filter(n=>n.tag==='button');
  for(const label of ['Issue Resolution confirmed count','Issue Resolution known outcomes','Issue Resolution known-outcome share'])buttons.find(n=>n.textContent===label).click();
  assert.equal(events[0],dimension.buckets.resolved.count);assert.equal(events[1],dimension.knownCount);assert.equal(events[2],dimension.buckets.resolved.share);
  const short=narrow.find(j=>j.name==='Online transfer'),shortPanel=ctx.outcomePanel('Issue Resolution',short.outcomes.issueResolution,'resolved',short.population.episodes,ctx.evidence);
  assert.match(text(shortPanel),/0 of 1 selected journeys confirmed/);assert.match(text(shortPanel),/0 of 1 outcomes known · 1 not known/);assert.match(text(shortPanel),/Among known outcomes only: Unavailable/);
});
test('actual selection renders exact friction evidence, keeps narrow dates, and changes all workspaces only on explicit action',()=>{
  const js=read('executive-workspace/workspace.js'),panel=new Node('div'),frictionTarget=new Node('div'),frictionChoices=new Node('div'),scope=structuredClone(recent),events=[],rendered=[];
  const fields=Object.fromEntries(['journeySummary','periodPreset','compareEnabled','journeySectionHeading'].map(id=>[id,new Node('div')]));
  fields.periodPreset.value='90';fields.compareEnabled.checked=true;
  const preview={isReady:()=>true,prepare:range=>{
    const observed=model.project(snapshot.linkedJourneys,{period:range?{startDate:range[0],endDate:range[1]}:null});
    const calculated=metrics.measure(observed),by=new Map(observed.journeys.map(j=>[j.definition.mainExperienceId,calculated.journeys.find(m=>m.journeyId===j.definition.journeyId)]));
    return {eligibility:id=>{const j=by.get(id);return j?{supported:j.mapQualification.status==='qualified',reason:'Coverage check',counts:j.counts}:{supported:false,reason:'No linked data'};},coverage:()=>undefined,limitedEvidence:()=>[],render:ids=>rendered.push(ids)};
  }};
  const data=projection.project(snapshot,null,scope);
  const ctx={data,scope,window:{DemoJourneyPreview:preview},institutional:false,el:(t,v,c)=>new Node(t,v,c),add:(p,...c)=>{p.append(...c);return p;},format:x=>String(x),
    document:{getElementById:id=>fields[id]},currentContext:()=> 'Selected dates',dateLabel:()=> 'Selected dates',closeEvidence:()=>{},configureDates:()=>events.push('configure'),
    refreshPeriod:()=>events.push('refresh'),byId:new Map(snapshot.records.map(r=>[r.id,r])),
    evidenceAction:(label,title,groups)=>{let b=new Node('button',label,'evidence-action');b.addEventListener('click',()=>events.push(groups));return b;}};
  vm.createContext(ctx);vm.runInContext(js.slice(js.indexOf('function setJourneySelection('),js.indexOf('function setJourneys(')),ctx);ctx.setJourneySelection(panel,frictionTarget,frictionChoices);
  assert.equal(fields.periodPreset.value,'90');assert.equal(fields.compareEnabled.checked,true);assert.equal(events.length,0);
  const nodes=flatten(panel),button=nodes.find(n=>n.className==='pain-point-generate'),scopeOption=nodes.find(n=>n.className==='journey-scope-option');
  assert.equal(button.disabled,true);assert.equal(scopeOption.hidden,false);assert.match(text(scopeOption),/3 of the selected unavailable experiences qualify/);
  const row=nodes.find(n=>n.className==='pain-point-candidate'),expected=data.journeyFriction[0];
  assert.equal(row.dataset.experience,expected.name);flatten(row).find(n=>n.className==='evidence-action').click();
  assert.deepEqual(events[0][0].recordIds,expected.frictionIds);assert.deepEqual(events[0][1].recordIds,expected.recordIds);
  flatten(scopeOption).find(n=>n.tag==='button').click();
  assert.equal(ctx.scope.current,null);assert.equal(ctx.scope.comparison,null);assert.equal(fields.periodPreset.value,'all');assert.equal(fields.compareEnabled.checked,false);assert.deepEqual(events.slice(1),['configure','refresh']);assert.equal(fields.journeySectionHeading.focused,true);
  assert.equal(rendered.length,0);
});
test('executive report with generated maps discloses full-cohort coverage; PDF still renders',()=>{
  const journey=annual.find(j=>j.name==='Online transfer');
  const data=projection.project(snapshot,null,full);
  const result=report.build(data,{journeysV2:[{journey,period:'All Data',opportunity:null,scenario:{results:null,assumptions:{}}}]});
  assert.match(result.journeysV2[0].overview.join(' '),/Issue resolution: 2 of 6 selected journeys confirmed; 2 of 6 outcomes known, 4 not known. Known-only share: 100% \(2 of 2 known outcomes\)/);
  const rendered=pdf.renderExecutiveReportPdf(result);assert.ok(rendered.pageCount>0);assert.ok(Buffer.from(rendered.bytes).toString('latin1').endsWith('%%EOF'));
});
