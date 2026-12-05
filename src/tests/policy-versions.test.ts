import { describe, expect, it } from 'vitest';
import { getFixture } from '@/fixtures/loader';
import { buildCanonicalPolicyRegistry } from '@/domain/policy/evaluation';
import {
  comparePolicyVersions,
  createPolicyDraft,
  createPolicyRollbackDraft,
  markPolicyImpactStale,
  publishPolicyDraft,
  recordPolicyTestOutcome,
  reviewPolicyDraft,
  submitPolicyDraftForReview,
} from '@/domain/policy/versions';

const fixture = getFixture();
const versions = buildCanonicalPolicyRegistry(fixture.policyVersions, fixture.sources);
const atap = versions.find((policy) => policy.id === 'ATAP-2026')!;

describe('policy version review and impact (FR-031–032, TC-07)', () => {
  it('compares structured rules and metadata without modifying either version', () => {
    const revised = { ...atap, id: 'ATAP-2027-DEMO', effectiveFrom: '2027-01-01', ruleSummaries: [...atap.ruleSummaries, 'hypothetical network cap 150 kWac'] };
    const diff = comparePolicyVersions(atap, revised);

    expect(diff.map((item) => item.field)).toContain('id');
    expect(diff.map((item) => item.field)).toContain('effectiveFrom');
    expect(diff.find((item) => item.field === 'ruleSummaries')?.after).toContain('hypothetical network cap 150 kWac');
    expect(atap.id).toBe('ATAP-2026');
    expect(atap.ruleSummaries).not.toContain('hypothetical network cap 150 kWac');
  });

  it('blocks review and demo publication until all required tests pass', () => {
    const draft = createPolicyDraft(atap, 'ATAP-2026-DEMO-CAP', 'author-a', ['AC-CAP-TEST', 'NO-APPROVAL-CLAIM-TEST'], {
      ruleSummaries: [...atap.ruleSummaries, 'DEMO only: 150 kWac network cap'],
    });
    const onePassed = recordPolicyTestOutcome(draft, 'AC-CAP-TEST', true, '166.5 kWp maximum checked', 'author-a', '2026-12-05T00:00:00Z');

    expect(() => reviewPolicyDraft(onePassed, { decision: 'ACCEPT', reviewerId: 'reviewer-b', notes: 'Reviewed', at: '2026-12-05T00:01:00Z' })).toThrow(/required tests/);
    expect(() => publishPolicyDraft(onePassed, 'reviewer-b', '2026-12-05T00:02:00Z')).toThrow(/accepted/);
  });

  it('requires a distinct reviewer and preserves review/test history on demo publication', () => {
    let draft = createPolicyDraft(atap, 'ATAP-2026-DEMO-CAP', 'author-a', ['AC-CAP-TEST'], {
      ruleSummaries: [...atap.ruleSummaries, 'DEMO only: 150 kWac network cap'],
    });
    draft = recordPolicyTestOutcome(draft, 'AC-CAP-TEST', true, 'Capacity arithmetic passed', 'author-a', '2026-12-05T00:00:00Z');
    draft = submitPolicyDraftForReview(draft, 'author-a', '2026-12-05T00:00:30Z');

    expect(() => reviewPolicyDraft(draft, { decision: 'ACCEPT', reviewerId: 'author-a', notes: 'Self review', at: '2026-12-05T00:01:00Z' })).toThrow(/different user/);
    draft = reviewPolicyDraft(draft, { decision: 'ACCEPT', reviewerId: 'reviewer-b', notes: 'Reviewed for demo only', at: '2026-12-05T00:02:00Z' });
    const published = publishPolicyDraft(draft, 'reviewer-b', '2026-12-05T00:03:00Z');

    expect(published.status).toBe('PUBLISHED_DEMO');
    expect(published.version.verificationState).toBe('DEMO_HYPOTHETICAL');
    expect(published.version.id).toBe('ATAP-2026-DEMO-CAP');
    expect(published.history.map((event) => event.action)).toEqual(['DRAFT_CREATED', 'TEST_PASSED', 'SUBMITTED_FOR_REVIEW', 'REVIEW_ACCEPTED', 'DEMO_PUBLISHED']);
    expect(atap.verificationState).toBe('SOURCE_CHECKED_PARTIAL');
  });

  it('creates rollback as a new reviewed successor instead of overwriting history', () => {
    const newer = { ...atap, id: 'ATAP-2027-DEMO', ruleSummaries: [...atap.ruleSummaries, 'temporary changed rule'] };
    const rollback = createPolicyRollbackDraft(newer, atap, 'ATAP-2028-ROLLBACK-DEMO', 'admin-a', ['ROLLBACK-REGRESSION']);

    expect(rollback.version.id).toBe('ATAP-2028-ROLLBACK-DEMO');
    expect(rollback.version.ruleSummaries).toEqual(atap.ruleSummaries);
    expect(rollback.status).toBe('DRAFT');
    expect(rollback.history[0].action).toBe('ROLLBACK_DRAFT_CREATED');
    expect(newer.ruleSummaries).toContain('temporary changed rule');
  });

  it('marks affected scenario evaluations stale while preserving their historical revision', () => {
    const impact = markPolicyImpactStale([
      { scenarioId: 'P-LOAN', revision: 4, policyVersionIds: ['ATAP-2026'] },
      { scenarioId: 'P-GET', revision: 2, policyVersionIds: ['GET-2025'] },
    ], 'ATAP-2026', 'ATAP-2026-DEMO-CAP');

    expect(impact).toEqual([{
      scenarioId: 'P-LOAN',
      historicalRevision: 4,
      priorPolicyVersionId: 'ATAP-2026',
      successorPolicyVersionId: 'ATAP-2026-DEMO-CAP',
      stale: true,
      historicalEvaluationPreserved: true,
    }]);
  });
});
