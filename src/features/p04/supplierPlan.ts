import { supplierWorkspaceKey, type SupplierRoute } from '@/services/p04/suppliers';
import { procurementArea, resolveProcurementPlan } from '@/services/p04/procurementPlan';
import type { Workspace } from './ui';

export const supplierQuotationQuery = '?workspace=workflow&tab=quotations#solar-suppliers';
export const quotationComparisonQuery = '?workspace=workflow&tab=quotations#quotation-comparison';

export function supplierPlan(w: Workspace) {
  const active = w.o.adoptionContext;
  const scenario = active?.scenarioId ?? w.c.result?.scenarioId ?? w.project.selectedScenarioId;
  const version = active?.version ?? w.snapshotId;
  let saved;
  try {
    const plan = resolveProcurementPlan(w.project.id, version, w.role);
    if (plan.scenarioId === scenario) saved = plan;
  } catch {
    // The read-only planning reference is available before a matching plan is saved.
  }
  const route: SupplierRoute = saved?.route ?? (active?.pathway === 'PPA' || scenario === 'P-PPA' ? 'ppa' : 'purchase');
  const result = w.c.result?.scenarioId === scenario ? w.c.result : w.c.alternatives.find((item) => item.scenarioId === scenario);
  return {
    scenario,
    version,
    route,
    saved: Boolean(saved),
    capacity: saved?.capacity ?? result?.capacityKwp.value ?? null,
    siteArea: procurementArea(w.c),
    nonSolar: active?.pathway === 'PROCUREMENT' || scenario === 'P-GET',
    installed: w.project.status === 'SIMULATED_INSTALLED' || w.o.milestones.includes('MILE-07'),
    future: w.project.mode === 'FUTURE',
    key: supplierWorkspaceKey(w.project.id, version, scenario, route),
    canEdit: w.role === 'BUSINESS' || w.role === 'DEVELOPER',
  };
}
