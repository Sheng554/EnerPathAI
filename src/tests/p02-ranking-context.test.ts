import { describe, expect, it } from 'vitest';
import { MockServiceAdapter } from '@/services/mock/MockServiceAdapter';

describe('ranking current scenario context', () => {
  it('recalculates comparable candidates with current assessment affordability and demand', async () => {
    const adapter = new MockServiceAdapter({ latencyMs: 0 });
    const input = (await adapter.getScenarioDraft('PROJ-A', 'P-LOAN'))!;
    input.financeInput.financingCashRm = 100000;
    input.financeInput.operatingReserveRm = 50000;
    input.financeInput.approvedEquityBudgetRm = 200000;
    input.financeInput.energy.annualDemandKwh = 900000;
    input.financeInput.energy.monthlyDemandKwh = Array(12).fill(75000);
    const ranked = await adapter.enumeratePathways('PROJ-A', 'LIFECYCLE_VALUE', { scenarioId: 'P-LOAN', input });
    expect(ranked.recommendations.some(candidate => candidate.scenarioId === 'P-LOAN')).toBe(false);
    expect(ranked.evaluations.find(e => e.scenarioId === 'P-PPA')?.energy.annualDemandKwh).toBe(900000);
    expect(ranked.candidates.find(c => c.scenarioId === 'P-LOAN')?.budgetFeasible).toBe(false);
  });
});
