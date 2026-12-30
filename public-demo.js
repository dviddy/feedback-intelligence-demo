'use strict';
(function () {
    const data = window.FEEDBACK_PUBLIC_ANNUAL;
    delete window.FEEDBACK_PUBLIC_ANNUAL;
    const snapshot = PublicAnnualClassificationReview.apply(data.snapshot);
    const byId = new Map(snapshot.records.map(record=>[record.id,record]));
    const receipt=data.strategic.evidenceReceipt;
    const links=data.links.map(([recordId,row,source,touchpoint,signalId,start,end])=>{
        const record=byId.get(recordId);
        return {datasetId:receipt.datasetId,binding:receipt.binding,recordId,row,date:record.feedbackDate,source,touchpoint,signalId,start,end,quote:record.text.slice(start,end)};
    });
    for (const item of data.strategic.opportunities) {
        const impact=item.observedImpact;
        impact.evidence=impact.evidence.map(index=>links[index]);
        impact.denominatorEvidence=impact.denominatorEvidence.map(index=>links[index]);
    }
    const strategic=PublicAnnualClassificationReview.reconcileStrategic(snapshot,data.strategic);
    mountExecutiveWorkspace(document.getElementById('host'),snapshot,{strategic,publicDemo:true});
})();
