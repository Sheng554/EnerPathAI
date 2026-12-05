import { describe, expect, it } from 'vitest';
import { getFixture } from '@/fixtures/loader';
import {
  buildCanonicalPolicyRegistry,
  evaluatePolicy,
  evaluateProgrammeCompatibility,
  type PolicyEvaluationInput,
} from '@/domain/policy/evaluation';

const canonical = getFixture();
const registry = buildCanonicalPolicyRegistry(canonical.policyVersions, canonical.sources);

function policyInput(overrides: Partial<PolicyEvaluationInput> = {}): PolicyEvaluationInput {
  return {
    projectMode: 'EXISTING',
    directTnbAccount: true,
    multiTenant: false,
    ownership: 'OWNED',
    consent: 'GRANTED',
    leaseEnd: null,
    implementationDate: '2027-01-01',
    requestedContractYears: 10,
    acCapacityKw: 180,
    meanOrDeclaredDemandKw: 300,
    networkCapKwac: null,
    installationType: 'ROOFTOP',
    existingSolarProgramme: 'NONE',
    connectionStudyVerified: false,
    propertyRightsVerified: false,
    officialApprovalVerified: false,
    financingArranged: false,
    budgetFeasible: true,
    getQuotaVerified: null,
    certificateRightsVerified: null,
    ...overrides,
  };
}

describe('canonical policy registry and screening (FR-028–030, TC-06)', () => {
  it('preserves canonical policy version, source, authority, dates and partial verification', () => {
    const atap = registry.find((policy) => policy.id === 'ATAP-2026')!;

    expect(registry).toHaveLength(10);
    expect(atap.authority).toBe('Sustainable Energy Development Authority Malaysia (SEDA)');
    expect(atap.sourceUrl).toContain('seda.gov.my');
    expect(atap.effectiveFrom).toBe('2026-01-01');
    expect(atap.verificationState).toBe('SOURCE_CHECKED_PARTIAL');
    expect(atap.ruleSummaries.length).toBeGreaterThan(0);
  });

  it('keeps ATAP numeric passes separate from network evidence and commitment readiness', () => {
    const result = evaluatePolicy(policyInput(), registry.find((policy) => policy.id === 'ATAP-2026')!);

    expect(result.ruleTrace.find((rule) => rule.ruleId === 'ATAP-EXISTING')?.status).toBe('PASS');
    expect(result.ruleTrace.find((rule) => rule.ruleId === 'ATAP-AC')?.status).toBe('PASS');
    expect(result.ruleTrace.find((rule) => rule.ruleId === 'ATAP-NETWORK')?.status).toBe('CONDITIONAL');
    expect(result.screening).toBe('CONDITIONAL');
    expect(result.readyToCommit).toBe(false);
    expect(result.officialApproval).toBe('NOT_ASSERTED');
  });

  it('distinguishes confirmed account incompatibility from missing account evidence', () => {
    const atap = registry.find((policy) => policy.id === 'ATAP-2026')!;
    const noDirectAccount = evaluatePolicy(policyInput({ directTnbAccount: false, multiTenant: true }), atap);
    const unknownAccount = evaluatePolicy(policyInput({
      directTnbAccount: null,
      multiTenant: null,
      connectionStudyVerified: true,
      networkCapKwac: 300,
      propertyRightsVerified: true,
    }), atap);

    expect(noDirectAccount.screening).toBe('INELIGIBLE');
    expect(noDirectAccount.ruleTrace.find((rule) => rule.ruleId === 'ATAP-EXISTING')?.status).toBe('FAIL');
    expect(unknownAccount.screening).toBe('INSUFFICIENT_EVIDENCE');
  });

  it('keeps rented-site consent as a commitment condition, not universal renter ineligibility', () => {
    const atap = registry.find((policy) => policy.id === 'ATAP-2026')!;
    const result = evaluatePolicy(policyInput({ ownership: 'RENTED', consent: 'PENDING' }), atap);
    const propertyRule = result.ruleTrace.find((rule) => rule.ruleId === 'PROPERTY');

    expect(result.screening).toBe('CONDITIONAL');
    expect(propertyRule?.status).toBe('CONDITIONAL');
    expect(propertyRule?.requiredEvidence).toContain('Written property-owner consent');
    expect(result.readyToCommit).toBe(false);
  });

  it('detects a lease that ends before the modeled PPA term', () => {
    const atap = registry.find((policy) => policy.id === 'ATAP-2026')!;
    const result = evaluatePolicy(policyInput({ ownership: 'RENTED', consent: 'PENDING', leaseEnd: '2031-12-31' }), atap);
    const termRule = result.ruleTrace.find((rule) => rule.ruleId === 'PROPERTY-TERM');

    expect(termRule?.status).toBe('CONDITIONAL');
    expect(termRule?.actual).toContain('contract ends 2036-12-31');
    expect(termRule?.requiredEvidence).toContain('Lease extension, break clause or contract termination arrangement');
  });

  it('applies SELCO zero-export treatment and a connection-study condition above 72 kWac', () => {
    const result = evaluatePolicy(policyInput(), registry.find((policy) => policy.id === 'SELCO-2026')!);

    expect(result.ruleTrace.find((rule) => rule.ruleId === 'SELCO-ZERO')?.status).toBe('PASS');
    expect(result.ruleTrace.find((rule) => rule.ruleId === 'SELCO-AC')?.status).toBe('CONDITIONAL');
    expect(result.screening).toBe('CONDITIONAL');
  });

  it('keeps GET quota and certificate rights unknown until evidenced', () => {
    const result = evaluatePolicy(policyInput(), registry.find((policy) => policy.id === 'GET-2025')!);

    expect(result.screening).toBe('INSUFFICIENT_EVIDENCE');
    expect(result.ruleTrace.find((rule) => rule.ruleId === 'GET-RIGHTS')?.status).toBe('UNKNOWN');
    expect(result.readyToCommit).toBe(false);
  });

  it('reports ATAP and SELCO as conflicting pathways and leaves CRESS compatibility unknown', () => {
    const conflict = evaluateProgrammeCompatibility(['ATAP-2026', 'SELCO-2026'], registry);
    const unknown = evaluateProgrammeCompatibility(['ATAP-2026', 'CRESS-2026'], registry);
    const hybridUnknown = evaluateProgrammeCompatibility(['ATAP-2026', 'GET-2025'], registry);

    expect(conflict.status).toBe('INELIGIBLE');
    expect(conflict.conflicts).toHaveLength(1);
    expect(unknown.status).toBe('INSUFFICIENT_EVIDENCE');
    expect(unknown.unknowns.length).toBeGreaterThan(0);
    expect(hybridUnknown.unknowns[0]).toContain('hybrid scheme/certificate compatibility');
  });
});
