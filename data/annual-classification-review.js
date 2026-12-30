/* Evidence-reviewed corrections for the public 2026 synthetic snapshot only.
   This is not a classifier or an institutional-data transformation. */
(function(root) {
  'use strict';
  const version = 'ER.3.1';
  const sourceDigest = 'b01375c88f09898431322352415df3d37936310fcd5ac0ca6dd26159666c8480';
  const recordIds = Object.freeze([
    '0017','0141','0159','0249','0348','0646','0723','0768','1904','1909','2098','2382',
    '2566','2666','2671','2727','2940','3095','3156','3393','3397','3452','3524','3544',
    '3863','3869','3902','3941','4040','4058','4195','4213','4286','4486','4558','4884'
  ].map(id => 'JH-SYN-' + id));
  const from = 'Fee Explanation', to = 'Employee Interaction';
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
    return {...snapshot,
      records:snapshot.records.map(r=>selected.has(r.id)?{...r,trends:[to],trend:to}:r),
      experiences:snapshot.experiences.map(e=>e===fee?{...e,recordIds:e.recordIds.filter(id=>!selected.has(id))}:
        e===employee?{...e,recordIds:[...e.recordIds,...recordIds].sort()}:e),
      classificationReview:Object.freeze({version,sourceDigest,correctedRecords:recordIds.length,
        description:'36 synthetic comments about helpful branch service were reviewed and assigned to Employee Interaction rather than Fee Explanation. Original comments and source receipt are unchanged.'})
    };
  }
  const api = Object.freeze({apply,version,recordIds});
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
  else root.PublicAnnualClassificationReview=api;
})(globalThis);
