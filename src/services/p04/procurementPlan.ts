import type { Role } from '@/contracts/domain';
import { useSnapshots } from '@/features/studio/snapshots';
import { getP04Context, type P04Context } from './canonical';
import { supplierWorkspaceKey, type SupplierRoute } from './suppliers';

export function procurementArea(context: P04Context): string {
  if (context.site.id === 'SITE-B') return 'Sedenak, Johor';
  return context.site.name.match(/Kulai|Senai|Sedenak|Johor Bahru|Masai/i)?.[0] ?? '';
}

export function resolveProcurementPlan(projectId: string, snapshotId: string, role: Role) {
  const context = getP04Context(projectId, role, snapshotId);
  const studio = useSnapshots.getState().snapshots.find((snapshot) => snapshot.id === snapshotId && snapshot.projectId === projectId);
  const canonical = context.snapshots.find((snapshot) => snapshot.id === snapshotId);
  const result = studio?.result ?? canonical?.result;
  if (!result || result.projectId !== projectId || (studio && (studio.scenarioId !== result.scenarioId || studio.revision !== result.revision))) {
    throw new Error('A saved scenario version for this project is required.');
  }
  const capacity = result.capacityKwp.value;
  if (context.project.status === 'SIMULATED_INSTALLED' || studio?.pathway?.kind === 'PROCUREMENT'
    || studio?.pathway?.kind === 'BASELINE' || result.scenarioId === 'P-GET' || capacity == null || !(capacity > 0) || !Number.isFinite(capacity)) {
    throw new Error('This workflow requires a saved solar plan for a new installation.');
  }
  const route: SupplierRoute = studio?.pathway?.kind === 'ROOFTOP_PPA' || canonical?.input.financingModel === 'PPA' || result.scenarioId === 'P-PPA' ? 'ppa' : 'purchase';
  return {
    context, projectId, snapshotId, scenarioId: result.scenarioId, revision: result.revision,
    source: studio ? 'studio' as const : 'fixture' as const,
    route, capacity, generationKwh: result.annualGenerationKwh.value,
    siteArea: procurementArea(context), future: context.project.mode === 'FUTURE',
    key: supplierWorkspaceKey(projectId, snapshotId, result.scenarioId, route),
  };
}
