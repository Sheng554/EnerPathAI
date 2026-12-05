import type { Overlay } from '@/features/p04/workflow';
export function workflowEvidenceVersion(o: Overlay) {
  return JSON.stringify({ context: o.adoptionContext, documents: [...o.documents].sort(), loan: o.loan,
    property: [o.landlord, o.rentalConsent, o.leaseResolutionEvidence], technical: [o.rfqRecordId, o.inspection],
    contract: [o.contract, o.regulatoryEvidence], corrections: o.observationCorrections, observations: o.importedObservations, settings: o.alertSettings,
    revision: o.revisionDraft && [o.revisionDraft.id, o.revisionDraft.additionalKwp, o.revisionDraft.evidenceVersion] });
}
export function reconcilePendingRequests(o: Overlay): Overlay {
  const integrationRequests = o.integrationRequests?.map((request) => request.status === 'PENDING_EXTERNAL' && request.evidenceVersion !== workflowEvidenceVersion(o) ? { ...request, status: 'STALE' as const } : request);
  return { ...o, integrationRequests, quoteEvaluations: o.quoteEvaluations?.map((evaluation) => evaluation.status === 'PENDING_P02' && integrationRequests?.filter((request) => request.detail.kind === 'QUOTE_EVALUATION' && request.detail.quoteId === evaluation.quoteId).at(-1)?.status === 'STALE' ? { ...evaluation, status: 'STALE' as const } : evaluation) };
}
