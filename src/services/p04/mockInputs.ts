import { getFixture } from '@/fixtures/loader';
import type raw from '@/fixtures/enerpath.v1.json';
import { getP04Context, type Snapshot } from './canonical';
import { p04Integration, identityFor } from './integration';
import { supplyP04Input } from './inputs';
import type { P04Input } from './contracts';

/** Explicit test/demo producer. This is not called on page load or by P03. */
export function mockPreferredScenario(projectId = 'PROJ-A', scenarioId = 'P-LOAN') {
  const fixture = getFixture() as unknown as typeof raw;
  const c = getP04Context(projectId, 'BUSINESS');
  let saved: Snapshot | undefined = c.snapshots.find((snapshot) => snapshot.input.scenarioId === scenarioId);
  if (!saved) {
    const input = fixture.scenarioInputs.find((entry) => entry.projectId === projectId && entry.scenarioId === scenarioId);
    const result = fixture.scenarioResults.find((entry) => entry.projectId === projectId && entry.scenarioId === scenarioId);
    if (!input || !result) throw new Error('No evaluated mock scenario exists.');
    saved = { ...structuredClone(fixture.scenarioSnapshots[0]), id: `DEMO-P04-${scenarioId}-r1`, name: `Saved ${scenarioId}`, status: 'SAVED', input: structuredClone(input), result: structuredClone(result) };
    const payload: P04Input = { contractVersion: 'P04-1', project: { ...c.project, selectedScenarioId: scenarioId }, site: c.site, saved, policyBlockers: [], observations: [], suppliers: c.quotes, ...(c.landlord ? { landlord: c.landlord } : {}) };
    if (scenarioId === 'P-PPA') payload.site = { ...payload.site, ownership: { ...payload.site.ownership, value: 'RENTED' } };
    supplyP04Input(payload);
  }
  const identity = identityFor(projectId, saved.id);
  p04Integration.selectPreferred(identity, 'Explicit preferred selection from mock P03 input');
  return identity;
}
