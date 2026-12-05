import type { Overlay } from '@/features/p04/workflow';
import type { DemoQuotation } from './journeys';
import { identityFor, requestEvaluation } from './integration';
export function selectReceivedQuote(
  o: Overlay,
  quote: DemoQuotation,
  snapshotId: string,
): Overlay {
  if (quote.scenarioVersion !== snapshotId)
    throw new Error('This quotation belongs to a different scenario version.');
  const id = `DEMO-EVALUATION-${quote.id}-${(o.quoteEvaluations?.length ?? 0) + 1}`;
  const requested = requestEvaluation(o, identityFor(quote.projectId, snapshotId), { kind: 'QUOTE_EVALUATION', quoteId: quote.id, capexRm: quote.capexRm, annualOmRm: quote.annualOmRm, includedOmYears: quote.includedOmYears, confirmedAssumptions: ['Quotation scope reviewed; unknown costs remain unknown'] }, 'Quotation selected for evaluation');
  return {
    ...requested,
    quoteDraft: id,
    review: 'REVIEW_REQUIRED',
    quoteEvaluations: [
      ...(o.quoteEvaluations ?? []),
      {
        id,
        quoteId: quote.id,
        parentSnapshotId: snapshotId,
        scenarioVersion: quote.scenarioVersion,
        status: 'PENDING_P02',
        capexRm: quote.capexRm,
        createdAt: new Date().toISOString(),
      },
    ],
  };
}
export function comparableQuoteCost(q: DemoQuotation) {
  return q.capexRm == null || q.annualOmRm == null || q.includedOmYears == null
    ? null
    : q.capexRm + Math.max(0, 10 - q.includedOmYears) * q.annualOmRm;
}
