import { describe, expect, it } from 'vitest';
import { getFixture } from '@/fixtures/loader';
import { MockServiceAdapter } from '@/services/mock/MockServiceAdapter';
import type { FinanceResult, FinanceYear } from '@/domain/finance/calculations';
const fixture = getFixture();
const records = fixture.financialResults as ({ id: string; timeline: Record<string, number | null>[]; annualCashflows: (number|null)[] } & Record<string, unknown>)[];
function golden(actual: unknown, expected: unknown, label: string) {
  if (expected === null) expect(actual, label).toBeNull();
  else expect(actual, label).toBeCloseTo(expected as number, 2);
}
describe('typed service calculations against all canonical scenarios', () => {
  it.each(records)('computes $id without fixture-result lookup', async expected => {
    const adapter = new MockServiceAdapter({ latencyMs: 0 });
    const projectId = expected.id === 'P-FUTURE' ? 'PROJ-B' : 'PROJ-A';
    const draft = (await adapter.getScenarioDraft(projectId, expected.id))!;
    const response = await adapter.evaluateScenario({ projectId, scenarioId: expected.id, revision: 9, inputHash: `COMPUTE-${expected.id}`, scenarioInput: draft });
    expect(response.source).toBe('COMPUTED');
    expect(response.result?.revision).toBe(9);
    const finance = response.evaluation!.finance;
    const fields: [keyof FinanceResult,string][] = [['systemCapexRm','systemCapexRm'],['upfrontRm','upfrontRm'],['monthlyDebtRm','monthlyDebtRm'],['yearOneNetBenefitRm','annualNetRm'],['npvRm','npvRm'],['paybackYears','paybackYears'],['irrPercent','irRPercent'],['roi25Pct','roi25Pct'],['projectOnlyDscrProxy','projectOnlyDscrProxy']];
    fields.forEach(([key, source]) => golden(finance[key], expected[source], `${expected.id}.${key}`));
    finance.annualCashflows.forEach((value,index) => golden(value, expected.annualCashflows[index], `${expected.id}.cashflow.${index}`));
    const yearly: [keyof FinanceYear,string][] = [['potentialGenerationKwh','potentialGenerationKwh'],['deliveredGenerationKwh','generationKwh'],['selfUseKwh','selfUseKwh'],['exportKwh','exportKwh'],['curtailmentKwh','curtailmentKwh'],['gridImportKwh','gridImportKwh'],['exportCreditRm','exportCreditRm'],['modelBillRm','modelBillRm'],['avoidedRm','avoidedRm'],['omRm','omRm'],['debtServiceRm','debtServiceRm'],['ppaPaymentRm','ppaPaymentRm'],['procurementPremiumRm','procurementPremiumRm'],['replacementRm','replacementRm'],['netBenefitRm','netBenefitRm'],['cumulativeRm','cumulativeRm'],['totalSiteCostRm','totalSiteCostRm']];
    finance.timeline.forEach((year,index) => yearly.forEach(([key,source]) => golden(year[key], expected.timeline[index][source], `${expected.id}.year${year.year}.${key}`)));
    const energy = response.evaluation!.energy;
    expect(energy.months.reduce((sum,month) => sum + (month.selfUseKwh ?? 0),0)).toBeCloseTo(energy.annualSelfUseKwh!,6);
  });
});
