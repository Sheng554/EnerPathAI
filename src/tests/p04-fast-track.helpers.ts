import { services } from '@/services';
import { hashScenarioInputs } from '@/stores/p02Evaluation';
import { getP04Context } from '@/services/p04/canonical';
import { p04Integration, identityFor } from '@/services/p04/integration';
import { useWorkflow } from '@/features/p04/workflow';
import { useSession } from '@/stores/session';
import type { P04Input } from '@/services/p04/contracts';
let sequence = 0;

export async function fastTrackSource(options: { capacity?: number; model?: 'LOAN' | 'CASH' | 'PPA' | 'PROCUREMENT'; rented?: boolean; selected?: boolean } = {}) {
  const model = options.model ?? 'LOAN', capacity = model === 'PROCUREMENT' ? 0 : options.capacity ?? 200;
  const original = getP04Context('PROJ-A', 'BUSINESS', 'SNAP-A-001');
  const baseScenario = model === 'PPA' ? 'P-PPA' : model === 'PROCUREMENT' ? 'P-GET' : 'P-LOAN';
  const assessment = (await services.getScenarioDraft('PROJ-A', baseScenario))!;
  const scenarioId = `P-FAST-${model}-${capacity}`;
  assessment.identity = { projectId: 'PROJ-A', scenarioId };
  assessment.financeInput.financingModel = model;
  assessment.financeInput.energy.generation.capacityKwp = capacity;
  assessment.financeInput.energy.inverterCapacityKwac = capacity * 0.9;
  assessment.policyInput.acCapacityKw = capacity * 0.9;
  assessment.policyInput.ownership = options.rented ? 'RENTED' : 'OWNED';
  if (model === 'CASH') { assessment.financeInput.financingCashRm = capacity * assessment.financeInput.assumptions.capexRmPerKwp + 100000; assessment.financeInput.approvedEquityBudgetRm = capacity * assessment.financeInput.assumptions.capexRmPerKwp; }
  if (model === 'PROCUREMENT') { assessment.policyInput.getQuotaVerified = true; assessment.policyInput.certificateRightsVerified = true; assessment.policyInput.directTnbAccount = true; assessment.policyInput.officialApprovalVerified = true; }
  const evaluated = await services.evaluateScenario({ projectId: 'PROJ-A', scenarioId, revision: 1, inputHash: hashScenarioInputs(assessment), scenarioInput: assessment });
  if (!evaluated.result) throw new Error('Shared engine did not evaluate the test input.');
  const saved = structuredClone(original.snapshots[0]);
  saved.id = `DEMO-FAST-SAVED-${model}-${capacity}-${++sequence}`;
  saved.input.scenarioId = scenarioId;
  saved.input.financingModel = model;
  saved.input.assets = capacity ? [{ ...saved.input.assets[0], quantity: capacity * 2, capacityKwp: capacity, acCapacityKw: capacity * 0.9 }] : [];
  saved.result = evaluated.result;
  const project = { ...original.project, selectedScenarioId: scenarioId };
  const site = { ...original.site, ownership: { ...original.site.ownership, value: options.rented ? 'RENTED' : 'OWNED' } };
  const input: P04Input = { contractVersion: 'P04-1', project, site, saved, assessment, observations: [], policyBlockers: evaluated.result.blockers,
    ...(options.rented ? { landlord: original.landlord! } : {}),
    ...(model === 'LOAN' ? { evaluatedLoanTerms: { amountRm: evaluated.evaluation!.finance.loanPrincipalRm, tenureMonths: assessment.financeInput.assumptions.loanMonths, annualRatePct: assessment.financeInput.assumptions.loanAnnualRate * 100, conditions: 'Exact evaluated test assumptions' } } : {}),
  };
  p04Integration.provideInput(input);
  const source = identityFor(project.id, saved.id);
  if (options.selected !== false) p04Integration.selectPreferred(source, 'Explicit scenario selection');
  return { source, input };
}
export function manuallyApprove(source: Awaited<ReturnType<typeof fastTrackSource>>['source']) {
  useSession.getState().setRole('BUSINESS');
  useWorkflow.getState().update(source.projectId, source.snapshotId, 'REVIEW_REQUESTED', 'Manual business review request', (o) => ({ ...o, review: 'REQUESTED' }));
  useSession.getState().setRole('APPROVER');
  useWorkflow.getState().update(source.projectId, source.snapshotId, 'INTERNAL_DECISION', 'Human reviewer manually approves this exact version', (o) => ({ ...o, review: 'APPROVED_DEMO' }));
  useSession.getState().setRole('BUSINESS');
}
