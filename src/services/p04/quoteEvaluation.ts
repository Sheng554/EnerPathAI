import type { Overlay } from '@/features/p04/workflow';
import { identityFor, requestEvaluation } from './integration';
import { useJourneys, type DemoQuotation } from './journeys';
import type { ScenarioDraftInput, ScenarioEvaluationBundle } from '../contracts/ServiceAdapter';
import { quoteRecalculationDraft } from '../p02/workflowIntegration';
import { services } from '@/services';
import { useSession } from '@/stores/session';
import { currentResetGeneration } from '@/stores/reset';
import { hashScenarioInputs } from '@/stores/p02Evaluation';
import { resolveProcurementPlan } from './procurementPlan';
import { readSavedEvaluationInput } from '@/features/studio/snapshots';

type EvaluatedPlanSource = {
  snapshotId: string;
  evaluation: Pick<ScenarioEvaluationBundle, 'projectId' | 'scenarioId' | 'revision' | 'scenarioInput'>;
};

export interface SupplierQuoteEvaluation {
  parentSnapshotId: string;
  supplierId: string;
  rfqId: string;
  quoteId: string;
  evaluation: ScenarioEvaluationBundle;
  financing: {
    route: 'bank_loan' | 'ppa' | 'self_funded';
    status: 'REVIEW_REQUIRED';
    estimatedLoanPrincipalRm: number | null;
    estimatedMonthlyDebtRm: number | null;
  };
}

/** Exact-version handoff to P02. Its result can be reviewed before financing proceeds. */
export function buildQuoteScenarioInput(source: EvaluatedPlanSource, quote: DemoQuotation): ScenarioDraftInput {
  const { evaluation } = source;
  if (quote.scenarioVersion !== source.snapshotId || quote.projectId !== evaluation.projectId ||
    (quote.scenarioId != null && quote.scenarioId !== evaluation.scenarioId) ||
    (quote.scenarioRevision != null && quote.scenarioRevision !== evaluation.revision)) {
    throw new Error('The saved scenario and quotation must refer to the same evaluated version.');
  }
  const financingModel = evaluation.scenarioInput.financeInput.financingModel;
  if (!['CASH', 'LOAN', 'PPA'].includes(financingModel) || (financingModel === 'PPA') !== (quote.route === 'ppa')) {
    throw new Error('Quotation terms do not match the saved financing model.');
  }
  assertFinanceTerms(quote);
  const draft = quoteRecalculationDraft(evaluation.scenarioInput, {
    id: quote.id, capacityKwp: quote.capacityKwp, systemCapexRm: quote.capexRm, confirmed: true,
  });
  if (financingModel === 'PPA') {
    draft.financeInput.assumptions.ppaRateRmPerKwh = quote.ppaRateRmPerKwh!;
    draft.financeInput.assumptions.ppaTermYears = quote.ppaTermYears!;
    draft.policyInput.requestedContractYears = quote.ppaTermYears!;
  } else if (quote.annualOmRm != null && quote.includedOmYears === 0 && quote.capexRm != null) {
    draft.financeInput.assumptions.annualOmFraction = quote.annualOmRm / quote.capexRm;
  } else {
    draft.inputLimitations = [...(draft.inputLimitations ?? []), 'Confirm quotation maintenance cost and schedule. The engine is using the saved assumptions for maintenance.'];
  }
  draft.policyInput.financingArranged = false;
  return draft;
}

function assertFinanceTerms(quote: DemoQuotation) {
  if (quote.route === 'ppa') {
    const rate = quote.ppaRateRmPerKwh;
    const term = quote.ppaTermYears;
    if (rate == null || !Number.isFinite(rate) || rate <= 0 || term == null || !Number.isSafeInteger(term) || term <= 0) {
      throw new Error('Confirm the PPA energy rate and contract term before evaluation.');
    }
  } else if (quote.capexRm == null || !Number.isFinite(quote.capexRm) || quote.capexRm <= 0) {
    throw new Error('Confirm the supplier CAPEX before evaluation.');
  }
}
export function selectReceivedQuote(
  o: Overlay,
  quote: DemoQuotation,
  snapshotId: string,
): Overlay {
  if (quote.scenarioVersion !== snapshotId)
    throw new Error('This quotation belongs to a different scenario version.');
  assertFinanceTerms(quote);
  // Validate project ↔ saved version before any shortcut, so a quote from another project is always rejected.
  const identity = identityFor(quote.projectId, snapshotId);
  if (o.quoteEvaluations?.some((evaluation) => evaluation.quoteId === quote.id && evaluation.id === o.quoteDraft)) return o;
  const id = `DEMO-EVALUATION-${quote.id}-${(o.quoteEvaluations?.length ?? 0) + 1}`;
  const requested = requestEvaluation(o, identity, { kind: 'QUOTE_EVALUATION', quoteId: quote.id, capexRm: quote.capexRm, annualOmRm: quote.annualOmRm, includedOmYears: quote.includedOmYears, ...(quote.route === 'ppa' ? { ppaRateRmPerKwh: quote.ppaRateRmPerKwh } : {}), confirmedAssumptions: ['Quotation scope reviewed; unknown costs remain unknown'] }, 'Quotation selected for evaluation');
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
        supplierId: quote.supplierId,
        rfqId: quote.rfqId,
        procurementRoute: quote.route,
        ppaRateRmPerKwh: quote.ppaRateRmPerKwh,
        ppaTermYears: quote.ppaTermYears,
        status: 'PENDING_P02',
        capexRm: quote.capexRm,
        createdAt: new Date().toISOString(),
      },
    ],
  };
}
export function comparableQuoteCost(q: DemoQuotation) {
  return q.route === 'ppa' || q.capexRm == null || q.annualOmRm == null || q.includedOmYears == null
    ? null
    : q.capexRm + Math.max(0, 10 - q.includedOmYears) * q.annualOmRm;
}

/** Run the selected quote through P02 with the saved inputs, without committing a new plan or loan. */
export async function evaluateSelectedSupplierQuote(
  projectId: string,
  snapshotId: string,
  overlay: Overlay,
  studioSource?: EvaluatedPlanSource,
  signal?: AbortSignal,
): Promise<SupplierQuoteEvaluation | null> {
  const role = useSession.getState().role;
  if (role !== 'BUSINESS' && role !== 'DEVELOPER') throw new Error('A business editor must evaluate the selected quotation.');
  const plan = resolveProcurementPlan(projectId, snapshotId, role);
  const selection = overlay.quoteEvaluations?.find(({ id }) => id === overlay.quoteDraft);
  const { quotations, rfqs } = useJourneys.getState();
  const quote = selection && quotations.find(({ id }) => id === selection.quoteId);
  const rfq = quote && rfqs.find(({ id }) => id === quote.rfqId);
  if (!quote || !rfq || selection?.parentSnapshotId !== snapshotId || rfq.projectId !== projectId ||
    rfq.scenarioVersion !== snapshotId || rfq.scenarioId !== plan.scenarioId ||
    (rfq.scenarioRevision != null && rfq.scenarioRevision !== plan.revision) ||
    (quote.supplierId != null && quote.supplierId !== (rfq.supplierId ?? rfq.providerId))) {
    throw new Error('Select a received quotation for this exact saved plan before evaluation.');
  }
  const generation = currentResetGeneration();
  let source = studioSource;
  if (plan.source === 'fixture') {
    const scenarioInput = await services.getScenarioDraft(projectId, plan.scenarioId);
    if (scenarioInput) source = { snapshotId, evaluation: { projectId, scenarioId: plan.scenarioId, revision: plan.revision, scenarioInput } };
  } else if (!source) {
    const evaluation = readSavedEvaluationInput(snapshotId);
    if (evaluation) source = { snapshotId, evaluation };
  }
  if (!source || source.snapshotId !== snapshotId || source.evaluation.projectId !== projectId ||
    source.evaluation.scenarioId !== plan.scenarioId || source.evaluation.revision !== plan.revision) {
    throw new Error('Exact saved evaluation inputs are required. Refresh the saved Studio evaluation before continuing.');
  }
  if (signal?.aborted || currentResetGeneration() !== generation || useSession.getState().role !== role) return null;
  const scenarioInput = buildQuoteScenarioInput(source, quote);
  const request = {
    projectId, scenarioId: plan.scenarioId,
    revision: Math.max(plan.revision, scenarioInput.assessmentRevision ?? 0) + 1,
    inputHash: hashScenarioInputs(scenarioInput), scenarioInput,
  };
  const result = await services.evaluateScenario(request, signal);
  if (signal?.aborted || currentResetGeneration() !== generation || useSession.getState().role !== role) return null;
  const evaluation = result.evaluation;
  if (!evaluation || result.source !== 'COMPUTED' || evaluation.projectId !== projectId ||
    evaluation.scenarioId !== plan.scenarioId || evaluation.revision !== request.revision ||
    evaluation.inputHash !== request.inputHash) {
    throw new Error('The quotation evaluation did not produce a result for the requested draft.');
  }
  const finance = evaluation.finance;
  const route = finance.financingModel === 'LOAN' ? 'bank_loan' : finance.financingModel === 'PPA' ? 'ppa' : 'self_funded';
  return {
    parentSnapshotId: snapshotId, supplierId: rfq.supplierId ?? rfq.providerId, rfqId: rfq.id, quoteId: quote.id,
    evaluation,
    financing: {
      route,
      status: 'REVIEW_REQUIRED' as const,
      estimatedLoanPrincipalRm: route === 'bank_loan' ? finance.loanPrincipalRm : null,
      estimatedMonthlyDebtRm: route === 'bank_loan' ? finance.monthlyDebtRm : null,
    },
  };
}
