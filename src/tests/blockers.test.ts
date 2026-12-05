import { describe, expect, it } from 'vitest';
import { getFixture } from '@/fixtures/loader';
import { calculateFinance, type FinanceInput } from '@/domain/finance/calculations';
import { validatePanelLayout, type PanelLayoutGeometry } from '@/domain/geometry/layout';
import { evaluateSpatialEvidence } from '@/domain/geometry/spatialEvidence';
import { buildCanonicalPolicyRegistry, evaluatePolicy, evaluateProgrammeCompatibility, type PolicyEvaluationInput } from '@/domain/policy/evaluation';
import { deriveScenarioBlockers, simulateCounterfactual, type BlockerEvaluationInput } from '@/domain/blockers/engine';

const fixture = getFixture();
const atap = buildCanonicalPolicyRegistry(fixture.policyVersions, fixture.sources).find((policy) => policy.id === 'ATAP-2026')!;
const geometry = fixture.geometry as PanelLayoutGeometry;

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
        monthlySpecificYieldKwhPerKwp: [115, 110, 125, 118, 115, 105, 112, 118, 112, 112, 102, 106],
        annualSpecificYieldKwhPerKwp: 1_350,
        weatherFactor: 1,
      },
      exportArrangement: 'ATAP',
      yearIndex: 1,
    },
    financingModel: 'LOAN',
    systemCapexRm: 600_000,
    financingCashRm: 220_000,
    operatingReserveRm: 100_000,
    approvedEquityBudgetRm: 120_000,
    assumptions: {
      capexRmPerKwp: 3_000, annualOmFraction: 0.01, annualDegradationFraction: 0.005, discountRate: 0.06,
      loanFraction: 0.8, loanAnnualRate: 0.05, loanMonths: 120, replacementYear: 13, replacementRmPerKwp: 300,
      avoidableRateRmPerKwh: 0.45, nonAvoidableMonthlyRm: 5_000, hypotheticalSmpRmPerKwh: 0.27,
      ppaRateRmPerKwh: 0.35, ppaTermYears: 10, procurementPremiumRmPerKwh: 0.18, procurementAnnualKwh: 0,
      procurementTermYears: 3, procurementRenews: true, horizonYears: 25,
    },
    includeHypotheticalCredits: false,
    ...overrides,
  };
}

function policyInput(overrides: Partial<PolicyEvaluationInput> = {}): PolicyEvaluationInput {
  return {
    projectMode: 'EXISTING', directTnbAccount: true, multiTenant: false, ownership: 'OWNED', consent: 'GRANTED',
    leaseEnd: null, implementationDate: '2027-01-01', requestedContractYears: 10, acCapacityKw: 180,
    meanOrDeclaredDemandKw: 300, networkCapKwac: null, installationType: 'ROOFTOP', existingSolarProgramme: 'NONE',
    connectionStudyVerified: false, propertyRightsVerified: false, officialApprovalVerified: false, financingArranged: false,
    budgetFeasible: true, getQuotaVerified: null, certificateRightsVerified: null, ...overrides,
  };
}

function context(overrides: Partial<BlockerEvaluationInput> = {}): BlockerEvaluationInput {
  const policyFacts = policyInput();
  const finance = financeInput();
  const layout = validatePanelLayout(geometry, [{ id: 'PV-OUTSIDE', x: 63.8, y: 10.15, z: 3.25 }]);
  const spatial = evaluateSpatialEvidence(layout, [{
    id: 'PBT-ZONING', kind: 'ZONING', dataState: 'UNKNOWN', quality: 'MISSING',
    sourceLabel: 'Authorised PBT GIS not supplied', evidenceIds: [],
  }]);
  return {
    projectId: 'PROJ-A', scenarioId: 'P-LOAN', revision: 1, financingModel: 'LOAN', financeInput: finance,
    finance: calculateFinance(finance), policyInput: policyFacts, policy: evaluatePolicy(policyFacts, atap),
    compatibility: evaluateProgrammeCompatibility(['ATAP-2026'], [atap]), layout, spatial,
    ...overrides,
  };
}

describe('derived blockers and counterfactual simulations (FR-044–045)', () => {
  it('derives actionable property, technical, finance, geometry and unknown-GIS blockers', () => {
    const blockers = deriveScenarioBlockers(context());
    const byId = Object.fromEntries(blockers.map((blocker) => [blocker.id, blocker]));

    expect(byId['BL-P02-PROPERTY-PROJ-A-P-LOAN']?.ownerRole).toBe('BUSINESS');
    expect(byId['BL-P02-TECHNICAL-PROJ-A-P-LOAN']?.ownerRole).toBe('PROVIDER');
    expect(byId['BL-P02-FINANCE-PROJ-A-P-LOAN']?.ownerRole).toBe('FINANCE');
    expect(byId['BL-P02-GEOMETRY-PROJ-A-P-LOAN']?.affectedScenarioIds).toEqual(['P-LOAN']);
    expect(byId['BL-P02-SPATIAL-PBT-ZONING-PROJ-A-P-LOAN']?.severity).toBe('REVIEW');
    expect(blockers.every((blocker) => blocker.requiredEvidence.length > 0 && blocker.nextActions.length > 0)).toBe(true);
  });

  it('converts a confirmed funding shortfall into a budget blocker', () => {
    const finance = financeInput({ financingCashRm: 200_000, operatingReserveRm: 150_000, approvedEquityBudgetRm: 50_000 });
    const blockers = deriveScenarioBlockers(context({ financeInput: finance, finance: calculateFinance(finance) }));
    const budget = blockers.find((blocker) => blocker.category === 'Affordability');

    expect(budget?.severity).toBe('BLOCKING');
    expect(budget?.ownerRole).toBe('BUSINESS');
    expect(budget?.reason).toContain('70,000');
    expect(budget?.supportedAlternatives).toContain('Compare a smaller system or PPA pathway.');
  });

  it('simulates consent as a separate hypothetical and leaves actual facts and blockers unchanged', () => {
    const actualPolicyInput = policyInput({ ownership: 'RENTED', consent: 'PENDING' });
    const base = context({ policyInput: actualPolicyInput, policy: evaluatePolicy(actualPolicyInput, atap) });
    const actualBlockers = deriveScenarioBlockers(base);
    const simulated = simulateCounterfactual(base, atap, { type: 'CONSENT_GRANTED' });

    expect(simulated.counterfactual).toBe(true);
    expect(simulated.simulatedPolicyInput.consent).toBe('GRANTED');
    expect(simulated.actualState.consent).toBe('PENDING');
    expect(simulated.actualState.blockerIds).toContain('BL-P02-PROPERTY-PROJ-A-P-LOAN');
    expect(simulated.simulatedBlockers.some((blocker) => blocker.id === 'BL-P02-PROPERTY-PROJ-A-P-LOAN')).toBe(false);
    expect(simulated.simulatedBlockers.some((blocker) => blocker.id === 'BL-P02-PROPERTY-TERM-PROJ-A-P-LOAN')).toBe(true);
    expect(actualPolicyInput.consent).toBe('PENDING');
    expect(deriveScenarioBlockers(base).map((blocker) => blocker.id)).toEqual(actualBlockers.map((blocker) => blocker.id));
  });

  it('recalculates supported lower-capacity and PPA counterfactuals without overwriting the base result', () => {
    const base = context();
    const lower = simulateCounterfactual(base, atap, { type: 'CAPACITY', capacityKwp: 150, acCapacityKw: 135 });
    const ppa = simulateCounterfactual(base, atap, { type: 'FINANCING_MODEL', financingModel: 'PPA' });

    expect(lower.simulatedFinanceInput.energy.generation.capacityKwp).toBe(150);
    expect(lower.financeResult.yearOneNetBenefitRm).not.toBe(base.finance.yearOneNetBenefitRm);
    expect(ppa.simulatedFinanceInput.financingModel).toBe('PPA');
    expect(ppa.financeResult.upfrontRm).toBe(0);
    expect(ppa.financeResult.yearOneNetBenefitRm).toBeCloseTo(22_950, 8);
    expect(base.financeInput.energy.generation.capacityKwp).toBe(200);
    expect(base.finance.financingModel).toBe('LOAN');
  });
});
