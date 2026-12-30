'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const {monthlyTrend,trendDimensions}=require('../shared-executive-projection');
const row=(id,feedbackDate,sentiment='Negative',effort='High',priority='High')=>({id,feedbackDate,sentiment,effort,priority});
test('months preserve exact numerator, denominator and zero count',()=>{
  const result=monthlyTrend([row('a','2026-01-01'),row('b','2026-01-31','Positive','Low','Low'),row('c','2026-03-12'),row('d',null)]);
  assert.deepEqual(result.buckets.map(b=>b.month),['2026-01','2026-02','2026-03']);
  assert.deepEqual(result.buckets[0].recordIds,['a','b']);
  assert.deepEqual(result.buckets[0].counts,[['a'],['a'],['a'],['b']]);
  assert.equal(result.buckets[1].recordIds.length,0);assert.equal(result.undated,1);
  assert.equal(trendDimensions.length,4);
});
test('partial selected month excludes outside-scope records',()=>{
  const result=monthlyTrend([row('a','2026-01-01'),row('b','2026-01-20'),row('c','2026-02-01')],['2026-01-15','2026-01-31']);
  assert.deepEqual(result.buckets.map(b=>b.recordIds),[['b']]);
});
test('cross-year window capped to twelve calendar months',()=>{
  const result=monthlyTrend([row('a','2025-01-01'),row('b','2026-02-01')]);
  assert.equal(result.buckets.length,12);assert.equal(result.buckets[0].month,'2025-03');
  assert.equal(result.earlier,2);assert.deepEqual(result.buckets.at(-1).recordIds,['b']);
});
test('missing dates are not imputed',()=>{const r=monthlyTrend([row('a',null)]);assert.equal(r.buckets.length,0);assert.equal(r.undated,1);});
test('invalid range is rejected',()=>assert.throws(()=>monthlyTrend([],['2026-03-01','2026-01-01'])));
test('no-feedback selected month is retained as empty, not a measured zero rate',()=>{const r=monthlyTrend([],['2026-01-01','2026-01-31']);assert.equal(r.buckets.length,1);assert.deepEqual(r.buckets[0].recordIds,[]);});
