'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const root=path.join(__dirname,'..'),read=p=>fs.readFileSync(path.join(root,p),'utf8');
const source=read('data/annual-synthetic.js'),fixture=JSON.parse(source.slice(source.indexOf('{'),source.lastIndexOf('}')+1));
const review=require('../data/annual-classification-review'),snapshot=review.apply(fixture.snapshot);
// Evidence phrases from manual review of recurring synthetic templates and individual exceptions.
// This is a frozen-fixture regression, not a classifier or a general semantic validation algorithm.
const rules=[
/sign-in screen|rejected my (?:usual )?sign-in|sign-in attempts failed|signing in|still couldn't sign in to the mobile app/i,
/final step kept failing|confirmation page failed to load|both attempts were rejected|transfer was rejected|transfer failed|failed transfer|transfer in online banking failed/i,
/card was unexpectedly declined|card again at the point of sale and it was declined|debit card was declined|card transaction was rejected|card kept being rejected|phoned to ask about the declined card/i,
/long wait at the branch|where I should wait for account assistance|waited in the branch much longer|contact center kept me on hold|spent a considerable amount of my break waiting in the queue|spent a long time on hold|line was longer than I thought it would be/i,
/checkout payment failed|loan payment was unexpectedly rejected|payment failed|debit card was declined|card was unexpectedly declined|card transaction was rejected|card kept being rejected|debit card would not go through|payment terminal wouldn't accept my debit card/i,
/transfer screen froze|mobile app was slow|app later froze/i,
/purchase was delayed|transfer was delayed|delay the transfer/i,
/fee explanation was straightforward|explanation for a transfer fee/i,
/could not tell whether the deposit was accepted|check deposit attempt|could not finish the mobile deposit/i,
/rejected my identity check|online identity check had failed|identity step still rejected|identity verification step rejected/i,
/explanation made me feel comfortable asking another question|employee was very helpful|helpful personal service|appreciated the knowledgeable employee|branch staff made it easy|employee at the branch greeted|employee explained how to check whether a deposit was recorded and offered another way/i,
/confirmation notification never arrived|usual confirmation notification did not arrive/i,
/surprised to see a maintenance fee/i,
/message is delayed or has not been sent/i,
/recipient in online banking because the form kept refreshing/i,
/rejected the recipient at the final save step/i,
/enter the recipient details again because the save step failed/i,
/payee I added in online banking disappeared/i,
/wallet enrollment verification stalled|phone wallet; the verification screen kept looping|digital wallet for the first time and got stuck at the verification step/i,
/would not let me add my debit card to my digital wallet|couldn't finish adding my card to the digital wallet/i,
/digital wallet setup was rejected after I completed the steps/i
];

const ids=['tr_001','tr_010','tr_007','tr_027','tr_011','tr_035','tr_012','tr_021','tr_013','tr_004','tr_030','tr_032','tr_020','tr_033','emerging-c25b857eb7ac895103966758','emerging-ace7d886501db75525df141c','emerging-a6f3f50f2bca485ee62a9fa4','emerging-364a2b38401894e7c65eda50','emerging-8e12ea61b8d13f8449f548e2','emerging-188b9d3ed55fe8e223f8d6d6','emerging-1a9db454b701714a2f613f4b'];
const byRule=new Map(ids.map((id,i)=>[id,rules[i]]));
test('all 732 retained memberships have an explicitly reviewed evidence phrase in the fixed synthetic fixture',()=>{
  const lookup=new Map(snapshot.records.map(r=>[r.id,r]));
  let total=0;assert.equal(snapshot.experiences.length,byRule.size);
  for(const theme of snapshot.experiences){
    const rule=byRule.get(theme.id);assert.ok(rule,theme.id);
    for(const id of theme.recordIds){assert.match(lookup.get(id).text,rule,theme.name+' / '+id);total++;}
  }
  assert.equal(total,732);
  const unclassified=snapshot.unclassified;
  assert.equal(unclassified.length,5769);assert.equal(new Set(unclassified.map(s=>s.signalId)).size,5769);
  assert.equal(new Set(unclassified.map(s=>s.recordId)).size,4312);
});
test('public startup reconciles the strategic receipt with exactly the active reviewed theme evidence and rejects stale or altered membership',()=>{
  let mounted;const context={window:{FEEDBACK_PUBLIC_ANNUAL:structuredClone(fixture)},document:{getElementById:()=>({})},mountExecutiveWorkspace:(_host,s,options)=>{mounted={s,options};}};
  vm.createContext(context);vm.runInContext(read('data/annual-classification-review.js'),context);vm.runInContext(read('public-demo.js'),context);
  const {s,options:{strategic}}=mounted;
  const strategy=require('../strategic-workspace/model'),model=strategy.build(s,strategic);
  const transfer=model.cases.find(c=>c.rule==='established_trend:tr_010'),members=s.experiences.find(e=>e.id==='tr_010').recordIds;
  assert.equal(transfer.impactCounts.numerator,91);
  assert.deepEqual(Array.from(transfer.analysis.observations,r=>r.recordId).sort(),Array.from(members).sort());
  assert.ok(transfer.analysis.denominator.some(r=>r.recordId==='JH-SYN-1468'));
  assert.ok(!transfer.analysis.observations.some(r=>r.recordId==='JH-SYN-1468'));
  assert.match(model.evidenceReceipt.id,/ER\.9\.1$/);
  const stale=structuredClone(strategic);delete stale.evidenceReceipt.classificationRevision;
  assert.throws(()=>strategy.build(s,stale),/classification revision/);
  const altered={...s,experiences:s.experiences.map(e=>e.id==='tr_010'?{...e,recordIds:e.recordIds.slice(1)}:e)};
  assert.throws(()=>strategy.build(altered,strategic),/analytical membership/);
  assert.equal(fixture.strategic.opportunities[0].observedImpact.numerator,92);
});
