import { describe, expect, it } from 'vitest';
import { calculateEnergyBalance } from '@/domain/energy/calculations';
import {
  calculateFinance,
  calculateFinanceSensitivities,
  calculateLoanPayment,
  type FinanceInput,
} from '@/domain/finance/calculations';
import { getFixture } from '@/fixtures/loader';

const MONTHLY_YIELD = [115, 110, 125, 118, 115, 105, 112, 118, 112, 112, 102, 106];

function financeInput(overrides: Partial<FinanceInput> = {}): FinanceInput {
  return {
    energy: {
      annualDemandKwh: 1_200_000,
      monthlyDemandKwh: Array(12).fill(100_000),
      renewableTargetPct: 40,
      inverterCapacityKwac: 180,
      generation: {
        capacityKwp: 200,
        method: 'SPECIFIC_YIELD',
        monthlySpecificYieldKwhPerKwp: MONTHLY_YIELD,
        annualSpecificYieldKwhPerKwp: 1_350,
        weatherFactor: 1,
        degradationFraction: 0.005,
      },
      exportArrangement: 'ATAP',
      yearIndex: 1,
      atapTermYears: 10,
    },
    financingModel: 'LOAN',
    systemCapexRm: 600_000,
    financingCashRm: 220_000,
    operatingReserveRm: 100_000,
    approvedEquityBudgetRm: 120_000,
    assumptions: {
      capexRmPerKwp: 3_000,
      annualOmFraction: 0.01,
      annualDegradationFraction: 0.005,
      discountRate: 0.06,
      loanFraction: 0.8,
      loanAnnualRate: 0.05,
      loanMonths: 120,
      replacementYear: 13,
      replacementRmPerKwp: 300,
      avoidableRateRmPerKwh: 0.45,
      nonAvoidableMonthlyRm: 5_000,
      hypotheticalSmpRmPerKwh: 0.27,
      ppaRateRmPerKwh: 0.35,
      ppaTermYears: 10,
      procurementPremiumRmPerKwh: 0.18,
      procurementAnnualKwh: 0,
      procurementTermYears: 3,
      procurementRenews: true,
      horizonYears: 25,
    },
    includeHypotheticalCredits: false,
    ...overrides,
  };
}

describe('loan and deployable capital (FR-038–039, TC-09)', () => {
  it('computes the canonical monthly loan payment and zero-rate payment', () => {
    expect(calculateLoanPayment(480_000, 0.05, 120)).toBeCloseTo(5_091.14473148, 8);
    expect(calculateLoanPayment(12_000, 0, 12)).toBe(1_000);
  });

  it('rejects invalid principal, rates, and loan tenure', () => {
    expect(() => calculateLoanPayment(-1, 0.05, 120)).toThrow(RangeError);
    expect(() => calculateLoanPayment(1, -0.01, 120)).toThrow(RangeError);
    expect(() => calculateLoanPayment(1, 0.05, 0)).toThrow(RangeError);
  });

  it('keeps unknown capital unknown and calculates the reserve-adjusted funding gap', () => {
    const known = calculateFinance(financeInput());
    const unknown = calculateFinance(financeInput({ financingCashRm: null }));
    const unknownQuote = calculateFinance(financeInput({ systemCapexRm: null }));

    expect(known.deployableCapitalRm).toBe(120_000);
    expect(known.fundingGapRm).toBe(0);
    expect(unknown.deployableCapitalRm).toBeNull();
    expect(unknown.fundingGapRm).toBeNull();
    expect(unknownQuote.upfrontRm).toBeNull();
    expect(unknownQuote.annualCashflows[0]).toBeNull();
    expect(unknownQuote.npvRm).toBeNull();
  });
});

describe('lifecycle finance (FR-037, FR-040–043)', () => {
  it('matches canonical loan, NPV, payback, IRR, DSCR and lifecycle milestones', () => {
    const result = calculateFinance(financeInput());

    expect(result.loanPrincipalRm).toBe(480_000);
    expect(result.upfrontRm).toBe(120_000);
    expect(result.monthlyDebtRm).toBeCloseTo(5_091.14473148, 8);
    expect(result.yearOneNetBenefitRm).toBeCloseTo(36_181.26322229, 8);
    expect(result.npvRm).toBeCloseTo(611_626.0046599, 5);
    expect(result.paybackYears).toBeCloseTo(3.35056258, 7);
    expect(result.irrPercent).toBeCloseTo(32.03167707, 5);
    expect(result.projectOnlyDscrProxy).toBeCloseTo(1.59222541, 7);
    expect(result.timeline[9].debtServiceRm).toBeCloseTo(61_093.73677771, 8);
    expect(result.timeline[10].debtServiceRm).toBe(0);
    expect(result.timeline[12].replacementRm).toBe(60_000);
    expect(result.cumulativeCashflowRm).toBeCloseTo(1_553_211.68039499, 5);
  });

  it('shows full cash CAPEX and its larger funding gap', () => {
    const result = calculateFinance(financeInput({ financingModel: 'CASH' }));

    expect(result.upfrontRm).toBe(600_000);
    expect(result.fundingGapRm).toBe(480_000);
    expect(result.yearOneNetBenefitRm).toBe(97_275);
    expect(result.npvRm).toBeCloseTo(581_281.22564004, 5);
  });

  it('reports ROI25 only for a 25-year horizon', () => {
    const result = calculateFinance(financeInput({
      assumptions: { ...financeInput().assumptions, horizonYears: 20 },
    }));

    expect(result.roi25Pct).toBeNull();
  });

  it('uses PPA savings only during its term and models GET as a premium, not bill savings', () => {
    const ppaEnergy = { ...financeInput().energy, exportArrangement: 'SELCO' as const };
    const ppa = calculateFinance(financeInput({ financingModel: 'PPA', energy: ppaEnergy }));
    const get = calculateFinance(financeInput({
      financingModel: 'PROCUREMENT',
      systemCapexRm: 0,
      energy: { ...financeInput().energy, generation: { ...financeInput().energy.generation, capacityKwp: 0 } },
      assumptions: { ...financeInput().assumptions, procurementAnnualKwh: 480_000 },
    }));

    expect(ppa.upfrontRm).toBe(0);
    expect(ppa.yearOneNetBenefitRm).toBe(22_950);
    expect(ppa.timeline[10].selfUseKwh).toBe(0);
    expect(ppa.paybackYears).toBeNull();
    expect(ppa.irrPercent).toBeNull();
    expect(get.yearOneNetBenefitRm).toBe(-86_400);
    expect(get.annualCashflows.slice(1).every((cashflow) => cashflow === -86_400)).toBe(true);
    expect(get.npvRm).toBeCloseTo(-1_104_481.97207439, 5);
  });

  it('keeps hypothetical export credits out of base returns and labels sensitivity separately', () => {
    const balance = calculateEnergyBalance(financeInput().energy);
    const base = calculateFinance(financeInput());
    const withCredits = calculateFinance(financeInput({ includeHypotheticalCredits: true }));

    expect(base.timeline[0].exportCreditRm).toBe(0);
    expect(withCredits.timeline[0].exportCreditRm).toBeCloseTo(10_935, 8);
    expect(withCredits.npvRm!).toBeGreaterThan(base.npvRm!);
    expect(balance.annualExportKwh).toBeCloseTo(40_500, 8);
  });

  it('recomputes named conservative, expected and optimistic yield cases', () => {
    const input = financeInput();
    const cases = calculateFinanceSensitivities(input);

    expect(cases.map((item) => item.label)).toEqual(['CONSERVATIVE', 'EXPECTED', 'OPTIMISTIC']);
    expect(cases.map((item) => item.weatherFactor)).toEqual([0.8, 1, 1.1]);
    expect(cases[0].result.yearOneNetBenefitRm).toBeCloseTo(24_031.26322229, 8);
    expect(cases[1].result.npvRm).toBeCloseTo(611_626.0046599, 5);
    expect(cases[2].result.yearOneNetBenefitRm).toBeCloseTo(42_256.26322229, 8);
    expect(cases[0].explanation).toContain('not a weather forecast');
    expect(input.energy.generation.weatherFactor).toBe(1);
  });

  it('returns N/A for IRR without a conventional upfront investment and for nonconventional cashflows', () => {
    const noUpfront = calculateFinance(financeInput({ financingModel: 'PPA' }));
    const earlyNegative = calculateFinance(financeInput({
      financingModel: 'MIXED',
      assumptions: { ...financeInput().assumptions, procurementAnnualKwh: 250_500 },
    }));

    expect(noUpfront.irrPercent).toBeNull();
    expect(earlyNegative.irrPercent).toBeNull();
    expect(noUpfront.irrNotAvailableReason).toBeTruthy();
    expect(earlyNegative.irrNotAvailableReason).toBeTruthy();
  });

  it('recalculates every frozen canonical finance scenario from its assumptions', () => {
    const fixture = getFixture();
    const assumptions = fixture.assumptions as Record<string, any>;
    const scenarios = fixture.financialResults as Record<string, any>[];
    const scenarioInputs = fixture.scenarioInputs as Record<string, any>[];
    const sites = fixture.sites;

    for (const expected of scenarios) {
      const scenarioInput = scenarioInputs.find((item) => item.scenarioId === expected.id)!;
      const site = sites.find((item) => item.id === scenarioInput.siteId)!;
      const annualDemand = site.annualDemandKwh.value!;
      const scheme = scenarioInput.schemeIds[0];
      const modelInput = financeInput({
        financingModel: expected.financingModel,
        systemCapexRm: expected.systemCapexRm,
        financingCashRm: site.availableCashRm.value,
        operatingReserveRm: site.reserveRm.value,
        approvedEquityBudgetRm: site.budgetRm.value,
        energy: {
          annualDemandKwh: annualDemand,
          monthlyDemandKwh: Array(12).fill(annualDemand / 12),
          renewableTargetPct: site.renewableTargetPct.value,
          inverterCapacityKwac: expected.acCapacityKw,
          generation: {
            capacityKwp: expected.capacityKwp,
            method: 'SPECIFIC_YIELD',
            monthlySpecificYieldKwhPerKwp: assumptions.monthlySpecificYield,
            annualSpecificYieldKwhPerKwp: assumptions.annualSpecificYield,
            weatherFactor: expected.weatherFactor,
          },
          exportArrangement: scheme === 'SELCO' ? 'SELCO' : expected.capacityKwp > 0 ? 'ATAP' : 'NO_EXPORT',
          yearIndex: 1,
          atapTermYears: assumptions.atapYears,
        },
        assumptions: {
          capexRmPerKwp: assumptions.capexRmPerKwp,
          annualOmFraction: assumptions.omFraction,
          annualDegradationFraction: assumptions.degradationFraction,
          discountRate: assumptions.discountRate,
          loanFraction: assumptions.loanFraction,
          loanAnnualRate: assumptions.loanAnnualRate,
          loanMonths: assumptions.loanMonths,
          replacementYear: assumptions.replacementYear,
          replacementRmPerKwp: assumptions.replacementRmPerKwp,
          avoidableRateRmPerKwh: assumptions.avoidableRateRmPerKwh,
          nonAvoidableMonthlyRm: assumptions.nonAvoidableMonthlyRm,
          hypotheticalSmpRmPerKwh: assumptions.hypotheticalSmpRmPerKwh,
          ppaRateRmPerKwh: assumptions.ppaRmPerKwh,
          ppaTermYears: assumptions.ppaYears,
          procurementPremiumRmPerKwh: assumptions.getPremiumRmPerKwh,
          procurementAnnualKwh: expected.procurementAnnualKwh,
          procurementTermYears: assumptions.getYears,
          procurementRenews: assumptions.getRenewalScenario,
          horizonYears: assumptions.yearHorizon,
          atapTermYears: assumptions.atapYears,
          tariffVersionId: 'TARIFF-DEMO-01',
        },
        includeHypotheticalCredits: expected.creditScenario,
      });
      const actual = calculateFinance(modelInput);

      expect(actual.yearOneNetBenefitRm, expected.id).toBeCloseTo(expected.annualNetRm, 5);
      expect(actual.npvRm, expected.id).toBeCloseTo(expected.npvRm, 4);
      if (expected.paybackYears === null) expect(actual.paybackYears, expected.id).toBeNull();
      else expect(actual.paybackYears, expected.id).toBeCloseTo(expected.paybackYears, 6);
      if (expected.irRPercent === null) expect(actual.irrPercent, expected.id).toBeNull();
      else expect(actual.irrPercent, expected.id).toBeCloseTo(expected.irRPercent, 5);
    }
  });
});


it('uses reserve-adjusted capital for affordability and keeps unknown cash unknown', () => {
  const input = financeInput({ financingCashRm: 100000, operatingReserveRm: 50000, approvedEquityBudgetRm: 200000 });
  expect(calculateFinance(input).fundingGapRm).toBe(70000);
  expect(calculateFinance(input).budgetFeasible).toBe(false);
  input.financingCashRm = null;
  expect(calculateFinance(input).budgetFeasible).toBeNull();
});
