/* Evidence-reviewed corrections for the public 2026 synthetic snapshot only.
   This is not a classifier or an institutional-data transformation. */
(function(root) {
  'use strict';
  const version = 'ER.9.1';
  const sourceDigest = 'b01375c88f09898431322352415df3d37936310fcd5ac0ca6dd26159666c8480';
  const recordIds = Object.freeze([
    '0017','0141','0159','0249','0348','0646','0723','0768','1904','1909','2098','2382',
    '2566','2666','2671','2727','2940','3095','3156','3393','3397','3452','3524','3544',
    '3863','3869','3902','3941','4040','4058','4195','4213','4286','4486','4558','4884'
  ].map(id => 'JH-SYN-' + id));
  const from = 'Fee Explanation', to = 'Employee Interaction';
  const transferId='JH-SYN-1468', notificationId='JH-SYN-0971', transferSignal='r1469-s1';
  function apply(snapshot) {
    if (snapshot.synthetic !== true || snapshot.sourceDigest !== sourceDigest)
      throw new Error('Synthetic classification review does not match this dataset.');
    if (snapshot.classificationReview)
      throw new Error('Synthetic classification review already applied.');
    const selected = new Set(recordIds), lookup = new Map(snapshot.records.map(r=>[r.id,r]));
    const fee = snapshot.experiences.find(e=>e.id==='tr_021' && e.name===from);
    const employee = snapshot.experiences.find(e=>e.id==='tr_030' && e.name===to);
    if (!fee || !employee || fee.recordIds.length!==71 || employee.recordIds.length!==36)
      throw new Error('Synthetic review membership baseline changed.');
    for (const id of recordIds) {
      const r = lookup.get(id);
      if (!r || r.category!=='Branch' || r.sentiment!=='Positive' ||
        r.trend!==from || r.trends.length!==1 || r.trends[0]!==from ||
        !r.text.includes('The explanation made me feel comfortable asking another question.') ||
        /\b(fees?|charges?)\b/i.test(r.text) ||
        !fee.recordIds.includes(id) || employee.recordIds.includes(id) ||
        fee.phrases.some(p=>p.recordIds.includes(id)))
        throw new Error('Synthetic review evidence changed: '+id);
    }
    const transfer=snapshot.experiences.find(e=>e.id==='tr_010'&&e.name==='Transfer Failure');
    const delay=snapshot.experiences.find(e=>e.id==='tr_033'&&e.name==='Delayed Communication');
    const missing=snapshot.experiences.find(e=>e.id==='tr_032'&&e.name==='Missing Notification');
    const t=lookup.get(transferId), n=lookup.get(notificationId);
    if (!transfer || transfer.recordIds.length!==92 || !transfer.recordIds.includes(transferId) ||
        transfer.phrases.some(p=>p.recordIds.includes(transferId)) || t?.text!=='I was unable to determine whether a recurring transfer had ended or was merely paused.' ||
        t.trends.length!==1 || t.trend!==transfer.name || snapshot.unclassified.some(s=>s.recordId===transferId||s.signalId===transferSignal) ||
        !delay || delay.recordIds.length!==1 || delay.recordIds[0]!==notificationId || delay.phrases.some(p=>p.recordIds.includes(notificationId)) ||
        !missing || missing.recordIds.length!==15 || missing.recordIds.includes(notificationId) || n?.trends.length!==1 || n.trend!==delay.name ||
        !n.text.includes('the usual confirmation notification did not arrive') || !n.text.includes('whether a message is delayed or has not been sent.'))
      throw new Error('Synthetic semantic review baseline changed.');
    return {...snapshot,
      records:snapshot.records.map(r=>selected.has(r.id)?{...r,trends:[to],trend:to}:r.id===transferId?{...r,trends:[],trend:null}:r.id===notificationId?{...r,trends:[missing.name],trend:missing.name}:r),
      experiences:snapshot.experiences.map(e=>e===fee?{...e,recordIds:e.recordIds.filter(id=>!selected.has(id))}:
        e===employee?{...e,recordIds:[...e.recordIds,...recordIds].sort()}:e===transfer?{...e,recordIds:e.recordIds.filter(id=>id!==transferId)}:
        e===delay?{...e,recordIds:[]}:e===missing?{...e,recordIds:[...e.recordIds,notificationId].sort()}:e),
      unclassified:[...snapshot.unclassified,{signalId:transferSignal,recordId:transferId,state:'unclassified',reason:'ambiguous_mechanism'}],
      classificationReview:Object.freeze({version,sourceDigest,correctedRecords:recordIds.length+2,
        description:'38 synthetic comments were reviewed and corrected: 36 helpful branch-service assignments, one ambiguous transfer status moved to Needs More Evidence, and one missing notification reassigned. Original comments and source receipt are unchanged. Strategic transfer evidence uses the reviewed membership.'})
    };
  }
  // Reconcile the public planning projection after link expansion; keep the original receipt immutable.
  function reconcileStrategic(snapshot, strategic) {
    if(snapshot.synthetic!==true || snapshot.classificationReview?.version!==version || strategic.synthetic!==true ||
       strategic.evidenceReceipt?.scope!=='public_synthetic'||strategic.evidenceReceipt.binding!==sourceDigest||strategic.evidenceReceipt.classificationRevision)
      throw new Error('Synthetic strategic review does not match the source receipt.');
    const opportunity=strategic.opportunities.find(o=>o.source.kind==='established_trend'&&o.source.key==='tr_010');
    const impact=opportunity?.observedImpact, expected=snapshot.experiences.find(e=>e.id==='tr_010').recordIds;
    const original=new Set(impact?.evidence.map(link=>link.recordId));
    if(!impact||impact.numerator!==92||impact.denominator!==5000||original.size!==92||!original.has(transferId)||!expected.every(id=>original.has(id))||expected.length!==91||
       impact.evidence.filter(link=>link.recordId===transferId).some(link=>link.signalId!==transferSignal))
      throw new Error('Synthetic strategic membership baseline changed.');
    return {...strategic,evidenceReceipt:{...strategic.evidenceReceipt,classificationRevision:version},opportunities:strategic.opportunities.map(o=>o===opportunity?{...o,observedImpact:{...impact,numerator:expected.length,percent:100*expected.length/impact.denominator,evidence:impact.evidence.filter(link=>link.recordId!==transferId)}}:o)};
  }
  const api = Object.freeze({apply,reconcileStrategic,version,recordIds});
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
  else root.PublicAnnualClassificationReview=api;
})(globalThis);
