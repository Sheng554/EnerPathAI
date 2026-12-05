import type { Overlay } from '@/features/p04/workflow';
import { isMilestoneCurrent } from '@/features/p04/adoptionRules';
import { classifyObservation, currentObservations, monitoringEvidenceVersion } from '@/domain/monitoring/diagnosis';
import type { Observation, P04Context } from './canonical';
import { parseObservations } from '@/domain/monitoring/import';

export function applyObservationImport(o: Overlay, c: P04Context, csv: string, correction: boolean, reason: string): Overlay {
  const records = currentObservations(c, o);
  const capacity = o.installationEvidence?.capacityKwp ?? c.snapshots[0]?.input.assets.filter((asset) => asset.state === 'INSTALLED').reduce((sum, asset) => sum + (asset.capacityKwp ?? 0), 0) ?? 0;
  const preview = parseObservations(csv, records.map((record) => record.periodStart.slice(0, 7)), correction, capacity);
  if (!correction || !reason.trim() || !preview.length || preview.some((entry) => entry.error)) throw new Error('Validate an explicit correction against the current project records.');
  const corrections = { ...o.observationCorrections };
  for (const { row } of preview) corrections[row.period] = { generationKwh: row.generationKwh, coveragePct: row.coveragePct, source: row.source, reason, at: new Date().toISOString() };
  return { ...o, observationCorrections: corrections };
}

export function documentReadiness(o: Overlay, required: readonly string[]) {
  const received = required.filter((name) => o.documents.includes(name));
  const missing = required.filter((name) => !o.documents.includes(name));
  return { received, missing, completed: received.length, total: required.length, percentage: required.length ? received.length / required.length * 100 : 100, ready: missing.length === 0 };
}
export function setDocument(o: Overlay, name: string, received: boolean, required: readonly string[]): Overlay {
  if (!required.includes(name)) throw new Error('Unknown application document.');
  if (!['MISSING_DOCUMENTS', 'READY_FOR_SUBMISSION', 'ADDITIONAL_DOCUMENTS_REQUESTED'].includes(o.loan)) throw new Error('Documents are locked for this application state.');
  return { ...o, documents: received ? [...new Set([...o.documents, name])] : o.documents.filter((item) => item !== name), loan: 'MISSING_DOCUMENTS' };
}
export function recordInstallation(o: Overlay, input: { assetId: string; capacityKwp: number; date: string; proof: string }): Overlay {
  if (!isMilestoneCurrent(o, 'MILE-06')) throw new Error('Installation prerequisites required.');
  if (!input.assetId.trim() || !input.proof.trim() || !Number.isFinite(input.capacityKwp) || input.capacityKwp <= 0 || !/^\d{4}-\d{2}-\d{2}$/.test(input.date) || !Number.isFinite(Date.parse(input.date)) || new Date(input.date).toISOString().slice(0, 10) !== input.date) throw new Error('Valid installed asset, capacity, evidence date and proof required.');
  return { ...o, installationEvidence: { ...input } };
}
export function recordCommissioning(o: Overlay, date: string, proof: string): Overlay {
  if (!o.installationEvidence || !isMilestoneCurrent(o, 'MILE-06') || !/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(Date.parse(date)) || new Date(date).toISOString().slice(0, 10) !== date || date < o.installationEvidence.date) throw new Error('Commissioning cannot precede installation.');
  if (!proof.trim()) throw new Error('Commissioning evidence required.');
  return { ...o, commissioningEvidence: { date, proof } };
}
export function diagnosisChoices(record: Observation, records: Observation[], o: Overlay) {
  switch (classifyObservation(record, records, o).kind) {
    case 'INSUFFICIENT_OBSERVATIONS': return ['Request complete readings'];
    case 'WEATHER_RELATED': case 'OBSERVE': return ['Maintain and observe', 'Verify weather / meter evidence'];
    default: return ['Request professional inspection', 'Request repair assessment', 'Request model calibration', 'Maintain and observe'];
  }
}
export function recordDiagnosisAction(o: Overlay, record: Observation, records: Observation[], action: string, reason: string): Overlay {
  if (!diagnosisChoices(record, records, o).includes(action) || !reason.trim()) throw new Error('Choose a relevant diagnosis action with a reason.');
  return { ...o, diagnosisActions: { ...o.diagnosisActions, [`DIAG-${record.id}`]: { action, reason, at: new Date().toISOString(), evidenceVersion: monitoringEvidenceVersion(o) } } };
}
