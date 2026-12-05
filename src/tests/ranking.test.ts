import { describe, expect, it } from 'vitest';
import { rankPathways, type DecisionCandidate } from '@/domain/optimisation/ranking';

const dimensions = {
  technology: { status: 'SUPPORTED' as const, summary: 'Solar PV modeled', evidenceIds: ['ASSUME-01'] },
  regulation: { status: 'CONDITIONAL' as const, summary: 'Preliminary policy screen only', evidenceIds: ['ATAP-2026'] },
  funding: { status: 'SUPPORTED' as const, summary: 'Illustrative finance model', evidenceIds: ['ASSUME-01'] },
  procurement: { status: 'NOT_APPLICABLE' as const, summary: 'No procurement component', evidenceIds: [] },
  incentives: { status: 'NOT_APPLICABLE' as const, summary: 'No verified incentive in base', evidenceIds: [] },
};

function candidate(overrides: Partial<DecisionCandidate> = {}): DecisionCandidate {
  return {
    scenarioId: 'P-LOAN',
    label: 'Solar loan',
    kind: 'ON_SITE',
    dimensions,
    screening: 'CONDITIONAL',
    readyToCommit: false,
    upfrontRm: 120_000,
    yearOneNetBenefitRm: 36_181.26,
    npvRm: 611_626,
    targetClaimPct: 19.125,
    procurementPremiumRm: 0,
    budgetFeasible: true,
    geometryValid: true,
    hardConstraintFailures: [],
    ...overrides,
  };
}

function canonicalCandidates(): DecisionCandidate[] {
  return [
    candidate(),
    candidate({ scenarioId: 'P-SELCO-LOAN', label: 'SELCO loan', npvRm: 611_626 }),
    candidate({ scenarioId: 'P-LOAN-150', label: 'Smaller loan', upfrontRm: 90_000, yearOneNetBenefitRm: 37_767, npvRm: 591_217 }),
    candidate({ scenarioId: 'P-PPA', label: 'PPA', kind: 'PPA', upfrontRm: 0, yearOneNetBenefitRm: 22_950, npvRm: 166_940 }),
    candidate({ scenarioId: 'P-GET', label: 'GET', kind: 'PROCUREMENT', upfrontRm: 0, yearOneNetBenefitRm: -86_400, npvRm: -1_104_481, targetClaimPct: 40, procurementPremiumRm: 86_400, screening: 'INSUFFICIENT_EVIDENCE' }),
    candidate({ scenarioId: 'P-LOAN-250', upfrontRm: 150_000, budgetFeasible: false, npvRm: 628_629 }),
    candidate({ scenarioId: 'P-LOAN-CREDIT', kind: 'SENSITIVITY', npvRm: 686_780 }),
    candidate({ scenarioId: 'P-QUOTE-B', kind: 'INCOMPLETE_QUOTE', npvRm: 665_488 }),
    candidate({ scenarioId: 'P-BASE', kind: 'BASELINE', upfrontRm: 0, yearOneNetBenefitRm: 0, npvRm: 0 }),
  ];
}

describe('deterministic constrained pathway ranking (FR-022–023, FR-035–036, TC-08)', () => {
  it('returns the canonical diverse Top 3 and retains baseline separately', () => {
    const result = rankPathways(canonicalCandidates());

    expect(result.recommendations.map((item) => item.scenarioId)).toEqual(['P-LOAN', 'P-PPA', 'P-GET']);
    expect(result.recommendations.map((item) => item.lane)).toEqual(['LIFECYCLE_VALUE', 'LOW_UPFRONT', 'TARGET_ORIENTED_PROCUREMENT']);
    expect(result.baseline?.scenarioId).toBe('P-BASE');
    expect(result.recommendations[2].screening).toBe('INSUFFICIENT_EVIDENCE');
    expect(result.recommendations.every((item) => !item.readyToCommit)).toBe(true);
  });

  it('excludes confirmed budget/hard failures, sensitivities, incomplete quotes and the baseline', () => {
    const result = rankPathways(canonicalCandidates());
    const excluded = Object.fromEntries(result.otherOptions.map((item) => [item.scenarioId, item.explanation]));

    expect(excluded['P-LOAN-250']).toContain('budget');
    expect(excluded['P-LOAN-CREDIT'].toLowerCase()).toContain('sensitivity');
    expect(excluded['P-QUOTE-B'].toLowerCase()).toContain('quote');
    expect(excluded['P-BASE'].toLowerCase()).toContain('baseline');
    expect(result.recommendations.some((item) => item.scenarioId === 'P-LOAN-250')).toBe(false);
  });

  it('respects a low-upfront objective, returns fewer than three, and explains unavailable lanes', () => {
    const candidates = canonicalCandidates();
    const result = rankPathways(candidates, 'LOW_UPFRONT');
    const only = rankPathways([candidate({ scenarioId: 'P-ONLY' })]);

    expect(result.recommendations[0].scenarioId).toBe('P-LOAN-150');
    expect(only.recommendations.map((item) => item.scenarioId)).toEqual(['P-ONLY']);
    expect(only.unfilledLanes).toContain('LOW_UPFRONT');
    expect(only.unfilledLanes).toContain('TARGET_ORIENTED_PROCUREMENT');
  });
});
