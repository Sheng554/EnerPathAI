import type { ScenarioDraftInput, ScenarioEvaluationBundle } from '@/services/contracts/ServiceAdapter';

export interface QuoteRecalculationInput {
  id: string;
  confirmed: boolean;
  capacityKwp: number | null;
  /** null means an incomplete quotation, never a zero-cost installation. */
  systemCapexRm: number | null;
}

function nonNegative(value: number | null, label: string) {
  if (value !== null && (!Number.isFinite(value) || value < 0)) throw new RangeError(`${label} must be non-negative or explicitly unknown.`);
}

/** P04 passes normalised quote inputs; confirmation never changes approval or installed state. */
export function quoteRecalculationDraft(source: ScenarioDraftInput, quote: QuoteRecalculationInput): ScenarioDraftInput {
  if (!quote.id.trim()) throw new RangeError('Quote reference is required.');
  nonNegative(quote.capacityKwp, 'Quote capacity');
  nonNegative(quote.systemCapexRm, 'Quote cost');
  const draft = structuredClone(source);
  const oldCapacity = draft.financeInput.energy.generation.capacityKwp;
  const ratio = oldCapacity ? (draft.financeInput.energy.inverterCapacityKwac ?? oldCapacity * 0.9) / oldCapacity : 0.9;
  draft.financeInput.energy.generation.capacityKwp = quote.capacityKwp;
  draft.financeInput.energy.inverterCapacityKwac = quote.capacityKwp === null ? null : quote.capacityKwp * ratio;
  draft.policyInput.acCapacityKw = draft.financeInput.energy.inverterCapacityKwac;
  draft.financeInput.systemCapexRm = quote.systemCapexRm;
  draft.layoutDraft = undefined;
  draft.inputEvidence = { ...draft.inputEvidence, quote: { value: quote.id, unknown: !quote.confirmed, origin: 'DOCUMENT', quality: 'ASSUMED', sourceLabel: `${quote.confirmed ? 'User-confirmed' : 'Unconfirmed'} quote; supplier scope and engineering remain subject to review` } };
  return draft;
}

/** Monitoring supplies explicit stress factors; observations never silently calibrate the installed baseline. */
export function monitoringStressDraft(source: ScenarioDraftInput, stress: { observationId: string; demandFactor: number; resourceFactor: number }): ScenarioDraftInput {
  nonNegative(stress.demandFactor, 'Demand factor');
  nonNegative(stress.resourceFactor, 'Resource factor');
  if (!stress.observationId.trim()) throw new RangeError('Observation reference is required.');
  const draft = structuredClone(source);
  const energy = draft.financeInput.energy;
  energy.annualDemandKwh = energy.annualDemandKwh === null ? null : energy.annualDemandKwh * stress.demandFactor;
  energy.monthlyDemandKwh = energy.monthlyDemandKwh?.map(value => value * stress.demandFactor) ?? null;
  energy.generation.weatherFactor = stress.resourceFactor;
  draft.inputEvidence = { ...draft.inputEvidence, monitoringStress: { value: stress.observationId, unknown: false, origin: 'MODEL', quality: 'ASSUMED', sourceLabel: `Isolated stress scenario: demand ×${stress.demandFactor}, solar resource ×${stress.resourceFactor}; not an observed fault or approved revision` } };
  return draft;
}

export function financingAlternatives(source: ScenarioDraftInput, loanOutcome: 'DECLINED' | 'PENDING'): ScenarioDraftInput[] {
  if (loanOutcome !== 'DECLINED') return [];
  return (['CASH', 'PPA'] as const).map(model => {
    const draft = structuredClone(source);
    draft.financeInput.financingModel = model;
    draft.policyInput.financingArranged = false;
    if (model === 'PPA') { draft.financeInput.energy.exportArrangement = 'SELCO'; draft.policyVersionIds = ['SELCO-2026']; draft.policyInput.requestedContractYears = draft.financeInput.assumptions.ppaTermYears; }
    return draft;
  });
}

function freeze<T>(value: T): Readonly<T> {
  if (value && typeof value === 'object') { for (const child of Object.values(value)) freeze(child); Object.freeze(value); }
  return value;
}

/** P04 report/decision input: callers retain the exact revision rather than reading changing active state. */
export function financialSnapshot(bundle: ScenarioEvaluationBundle) {
  return freeze(structuredClone({ projectId: bundle.projectId, scenarioId: bundle.scenarioId, revision: bundle.revision, inputHash: bundle.inputHash,
    calculationVersion: bundle.calculationVersion, policyVersionIds: bundle.scenarioInput.policyVersionIds,
    tariffVersionId: bundle.tariff.tariffVersionId, assessmentRevision: bundle.scenarioInput.assessmentRevision,
    finance: bundle.finance, result: bundle.result, energy: bundle.energy }));
}

/** Reusable counts only. P05 must apply consent, aggregation and suppression before any regional release. */
export function regionalConstraintSummary(bundle: ScenarioEvaluationBundle) {
  return { screening: bundle.result.screening, blockerCount: bundle.blockers.length,
    spatialUnknownCount: bundle.spatial?.unknownLayerKinds.length ?? 0,
    layoutConflictCount: bundle.layout?.conflicts.length ?? 0 };
}
