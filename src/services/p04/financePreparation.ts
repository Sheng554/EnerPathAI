import type raw from '@/fixtures/enerpath.v1.json';
import type { Snapshot } from './canonical';
import type { ScenarioDraftInput } from '@/services/contracts/ServiceAdapter';
import { readSavedEvaluationInput } from '@/features/studio/snapshots';

type FixtureFinance = (typeof raw)['financeApplication'];
type Amount = 'requestedRm' | 'equityRm' | 'monthlyPaymentRm' | 'minOperatingReserveRm' | 'liquidityAfterEquityRm' | 'cashPurchaseFundingGapRm';
export type FinancePreparation = Omit<FixtureFinance, Amount> & Record<Amount, number | null>;

/** Preparation is not an application submission or an approval. Unknown amounts stay unknown. */
export function financePreparation(saved: Snapshot, template: FixtureFinance, assessment?: ScenarioDraftInput): FinancePreparation | null {
  if (saved.status !== 'SAVED' || saved.input.financingModel !== 'LOAN' || saved.input.assets.some((asset) => asset.state === 'INSTALLED')) return null;
  const captured = readSavedEvaluationInput(saved.id);
  const exact = assessment ?? (captured?.projectId === saved.input.projectId && captured.scenarioId === saved.input.scenarioId && captured.revision === saved.input.revision ? captured.scenarioInput : undefined);
  const input = exact?.financeInput;
  const equity = saved.result.upfrontRm.value;
  const capacity = saved.result.capacityKwp.value;
  const capex = input ? input.systemCapexRm !== undefined ? input.systemCapexRm : capacity == null ? null : capacity * input.assumptions.capexRmPerKwp : null;
  const principal = capex != null && equity != null ? capex - equity : null;
  const cash = input?.financingCashRm ?? null;
  const reserve = input?.operatingReserveRm ?? null;
  const budget = input?.approvedEquityBudgetRm ?? null;
  const deployable = cash == null || reserve == null || budget == null ? null : Math.min(budget, Math.max(0, cash - reserve));
  return {
    ...template,
    id: `FIN-${saved.id}`,
    scenarioId: saved.input.scenarioId,
    state: 'MISSING_DOCUMENTS',
    approved: false,
    lenderDisplay: 'Lender not selected',
    documents: template.documents.map((document) => ({ ...document, state: 'MISSING' })),
    requestedRm: principal != null && Number.isFinite(principal) && principal > 0 ? principal : null,
    equityRm: equity,
    monthlyPaymentRm: saved.result.monthlyDebtRm.value,
    minOperatingReserveRm: reserve,
    liquidityAfterEquityRm: cash == null || equity == null ? null : cash - equity,
    cashPurchaseFundingGapRm: capex == null || deployable == null ? null : Math.max(0, capex - deployable),
  };
}
