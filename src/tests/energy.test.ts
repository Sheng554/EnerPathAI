import { describe, expect, it } from 'vitest';
import {
  calculateEnergyBalance,
  calculatePhysicalEmissions,
  calculateSolarGeneration,
  calculateTariffSettlement,
  validateEnergyInput,
  type EnergyBalanceInput,
  type SolarGenerationInput,
} from '@/domain/energy/calculations';

const MONTHLY_YIELD = [115, 110, 125, 118, 115, 105, 112, 118, 112, 112, 102, 106];
const CANONICAL_DAYS = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

function solar(overrides: Partial<SolarGenerationInput> = {}): SolarGenerationInput {
  return {
    capacityKwp: 200,
    method: 'SPECIFIC_YIELD',
    monthlySpecificYieldKwhPerKwp: MONTHLY_YIELD,
    annualSpecificYieldKwhPerKwp: 1350,
    weatherFactor: 1,
    degradationFraction: 0.005,
    yearIndex: 1,
    operatingPeriodYears: 25,
    ...overrides,
  };
}

function canonicalInput(overrides: Partial<EnergyBalanceInput> = {}): EnergyBalanceInput {
  return {
    annualDemandKwh: 1_200_000,
    monthlyDemandKwh: Array(12).fill(100_000),
    renewableTargetPct: 40,
    inverterCapacityKwac: 180,
    roofConstraints: { usableRoofAreaM2: 1_800, minimumAreaM2PerKwp: 6 },
    generation: solar(),
    exportArrangement: 'ATAP',
    yearIndex: 1,
    atapTermYears: 10,
    ...overrides,
  };
}

const tariff = {
  versionId: 'TARIFF-DEMO-01',
  avoidableEnergyRateRmPerKwh: 0.45,
  nonAvoidableMonthlyRm: 5_000,
  inverterCapacityKwac: 180,
  hypotheticalSmpRmPerKwh: 0.27,
};

describe('solar generation (FR-024, TC-04)', () => {
  it('uses the annual specific yield once and preserves canonical monthly seasonality', () => {
    const result = calculateSolarGeneration(solar());

    expect(result.annualPotentialKwh).toBeCloseTo(270_000, 8);
    expect(result.monthlyPotentialKwh[0]).toBe(23_000);
    expect(result.monthlyPotentialKwh[11]).toBe(21_200);
  });

  it('supports PSH × performance ratio without applying the ratio twice', () => {
    const result = calculateSolarGeneration(
      solar({
        method: 'PSH_PR',
        annualSpecificYieldKwhPerKwp: null,
        pshHoursPerDay: 4.5,
        performanceRatio: 1350 / (365 * 4.5),
      }),
    );

    expect(result.annualSpecificYieldKwhPerKwp).toBeCloseTo(1_350, 8);
    expect(result.annualPotentialKwh).toBeCloseTo(270_000, 8);
  });

  it('keeps zero capacity as zero generation', () => {
    expect(calculateSolarGeneration(solar({ capacityKwp: 0 })).annualPotentialKwh).toBe(0);
  });

  it('rejects negative, non-finite and incompatible demand or resource inputs', () => {
    const negativeCapacity = validateEnergyInput(canonicalInput({ generation: solar({ capacityKwp: -1 }) }));
    const nonFiniteWeather = validateEnergyInput(canonicalInput({ generation: solar({ weatherFactor: Number.NaN }) }));
    const incompatibleDemand = validateEnergyInput(canonicalInput({ monthlyDemandKwh: [100_000] }));

    expect(negativeCapacity.errors.map((e) => e.field)).toContain('generation.capacityKwp');
    expect(nonFiniteWeather.errors.map((e) => e.field)).toContain('generation.weatherFactor');
    expect(incompatibleDemand.errors.map((e) => e.field)).toContain('monthlyDemandKwh');
  });

  it('validates inverter capacity, operating period and the usable-roof capacity limit', () => {
    const badInverter = validateEnergyInput(canonicalInput({ inverterCapacityKwac: -1 }));
    const roofExceeded = validateEnergyInput(canonicalInput({ generation: solar({ capacityKwp: 301 }) }));
    const periodExceeded = validateEnergyInput(canonicalInput({ yearIndex: 26, generation: solar({ yearIndex: 26 }) }));

    expect(badInverter.errors.map((e) => e.field)).toContain('inverterCapacityKwac');
    expect(roofExceeded.errors.map((e) => e.field)).toContain('generation.capacityKwp');
    expect(periodExceeded.errors.map((e) => e.field)).toContain('yearIndex');
  });
});

describe('energy balance and tariff settlement (FR-025–027, TC-05)', () => {
  it('recomputes self-use from four blocks and matches canonical Project A totals', () => {
    const balance = calculateEnergyBalance(canonicalInput());
    const base = calculateTariffSettlement(balance, { ...tariff, creditMode: 'BASE' });
    const monthlySelfUse = [19_550, 18_700, 21_250, 20_060, 19_550, 17_850, 19_040, 20_060, 19_040, 19_040, 17_340, 18_020];
    const monthlyExports = [3_450, 3_300, 3_750, 3_540, 3_450, 3_150, 3_360, 3_540, 3_360, 3_360, 3_060, 3_180];
    const monthlyImports = [80_450, 81_300, 78_750, 79_940, 80_450, 82_150, 80_960, 79_940, 80_960, 80_960, 82_660, 81_980];

    expect(balance.annualDemandKwh).toBe(1_200_000);
    expect(balance.annualPotentialGenerationKwh).toBeCloseTo(270_000, 8);
    expect(balance.annualSelfUseKwh).toBeCloseTo(229_500, 8);
    expect(balance.annualSurplusKwh).toBeCloseTo(40_500, 8);
    expect(balance.annualExportKwh).toBeCloseTo(40_500, 8);
    expect(balance.annualGridImportKwh).toBeCloseTo(970_500, 8);
    expect(balance.renewableSharePct).toBeCloseTo(19.125, 8);
    expect(balance.months[0].blocks!.loadKwh[0]).toBeCloseTo(20_000, 8);
    expect(balance.months[0].blocks!.loadKwh[1]).toBeCloseTo(8_050, 8);
    expect(balance.months[0].blocks!.loadKwh[2]).toBeCloseTo(20_000, 8);
    expect(balance.months[0].blocks!.loadKwh[3]).toBeCloseTo(51_950, 8);
    expect(balance.months[0].blocks!.potentialPvKwh).toEqual([5_750, 11_500, 5_750, 0]);
    expect(balance.months.map((month) => month.selfUseKwh)).toEqual(monthlySelfUse);
    expect(balance.months.map((month) => month.exportKwh)).toEqual(monthlyExports);
    expect(balance.months.map((month) => month.gridImportKwh)).toEqual(monthlyImports);
    expect(base.annualBaselineBillRm).toBeCloseTo(600_000, 8);
    expect(base.annualAvoidedRetailRm).toBeCloseTo(103_275, 8);
    expect(base.annualExportCreditRm).toBe(0);
    expect(base.annualModelBillRm).toBeCloseTo(496_725, 8);
  });

  it('changes self-use when capacity changes instead of applying a fixed 85% factor', () => {
    const lowerCapacity = calculateEnergyBalance(canonicalInput({ generation: solar({ capacityKwp: 100 }) }));

    expect(lowerCapacity.annualPotentialGenerationKwh).toBeCloseTo(135_000, 8);
    expect(lowerCapacity.annualSelfUseKwh).toBeCloseTo(135_000, 8);
    expect(lowerCapacity.annualSelfUseKwh! / lowerCapacity.annualPotentialGenerationKwh!).toBe(1);
  });

  it('applies annual degradation from the balance year when the resource input has no explicit year', () => {
    const yearTwo = calculateEnergyBalance(canonicalInput({ yearIndex: 2, generation: solar({ yearIndex: undefined }) }));

    expect(yearTwo.annualPotentialGenerationKwh).toBeCloseTo(268_650, 8);
  });

  it('caps hypothetical ATAP credits by export, MAQ, imports and eligible energy charge', () => {
    const balance = calculateEnergyBalance(canonicalInput());
    const sensitivity = calculateTariffSettlement(balance, { ...tariff, creditMode: 'HYPOTHETICAL_SENSITIVITY' });
    const maqBound = calculateTariffSettlement(balance, {
      ...tariff,
      inverterCapacityKwac: 10,
      hypotheticalSmpRmPerKwh: 0.27,
      creditMode: 'HYPOTHETICAL_SENSITIVITY',
    });

    expect(sensitivity.annualExportCreditRm).toBeCloseTo(10_935, 8);
    expect(sensitivity.annualModelBillRm).toBeCloseTo(485_790, 8);
    expect(maqBound.months[0].creditEligibleKwh).toBe(1_550);
    expect(maqBound.months[0].exportCreditRm).toBeCloseTo(418.5, 8);
  });

  it('uses a base export credit only when evidence and an evidenced rate are supplied', () => {
    const balance = calculateEnergyBalance(canonicalInput());
    const unverified = calculateTariffSettlement(balance, { ...tariff, creditMode: 'BASE' });
    const verified = calculateTariffSettlement(balance, {
      ...tariff,
      verifiedExportRateRmPerKwh: 0.27,
      verifiedCreditEvidenceConfirmed: true,
      creditMode: 'BASE',
    });

    expect(unverified.annualExportCreditRm).toBe(0);
    expect(verified.annualExportCreditRm).toBeCloseTo(10_935, 8);
  });

  it('keeps unavailable tariff inputs unknown in the settlement', () => {
    const balance = calculateEnergyBalance(canonicalInput());
    const settlement = calculateTariffSettlement(balance, {
      ...tariff,
      avoidableEnergyRateRmPerKwh: null,
      creditMode: 'BASE',
    });

    expect(settlement.status).toBe('INSUFFICIENT_EVIDENCE');
    expect(settlement.annualBaselineBillRm).toBeNull();
    expect(settlement.annualModelBillRm).toBeNull();
    expect(settlement.annualAvoidedRetailRm).toBeNull();
  });

  it('curtails SELCO surplus and gives no export credit', () => {
    const balance = calculateEnergyBalance(canonicalInput({ exportArrangement: 'SELCO' }));
    const settlement = calculateTariffSettlement(balance, { ...tariff, creditMode: 'HYPOTHETICAL_SENSITIVITY' });

    expect(balance.annualExportKwh).toBe(0);
    expect(balance.annualCurtailmentKwh).toBeCloseTo(40_500, 8);
    expect(balance.annualDeliveredGenerationKwh).toBeCloseTo(229_500, 8);
    expect(settlement.annualExportCreditRm).toBe(0);
  });

  it('switches an ATAP scenario to zero export after its 10-year term', () => {
    const balance = calculateEnergyBalance(canonicalInput({ yearIndex: 11 }));
    const settlement = calculateTariffSettlement(balance, { ...tariff, creditMode: 'HYPOTHETICAL_SENSITIVITY' });

    expect(balance.annualExportKwh).toBe(0);
    expect(balance.annualCurtailmentKwh).toBeGreaterThan(0);
    expect(settlement.annualExportCreditRm).toBe(0);
  });

  it('keeps unknown demand unknown and defines zero-demand share as unavailable', () => {
    const unknown = calculateEnergyBalance(canonicalInput({ annualDemandKwh: null, monthlyDemandKwh: null }));
    const zero = calculateEnergyBalance(canonicalInput({ annualDemandKwh: 0, monthlyDemandKwh: Array(12).fill(0) }));

    expect(unknown.annualDemandKwh).toBeNull();
    expect(unknown.annualSelfUseKwh).toBeNull();
    expect(unknown.annualGridImportKwh).toBeNull();
    expect(zero.annualDemandKwh).toBe(0);
    expect(zero.renewableSharePct).toBeNull();
  });

  it('computes annual demand with a labelled assumed profile when monthly data is absent', () => {
    const result = calculateEnergyBalance(canonicalInput({ monthlyDemandKwh: null, renewableTargetPct: null }));

    expect(result.status).toBe('COMPUTED');
    expect(result.loadProfileAssumed).toBe(true);
    expect(result.months[0].demandKwh).toBe(100_000);
    expect(result.annualDemandKwh).toBe(1_200_000);
    expect(result.targetGapKwh).toBeNull();
    expect(result.unknownFields).not.toContain('monthlyDemandKwh');
  });

  it('reconciles physical self-use and grid imports and keeps emissions physical', () => {
    const balance = calculateEnergyBalance(canonicalInput());
    const emissions = calculatePhysicalEmissions(balance.annualSelfUseKwh, 0.74);

    expect(balance.annualSelfUseKwh! + balance.annualGridImportKwh!).toBeCloseTo(balance.annualDemandKwh!, 8);
    expect(balance.annualSelfUseKwh! + balance.annualExportKwh! + balance.annualCurtailmentKwh!).toBeCloseTo(balance.annualPotentialGenerationKwh!, 8);
    expect(emissions.avoidedLocationBasedTco2e).toBeCloseTo(169.83, 8);
    expect(calculatePhysicalEmissions(null, 0.74).avoidedLocationBasedTco2e).toBeNull();
  });

  it('uses calendar billing days for the monthly MAQ', () => {
    const balance = calculateEnergyBalance(canonicalInput());
    const settlement = calculateTariffSettlement(balance, { ...tariff, creditMode: 'HYPOTHETICAL_SENSITIVITY' });

    expect(balance.months.map((m) => m.days)).toEqual(CANONICAL_DAYS);
    expect(settlement.months[0].maqKwh).toBe(180 * 5 * 31);
  });
});
