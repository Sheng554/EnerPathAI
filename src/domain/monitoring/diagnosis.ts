import type { P04Context, Observation } from '@/services/p04/canonical';
import type { Overlay } from '@/features/p04/workflow';
import { deviation, sustainedPairs } from './p04';
export const demandGrowthEventId = 'DEMO-DEMAND-GROWTH-2028';
export type DiagnosisKind =
  | 'WEATHER_RELATED'
  | 'PERSISTENT_UNDERPERFORMANCE'
  | 'INSUFFICIENT_OBSERVATIONS'
  | 'DEMAND_GROWTH'
  | 'PERFORMANCE_REVIEW'
  | 'OBSERVE';
export function currentObservations(c: P04Context, o?: Overlay): Observation[] {
  return [...c.observations, ...(o?.importedObservations ?? [])].map((r) => {
    const correction = o?.observationCorrections?.[r.periodStart.slice(0, 7)];
    return correction
      ? {
          ...r,
          actualKwh: correction.generationKwh,
          coveragePct: correction.coveragePct,
        }
      : r;
  });
}
export function monitoringEvidenceVersion(o?: Overlay) {
  return JSON.stringify({
    corrections: o?.observationCorrections ?? {},
    importedObservations: o?.importedObservations ?? [],
    settings: o?.alertSettings ?? { version: 0, coverage: 90, threshold: -10 },
  });
}
export function classifyObservation(
  r: Observation,
  records: Observation[],
  o?: Overlay,
): { kind: DiagnosisKind; action: string; message: string } {
  const coverage = o?.alertSettings?.coverage ?? 90,
    threshold = o?.alertSettings?.threshold ?? -10;
  const residual = deviation(r.actualKwh, r.weatherAdjustedKwh);
  if (
    residual == null ||
    !Number.isFinite(r.coveragePct) ||
    r.coveragePct < coverage ||
    r.coveragePct > 100
  )
    return {
      kind: 'INSUFFICIENT_OBSERVATIONS',
      action: 'Request complete readings',
      message:
        'Actual or adjusted expectation is missing/invalid, or coverage is inadequate. Performance is N/A.',
    };
  if (
    sustainedPairs(records, coverage, threshold).some(
      (p) => p.observationIds[1] === r.id,
    )
  )
    return {
      kind: 'PERSISTENT_UNDERPERFORMANCE',
      action: 'Request professional inspection',
      message: `Two consecutive comparable residuals below ${threshold}%. Investigate metering, soiling, shading, equipment and model error; cause is unverified.`,
    };
  if (residual < threshold)
    return {
      kind: 'PERFORMANCE_REVIEW',
      action: 'Investigate and verify readings',
      message:
        'A single unexplained residual needs verification; persistence is not established.',
    };
  const original = deviation(r.actualKwh, r.baselineKwh);
  if (original != null && original < threshold)
    return {
      kind: 'WEATHER_RELATED',
      action: 'Maintain and observe',
      message:
        'Weather adjustment reduces the original gap. Verify the model and readings; this is not proof of weather causation.',
    };
  return {
    kind: 'OBSERVE',
    action: 'Maintain and observe',
    message:
      'Residual is within the configured threshold. Continue observation and evidence verification.',
  };
}
export function resolveDiagnosis(c: P04Context, o: Overlay, eventId: string) {
  const demoGrowth = o.demoOperationalReview?.compatibleExpansions && o.demoOperationalReview.source.projectId === c.project.id && o.demoOperationalReview.source.snapshotId === c.snapshots[0]?.id && o.installationEvidence?.capacityKwp === 200;
  if (eventId === demandGrowthEventId && (c.project.id === 'PROJ-C' && !c.supplied || demoGrowth))
    return {
      id: eventId,
      kind: 'DEMAND_GROWTH' as DiagnosisKind,
      action: 'Compare demand-growth alternatives',
      message:
        'Canonical 2028 planning case: 1,500,000 kWh/year, 25% growth; not measured demand.',
      record: undefined as Observation | undefined,
      evidenceVersion: monitoringEvidenceVersion(o),
    };
  const canonical = c.diagnoses.find(
    (e) =>
      e.id === eventId &&
      e.siteId === c.project.siteId &&
      e.baselineSnapshotId === c.snapshots[0]?.id,
  );
  const records = currentObservations(c, o),
    record = records.find((r) => canonical ? canonical.observationIds.includes(r.id) : `DIAG-${r.id}` === eventId);
  if (!record) return null;
  return {
    id: eventId,
    ...classifyObservation(record, records, o),
    record,
    evidenceVersion: monitoringEvidenceVersion(o),
  };
}
