'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
const source=read('data/annual-synthetic.js');
const snapshot=require('../data/annual-classification-review').apply(JSON.parse(source.slice(source.indexOf('{'),source.lastIndexOf('}')+1)).snapshot);
snapshot.meta={startDate:'2026-01-01',endDate:'2026-12-31'};
const presentation=require('../shared-executive-projection');
class Field {
  constructor(value=''){this.value=value;this.checked=false;this.hidden=false;this.disabled=false;this.options=[];this.attrs={};this.events={};}
  addEventListener(name,fn){this.events[name]=fn;}
  setAttribute(name,value){this.attrs[name]=value;}
  emit(name){this.events[name]({preventDefault(){}});}
  focus(){this.focused=true;}
  insertBefore(item,before){this.options.splice(this.options.indexOf(before),0,item);}
}
class Option { constructor(text,value){this.textContent=text;this.value=value;} }
function harness(){
  const names=['periodMore','quickCompare','periodPreset','compareEnabled','comparisonPreset','currentStart','currentEnd','comparisonStart','comparisonEnd','dateError','cancelDates','periodForm'];
  const fields=Object.fromEntries(names.map(n=>[n,new Field()]));
  fields.periodPreset.value='all';fields.comparisonPreset.value='previous';
  fields.periodPreset.options=['all','30','90','month-2026-12','q4','custom'].map(x=>new Option(x,x));
  fields.periodMore.options=['','custom','advanced'].map(x=>new Option(x,x));
  const buttons=['all','30','90'].map(key=>Object.assign(new Field(),{dataset:{quickPeriod:key}}));
  let panel=false;const history=[];
  const ctx={document:{getElementById:id=>fields[id],querySelectorAll:selector=>{assert.equal(selector,'[data-quick-period]');return buttons;}},Option,
    fixture:snapshot,presentation,scope:{current:null,comparison:null},
    calendarRanges:{'month-2026-12':['2026-12-01','2026-12-31'],q4:['2026-10-01','2026-12-31']},
    showDateControls:open=>{panel=open;},refreshPeriod:()=>{const data=presentation.project(snapshot,null,ctx.scope);history.push(data.periodTotals);ctx.syncReportingToolbar();}};
  vm.createContext(ctx);
  const js=read('executive-workspace/workspace.js');
  const toolbarStart=js.indexOf("const periodMore = document.getElementById('periodMore');");
  const startup=js.indexOf("\nconfigureDates(); refreshPeriod(); setVisuals(); installToggles();",toolbarStart);
  const toolbarEnd=js.lastIndexOf("document.getElementById('periodPreset').value = 'all';",startup);
  assert.ok(toolbarStart>=0&&toolbarEnd>toolbarStart);
  vm.runInContext(js.slice(js.indexOf('function latestWindow(days = 90)'),js.indexOf('function defaultScope()'))+'\n'+js.slice(toolbarStart,toolbarEnd)+'\nsyncReportingToolbar();',ctx);
  return {ctx,fields,buttons,history,panel:()=>panel};
}
test('quick controls apply current periods without expanding date editor and reflect exact selected evidence',()=>{
  const {ctx,fields,buttons,history,panel}=harness();
  buttons[2].emit('click');
  assert.deepEqual(Array.from(ctx.scope.current),['2026-10-03','2026-12-31']);
  assert.equal(history.at(-1).current,1310);assert.equal(ctx.scope.comparison,null);assert.equal(panel(),false);
  assert.equal(buttons[2].attrs['aria-pressed'],'true');assert.equal(fields.periodMore.value,'');
  fields.quickCompare.emit('click');
  assert.deepEqual(Array.from(ctx.scope.comparison),['2026-07-05','2026-10-02']);
  assert.equal(history.at(-1).comparison,1253);assert.equal(fields.quickCompare.attrs['aria-pressed'],'true');assert.equal(panel(),false);
  buttons[1].emit('click');
  assert.deepEqual(Array.from(ctx.scope.current),['2026-12-02','2026-12-31']);
  assert.deepEqual(Array.from(ctx.scope.comparison),['2026-11-02','2026-12-01']);
  buttons[0].emit('click');
  assert.equal(ctx.scope.current,null);assert.equal(ctx.scope.comparison,null);assert.equal(history.at(-1).current,5000);
  assert.equal(fields.quickCompare.attrs['aria-pressed'],'false');
});
test('compare from All Data chooses an explicit 90-day window; calendar periods apply directly',()=>{
  const {ctx,fields,panel,history}=harness();
  fields.quickCompare.emit('click');assert.equal(history.at(-1).current,1310);assert.equal(history.at(-1).comparison,1253);
  fields.periodMore.value='month-2026-12';fields.periodMore.emit('change');
  assert.deepEqual(Array.from(ctx.scope.current),['2026-12-01','2026-12-31']);
  assert.equal(history.at(-1).current,430);assert.equal(panel(),false);
  assert.equal(fields.periodMore.value,'month-2026-12');
  fields.quickCompare.emit('click');assert.equal(ctx.scope.comparison,null);assert.equal(history.at(-1).comparison,0);
});
test('custom editor does not change applied results until valid submit; invalid overlap and cancel preserve scope',()=>{
  const {ctx,fields,buttons,panel,history}=harness();
  buttons[2].emit('click');const oldCount=history.length;
  fields.periodMore.value='custom';fields.periodMore.emit('change');
  assert.equal(panel(),true);assert.equal(history.length,oldCount);assert.equal(fields.periodPreset.value,'custom');
  fields.currentStart.value='2026-09-25';fields.currentEnd.value='2026-10-05';
  fields.compareEnabled.checked=true;fields.comparisonPreset.value='custom';fields.comparisonStart.value='2026-09-30';fields.comparisonEnd.value='2026-10-02';
  fields.periodForm.emit('submit');assert.equal(fields.dateError.hidden,false);assert.match(fields.dateError.textContent,/non-overlapping/);
  assert.equal(history.length,oldCount);assert.deepEqual(Array.from(ctx.scope.current),['2026-10-03','2026-12-31']);
  fields.cancelDates.emit('click');assert.equal(panel(),false);assert.equal(fields.periodPreset.value,'90');
  fields.periodMore.value='custom';fields.periodMore.emit('change');fields.currentStart.value='2026-09-25';fields.currentEnd.value='2026-10-05';
  fields.periodForm.emit('submit');assert.equal(panel(),false);assert.deepEqual(Array.from(ctx.scope.current),['2026-09-25','2026-10-05']);assert.equal(fields.dateError.hidden,true);
  fields.periodMore.value='custom';fields.periodMore.emit('change');assert.equal(panel(),true);
});
