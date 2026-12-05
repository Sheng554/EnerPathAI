import type raw from '@/fixtures/enerpath.v1.json';
import type { P04Input } from './contracts';
import { registerReset, safeStorage } from '@/stores/reset';
import { getFixture } from '@/fixtures/loader';
import type { P04Identity } from './contracts';

// Immutable P04 input cache, not a scenario editor or a second workflow store.
const inputs = new Map<string, P04Input>();
const preferred = new Map<string, P04Identity>();
const listeners = new Set<() => void>();
let version = 0;
const key = (projectId: string, snapshotId: string) => `${projectId}:${snapshotId}`;
export const inputVersion = () => version;
export const subscribeInputs = (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; };
export const externalInputs = (projectId: string) => [...inputs.values()].filter((input) => input.project.id === projectId);
export const externalInput = (projectId: string, snapshotId?: string) => snapshotId ? inputs.get(key(projectId, snapshotId)) : undefined;
export const preferredScenario = (projectId: string) => preferred.get(projectId);
export function requirePreferred(projectId: string, snapshotId: string) {
  if (preferred.get(projectId)?.snapshotId !== snapshotId) throw new Error('Select this evaluated, saved scenario as preferred before starting a formal workflow.');
}
function changed() { version++; safeStorage.setItem('enerpath:p04:inputs:v1', JSON.stringify({ inputs: [...inputs.values()], preferred: [...preferred.values()] })); listeners.forEach((listener) => listener()); }
export function setPreferredScenario(identity: P04Identity) {
  preferred.set(identity.projectId, Object.freeze({ ...identity })); changed();
}
export function validateP04Input(input: P04Input) {
  const { saved, project, site } = input;
  if (input.contractVersion !== 'P04-1' || !project?.id || !site?.id || !saved?.id || project.siteId !== site.id
    || saved.input.siteId !== site.id || saved.input.projectId !== project.id || saved.result.projectId !== project.id
    || saved.result.scenarioId !== saved.input.scenarioId || saved.result.revision !== saved.input.revision
    || !Number.isInteger(saved.input.revision) || saved.input.revision < 1 || saved.status !== 'SAVED'
    || !saved.result.calculationVersion || !Array.isArray(input.policyBlockers) || !Array.isArray(input.observations))
    throw new Error('A saved, evaluated, matching project/scenario/version input is required.');
  for (const field of ['capacityKwp', 'annualGenerationKwh', 'upfrontRm', 'monthlyDebtRm', 'annualNetRm', 'npvRm'] as const) {
    const value = saved.result[field]?.value;
    if (value !== null && !Number.isFinite(value)) throw new Error('Financial and energy values must be finite or explicitly unknown.');
  }
  if (project.selectedScenarioId !== saved.input.scenarioId || (input.finance && input.finance.scenarioId !== saved.input.scenarioId)) throw new Error('Scenario context and finance pack must match the saved version.');
  if (input.finance && (!Number.isFinite(input.finance.requestedRm) || input.finance.requestedRm <= 0 || !Number.isFinite(input.finance.equityRm) || input.finance.equityRm < 0 || !Number.isFinite(input.finance.monthlyPaymentRm) || input.finance.monthlyPaymentRm < 0 || saved.result.monthlyDebtRm.value == null || Math.abs(input.finance.monthlyPaymentRm - saved.result.monthlyDebtRm.value) > 0.01)) throw new Error('Finance pack must match the evaluated debt service.');
  if (input.monthlyCosts && Object.entries(input.monthlyCosts).some(([name, value]) => name !== 'assumptions' && value != null && (typeof value !== 'number' || !Number.isFinite(value) || value < 0))) throw new Error('Monthly costs must be nonnegative evaluated values or unknown.');
  if (input.policyBlockers.some((blocker) => !blocker.id || !['BLOCKING', 'REVIEW', 'INFO'].includes(blocker.severity) || !['OPEN', 'PENDING', 'RESOLVED', 'DECLINED'].includes(blocker.status))) throw new Error('Invalid policy blocker contract.');
  if (saved.input.assets.some((asset) => asset.state === 'INSTALLED') && saved.input.assets.some((asset) => asset.state === 'PROPOSED') && !input.origin) throw new Error('Expansion input requires an explicit original installed source.');
  if (input.origin) {
    const source = input.origin.source;
    const parent = externalInput(source.projectId, source.snapshotId)?.saved ?? (getFixture() as unknown as typeof raw).scenarioSnapshots.find((snapshot) => snapshot.id === source.snapshotId && snapshot.input.projectId === source.projectId);
    if (!input.origin.requestId || source.projectId !== project.id || source.snapshotId === saved.id || !parent || parent.input.scenarioId !== source.scenarioId || parent.input.revision !== source.revision) throw new Error('Unknown or mismatched original installed/evaluation source.');
  }
  if (input.observations.some((record) => record.siteId !== site.id || !Number.isFinite(record.coveragePct) || record.coveragePct < 0 || record.coveragePct > 100
    || (record.actualKwh != null && (!Number.isFinite(record.actualKwh) || record.actualKwh < 0))))
    throw new Error('Observation site, coverage or generation is invalid.');
  if (new Set(input.observations.map((record) => record.id)).size !== input.observations.length)
    throw new Error('Duplicate observation identity.');
  if (input.commissioningDate && !Number.isFinite(Date.parse(input.commissioningDate))) throw new Error('Invalid commissioning date.');
  const previous = externalInput(project.id, saved.id);
  const canonical = (getFixture() as unknown as typeof raw).scenarioSnapshots.find((snapshot) => snapshot.id === saved.id);
  if (canonical && JSON.stringify(canonical) !== JSON.stringify(saved)) throw new Error('Canonical snapshots cannot be replaced.');
  if (previous && JSON.stringify(previous) !== JSON.stringify(input)) throw new Error('Saved inputs are immutable. Supply a new snapshot/version.');
}
function freeze<T>(value: T): T { if (value && typeof value === 'object') { Object.values(value).forEach(freeze); Object.freeze(value); } return value; }
export function supplyP04Input(input: P04Input) {
  validateP04Input(input);
  inputs.set(key(input.project.id, input.saved.id), freeze(structuredClone(input)));
  changed();
}
try {
  const stored = JSON.parse(safeStorage.getItem('enerpath:p04:inputs:v1') ?? 'null');
  if (stored) {
    for (const input of stored.inputs ?? []) { validateP04Input(input); inputs.set(key(input.project.id, input.saved.id), freeze(input)); }
    for (const identity of stored.preferred ?? []) {
      const saved = externalInput(identity.projectId, identity.snapshotId)?.saved ?? (getFixture() as unknown as typeof raw).scenarioSnapshots.find((snapshot) => snapshot.id === identity.snapshotId && snapshot.input.projectId === identity.projectId);
      if (saved && saved.input.scenarioId === identity.scenarioId && saved.input.revision === identity.revision) preferred.set(identity.projectId, freeze(identity));
    }
  }
} catch { inputs.clear(); preferred.clear(); }
registerReset('p04:inputs', () => { inputs.clear(); preferred.clear(); changed(); });
