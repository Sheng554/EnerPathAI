import type { P04Context, Snapshot, Observation } from './canonical';
import type { Overlay } from '@/features/p04/workflow';
import { isMilestoneCurrent } from '@/features/p04/adoptionRules';

export type OutcomeWorkflow = Partial<Pick<Overlay, 'installationEvidence' | 'commissioningEvidence' | 'revisionParentSnapshotId' | 'importedObservations' | 'demoOperationalReview' | 'milestones' | 'milestoneRecords' | 'adoptionContext'>>;

/** Used by both availability and DTO generation, including direct exports. */
export function outcomeEvidenceIssue(c: P04Context, saved: Snapshot | undefined, workflow?: OutcomeWorkflow): string | null {
  if (!saved) return 'A matching installed scenario version is required.';
  const installed = saved.input.assets.filter((asset) => asset.kind === 'PV' && asset.state === 'INSTALLED');
  const installation = workflow?.installationEvidence;
  const capacity = installation?.capacityKwp ?? (installed.length ? installed.reduce((sum, asset) => sum + (asset.capacityKwp ?? 0), 0) : null);
  if (capacity == null || capacity !== saved.result.capacityKwp.value || workflow?.revisionParentSnapshotId && !installation) return 'Installation must match the selected scenario capacity and version.';
  const commissioning = installed.length && !workflow?.revisionParentSnapshotId ? c.commissioningDate
    : installation && workflow?.commissioningEvidence && workflow.commissioningEvidence.date >= installation.date && workflow.milestones && isMilestoneCurrent(workflow as Overlay, 'MILE-06') ? workflow.commissioningEvidence.date : undefined;
  if (!commissioning || !Number.isFinite(Date.parse(commissioning))) return 'Valid commissioning evidence and current implementation prerequisites are required.';
  const records: Observation[] = [...c.observations, ...(workflow?.importedObservations ?? [])];
  if (!records.length) return 'Import valid energy records after commissioning.';
  if (records.some((record) => record.siteId !== c.site.id || !Number.isFinite(Date.parse(record.periodStart)) || !Number.isFinite(Date.parse(record.periodEnd)) || record.periodStart < commissioning || record.periodEnd < record.periodStart || !Number.isFinite(record.baselineKwh) || record.baselineKwh <= 0 || record.weatherAdjustedKwh != null && (!Number.isFinite(record.weatherAdjustedKwh) || record.weatherAdjustedKwh <= 0) || !Number.isFinite(record.coveragePct) || record.coveragePct < 0 || record.coveragePct > 100 || record.actualKwh != null && (!Number.isFinite(record.actualKwh) || record.actualKwh < 0))) return 'Energy records contain a mismatched site, period, expectation or invalid reading. Review the imported records.';
  if (!records.some((record) => record.actualKwh != null && record.coveragePct > 0)) return 'At least one valid generation reading is required; missing readings are not zero generation.';
  const demo = workflow?.demoOperationalReview;
  if (demo && (demo.source.projectId !== saved.input.projectId || demo.source.snapshotId !== saved.id || demo.source.scenarioId !== saved.input.scenarioId || demo.source.revision !== saved.input.revision || demo.baselineCapacityKwp !== capacity || demo.baselineForecastKwh !== saved.result.annualGenerationKwh.value || demo.observationIds.some((id) => !records.some((record) => record.id === id)))) return 'The operational demonstration records do not match the installed baseline and saved version.';
  return null;
}
