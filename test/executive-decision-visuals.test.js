'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const root=path.join(__dirname,'..'),read=p=>fs.readFileSync(path.join(root,p),'utf8');
const source=read('data/annual-synthetic.js');
const snapshot=require('../data/annual-classification-review').apply(JSON.parse(source.slice(source.indexOf('{'),source.lastIndexOf('}')+1)).snapshot);
const projection=require('../shared-executive-projection');
const ids=rows=>rows.map(r=>r.id),full={current:null,comparison:null};
const recent={current:['2026-10-03','2026-12-31'],comparison:['2026-07-05','2026-10-02']};
const empty={current:['2027-01-01','2027-01-31'],comparison:null};
const select=range=>snapshot.records.filter(r=>!range||r.feedbackDate>=range[0]&&r.feedbackDate<=range[1]);
function check(scope){
  const rows=select(scope.current),prior=scope.comparison?select(scope.comparison):[],data=projection.project(snapshot,null,scope),v=data.decisionVisuals;
  assert.deepEqual(v.currentIds,ids(rows));assert.deepEqual(v.priorIds,ids(prior));
  for(const [rank,field,sentiment] of [[v.negativeDrivers,'negativeIds','Negative'],[v.positiveDrivers,'positiveIds','Positive']]){
    let previous=Infinity;
    for(const cat of rank){
      const population=rows.filter(r=>r.category===cat.name);
      assert.deepEqual(cat.recordIds,ids(population));assert.deepEqual(cat[field],ids(population.filter(r=>r.sentiment===sentiment)));
      assert.ok(cat[field].length<=previous);previous=cat[field].length;
    }
    assert.equal(rank.reduce((n,r)=>n+r[field].length,0),rows.filter(r=>r.sentiment===sentiment).length);
  }
  const channels=r=>r.touchpoints.length?r.touchpoints:['Unavailable'];
  assert.deepEqual(v.channelMatrix.unknownIds,ids(rows.filter(r=>!r.touchpoints.length)));
  for(const row of v.channelMatrix.rows){
    assert.deepEqual(row.recordIds,ids(rows.filter(r=>r.category===row.name)));
    for(const [i,col] of v.channelMatrix.columns.entries()){
      const expected=rows.filter(r=>r.category===row.name&&channels(r).includes(col.name)),cell=row.cells[i];
      assert.equal(cell.name,col.name);assert.deepEqual(cell.recordIds,ids(expected));assert.deepEqual(cell.negativeIds,ids(expected.filter(r=>r.sentiment==='Negative')));
      assert.equal(new Set(cell.recordIds).size,cell.recordIds.length);
    }
  }
  for(const col of v.channelMatrix.columns)assert.deepEqual(col.recordIds,ids(rows.filter(r=>channels(r).includes(col.name))));
  const migrated=rows.filter(r=>r.digitalSignal&&r.explicitAssistance);
  assert.deepEqual(v.migratedIds,ids(migrated));assert.deepEqual(v.pairedIds,ids(migrated.filter(r=>r.migrations.some(p=>p.origin&&p.destination))));
  for(const route of v.routes)assert.deepEqual(route.recordIds,ids(migrated.filter(r=>r.migrations.some(p=>p.origin===route.origin&&p.destination===route.destination))));
  assert.equal(v.migratedIds.length,data.migration.migrated);
  let previous=Infinity;
  for(const item of v.normalizedMovement){
    const exp=snapshot.experiences.find(e=>e.id===item.id), current=rows.filter(r=>exp.recordIds.includes(r.id)),comparison=prior.filter(r=>exp.recordIds.includes(r.id));
    assert.deepEqual(item.currentRecordIds,exp.recordIds.filter(id=>current.some(r=>r.id===id)));
    assert.deepEqual(item.comparisonRecordIds,exp.recordIds.filter(id=>comparison.some(r=>r.id===id)));
    assert.equal(item.shareChange,100*(current.length/rows.length-comparison.length/prior.length));assert.ok(Math.abs(item.shareChange)<=previous);previous=Math.abs(item.shareChange);
  }
  return data;
}
test('all annual categories, heatmap cells, and paired routes reconcile to the actual reviewed source',()=>{
  const v=check(full).decisionVisuals;
  assert.deepEqual([v.negativeDrivers[0].name,v.negativeDrivers[0].negativeIds.length],['Transfers & Payments',405]);
  assert.deepEqual([v.positiveDrivers[0].name,v.positiveDrivers[0].positiveIds.length],['Branch',357]);
  assert.equal(v.channelMatrix.rows.length,15);assert.equal(v.channelMatrix.columns.length,11);assert.equal(v.channelMatrix.unknownIds.length,1622);
  assert.equal(v.routes.length,7);assert.equal(v.migratedIds.length,222);assert.equal(v.routes[0].recordIds.length,59);
});
test('90-day selected data and unequal period denominators reconcile all chart memberships',()=>{
  const v=check(recent).decisionVisuals;assert.equal(v.currentIds.length,1310);assert.equal(v.priorIds.length,1253);assert.ok(v.normalizedMovement.length);
});
test('empty periods do not produce rates, categories, or invented links',()=>{
  const v=check(empty).decisionVisuals;assert.deepEqual(v.negativeDrivers,[]);assert.deepEqual(v.positiveDrivers,[]);assert.deepEqual(v.channelMatrix.rows,[]);assert.deepEqual(v.routes,[]);assert.deepEqual(v.normalizedMovement,[]);
});
test('multi-channel records and repeated route pairs count once per cell or pair; incomplete route stays unpaired',()=>{
  const rows=[{id:'a',category:'A',sentiment:'Negative',touchpoints:['Mobile App','Mobile App','Chat'],digitalSignal:true,explicitAssistance:true,migrations:[{origin:'Mobile App',destination:'Chat'},{origin:'Mobile App',destination:'Chat'},{origin:'Mobile App',destination:'Branch'}]},
    {id:'b',category:'A',sentiment:'Positive',touchpoints:[],digitalSignal:true,explicitAssistance:true,migrations:[{origin:'Mobile App'}]},
    {id:'c',category:'B',sentiment:'Negative',touchpoints:['Chat'],digitalSignal:false,explicitAssistance:true,migrations:[{origin:'Mobile App',destination:'Chat'}]}];
  const v=projection.decisionVisuals(rows,[],[]);
  assert.deepEqual(v.migratedIds,['a','b']);assert.deepEqual(v.pairedIds,['a']);assert.deepEqual(v.channelMatrix.unknownIds,['b']);
  assert.equal(v.routes.length,2);assert.ok(v.routes.every(r=>r.recordIds.length===1&&r.recordIds[0]==='a'));
  assert.deepEqual(v.channelMatrix.columns.find(c=>c.name==='Mobile App').recordIds,['a']);
});
// Minimal DOM harness exercises actual renderer functions and handlers, not browser layout.
class Node{
  constructor(tag,value,cls){this.tag=tag;this.value=value;this.className=cls;this.children=[];this.dataset={};this.style={};this.attrs={};this.handlers={};this.hidden=false;}
  append(...children){this.children.push(...children);}
  setAttribute(k,v){this.attrs[k]=v;}
  addEventListener(k,v){this.handlers[k]=v;}
  click(){this.handlers.click?.();}
}
function flatten(node){return node instanceof Node?[node,...node.children.flatMap(flatten)]:[];}
function harness(scope){
  const data=projection.project(snapshot,null,scope),events=[],canvas=new Node('main');
  const ctx={data,records:data.records,scope,el:(t,v,c)=>new Node(t,v,c),add:(p,...c)=>{p.append(...c);return p;},
    format:v=>v.toLocaleString('en-US'),percent:(n,d,places=0)=>d?(100*n/d).toFixed(places)+'%':'—',
    currentContext:()=>scope.current?'Current period':'All Data',comparisonContext:()=>'Prior period',dateLabel:r=>r?.join(' – ')||'All Data',
    movementGroups:r=>[{label:'Current',recordIds:r.currentRecordIds},{label:'Comparison',recordIds:r.comparisonRecordIds,comparison:true}],
    closeEvidence:()=>{},openEvidence:(title,groups,button)=>events.push({title,groups,button})};
  const js=read('executive-workspace/workspace.js');
  vm.createContext(ctx);
  vm.runInContext(js.slice(js.indexOf('function chartRow('),js.indexOf('function renderSentiment('))+
    js.slice(js.indexOf('function decisionEvidence('),js.indexOf('function renderDomains('))+
    js.slice(js.indexOf('function renderMovementVisual('),js.indexOf('function renderMigrationVisual(')),ctx);
  return {ctx,canvas,events,data};
}
test('actual driver, channel and route chart clicks open exact numerator and denominator records',()=>{
  for(const scope of [full,recent]){
    const {ctx,canvas,events,data}=harness(scope),v=data.decisionVisuals;
    ctx.renderDecisionDrivers(canvas);ctx.renderChannelMatrix(canvas);ctx.renderPairedRoutes(canvas);
    const nodes=flatten(canvas);
    const charts=nodes.filter(n=>n.className==='chart-row');
    const expected=[...v.negativeDrivers.slice(0,6).map(r=>[r.negativeIds,r.recordIds]),...v.positiveDrivers.slice(0,6).map(r=>[r.positiveIds,r.recordIds]),...v.routes.map(r=>[r.recordIds,v.migratedIds])];
    assert.equal(charts.length,expected.length);
    for(const [i,button] of charts.entries()){button.click();assert.deepEqual(events.at(-1).groups[0].recordIds,expected[i][0]);assert.deepEqual(events.at(-1).groups[1].recordIds,expected[i][1]);}
    const cells=nodes.filter(n=>n.className==='decision-cell'),all=v.channelMatrix.rows.flatMap(r=>r.cells).filter(c=>c.recordIds.length);
    assert.equal(cells.length,all.length);
    for(const [i,button] of cells.entries()){button.click();const e=events.at(-1);assert.deepEqual(e.groups[0].recordIds,all[i].negativeIds);assert.deepEqual(e.groups[1].recordIds,all[i].recordIds);}
    const more=nodes.find(n=>n.className==='chart-more');assert.ok(more);more.click();assert.equal(more.attrs['aria-expanded'],'true');more.click();assert.equal(more.attrs['aria-expanded'],'false');
  }
});
test('actual movement chart uses normalized bar lengths and both period denominators',()=>{
  const {ctx,canvas,events,data}=harness(recent);ctx.renderMovementVisual(canvas);
  const nodes=flatten(canvas),buttons=nodes.filter(n=>n.className?.includes('decision-movement-row')),rows=data.decisionVisuals.normalizedMovement;
  const max=Math.max(...rows.flatMap(r=>[r.currentPrevalence,r.comparisonPrevalence]),.0001);
  assert.equal(buttons.length,Math.min(5,rows.length));
  for(const [i,b] of buttons.entries()){
    const row=rows[i],bars=flatten(b).filter(n=>n.className==='chart-fill');
    assert.equal(bars[0].style.width,100*(row.currentCount/data.periodTotals.current)/max+'%');
    assert.equal(bars[1].style.width,100*(row.comparisonCount/data.periodTotals.comparison)/max+'%');
    b.click();const groups=events.at(-1).groups;
    assert.deepEqual(groups[0].recordIds,row.currentRecordIds);assert.deepEqual(groups[1].recordIds,row.comparisonRecordIds);
    assert.deepEqual(groups[2].recordIds,data.decisionVisuals.currentIds);assert.deepEqual(groups[3].recordIds,data.decisionVisuals.priorIds);
    assert.equal(groups[3].comparison,true);
  }
  const more=nodes.find(n=>n.className==='chart-more');if(more){more.click();assert.equal(flatten(canvas).filter(n=>n.className?.includes('decision-movement-row')).length,rows.length);}
});
