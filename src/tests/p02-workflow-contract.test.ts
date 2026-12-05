import { describe, expect, it } from 'vitest';
import { MockServiceAdapter } from '@/services/mock/MockServiceAdapter';
import { quoteRecalculationDraft, monitoringStressDraft, financingAlternatives, financialSnapshot, regionalConstraintSummary } from '@/services/p02/workflowIntegration';
describe('P04 and aggregate-safe integration seams', () => {
  it('isolates quote and monitoring drafts and pins report values to exact revisions', async () => {
    const adapter = new MockServiceAdapter({ latencyMs: 0 });
    const input = (await adapter.getScenarioDraft('PROJ-A', 'P-LOAN'))!;
    const quote = quoteRecalculationDraft(input, { id: 'QUOTE-DEMO', confirmed: false, capacityKwp: 150, systemCapexRm: null });
    expect(quote.financeInput.systemCapexRm).toBeNull();
    expect(quote.financeInput.energy.generation.capacityKwp).toBe(150);
    expect(input.financeInput.energy.generation.capacityKwp).toBe(200);
    const stress = monitoringStressDraft(input, { demandFactor: 1.2, resourceFactor: 0.8, observationId: 'OBS-DEMO' });
    expect(stress.financeInput.energy.annualDemandKwh).toBe(1440000);
    const response = await adapter.evaluateScenario({ projectId: 'PROJ-A', scenarioId: 'P-LOAN', revision: 4, inputHash: 'STRESS', scenarioInput: stress });
    const report = financialSnapshot(response.evaluation!);
    expect(report.revision).toBe(4);
    expect(report.finance.npvRm).toBe(response.evaluation?.finance.npvRm);
    expect(Object.isFrozen(report.finance)).toBe(true);
    expect(JSON.stringify(regionalConstraintSummary(response.evaluation!))).not.toMatch(/Cash|npv|bill|220000|reserve/i);
    expect(financingAlternatives(input, 'DECLINED').map(draft => draft.financeInput.financingModel)).toContain('PPA');
    expect(input.financeInput.financingModel).toBe('LOAN');
  });
});
