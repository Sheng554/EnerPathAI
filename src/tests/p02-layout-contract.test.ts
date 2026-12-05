import { describe, expect, it } from 'vitest';
import { MockServiceAdapter } from '@/services/mock/MockServiceAdapter';
import { generatePanelGrid } from '@/domain/geometry/layout';

describe('authoritative typed layout evaluation', () => {
  it('detects invalid client placements and never marks them ready', async () => {
    const adapter = new MockServiceAdapter({ latencyMs: 0 });
    const canonical = await adapter.evaluateScenario({ projectId: 'PROJ-A', scenarioId: 'P-LOAN', revision: 1, inputHash: 'FIXTURE' });
    const input = (await adapter.getScenarioDraft('PROJ-A', 'P-LOAN'))!;
    const geometry = canonical.evaluation!.geometry!;
    input.layoutDraft = { geometryId: geometry.id, moduleW: 500, panels: generatePanelGrid(geometry, 400) };
    input.layoutDraft.panels[0].x = -100;
    const response = await adapter.evaluateScenario({ projectId: 'PROJ-A', scenarioId: 'P-LOAN', revision: 2, inputHash: 'invalid-layout', scenarioInput: input });
    expect(response.source).toBe('COMPUTED');
    expect(response.evaluation?.layout?.valid).toBe(false);
    expect(response.result?.readyToCommit).toBe(false);
    expect(response.evaluation?.blockers.some(b => b.id.includes('GEOMETRY'))).toBe(true);
    await expect(adapter.evaluateScenario({ projectId: 'PROJ-B', scenarioId: 'P-LOAN', revision: 2, inputHash: 'wrong-project', scenarioInput: input })).rejects.toThrow(/identity/);
    input.layoutDraft.panels.pop();
    await expect(adapter.evaluateScenario({ projectId: 'PROJ-A', scenarioId: 'P-LOAN', revision: 3, inputHash: 'mismatch', scenarioInput: input })).rejects.toThrow(/must agree/);
  });
});
