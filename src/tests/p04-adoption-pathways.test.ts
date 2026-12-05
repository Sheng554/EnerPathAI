import { describe, expect, it } from 'vitest';
import { initialOverlay, completeMilestone } from '@/features/p04/workflow';
import {
  financingReady,
  milestoneBlockers,
  reconcileMilestones,
} from '@/features/p04/adoptionRules';
describe('FR-067/068 pathway and stale milestone gates', () => {
  it('uses distinct loan, purchase, PPA and procurement funding evidence', () => {
    const base = initialOverlay('PROJ-A');
    expect(financingReady(base)).toBe(false);
    for (const pathway of ['PURCHASE', 'PPA', 'PROCUREMENT'] as const) {
      let o = {
        ...base,
        adoptionContext: {
          pathway,
          scenarioId: 'demo',
          version: `DEMO-${pathway}`,
          propertyMode: 'OWNED' as const,
        },
        contract: true,
        purchaseFundingEvidence: 'funds',
        ppaEvidence: 'PPA',
        procurementEvidence: 'supply',
      };
      expect(financingReady(o)).toBe(true);
      o = completeMilestone(o, 'MILE-05') as typeof o;
      expect(o.loan).toBe('MISSING_DOCUMENTS');
      if (pathway === 'PROCUREMENT')
        expect(
          completeMilestone(o, 'MILE-04').milestoneRecords?.at(-1)?.status,
        ).toBe('NOT_APPLICABLE');
    }
  });
  it('retains historical completion but rejects stale installation gates after a material change', () => {
    let o = {
      ...initialOverlay('PROJ-A'),
      review: 'APPROVED_DEMO',
      landlord: 'OWNED_VERIFIED_DEMO',
      rfq: 'PREPARED_DEMO',
      inspection: 'PASS_DEMO',
      loan: 'ACCEPTED_DEMO' as const,
      contract: true,
      regulatoryEvidence: true,
    };
    for (const id of ['MILE-02', 'MILE-03', 'MILE-04', 'MILE-05', 'MILE-06'])
      o = completeMilestone(o, id) as typeof o;
    const next = reconcileMilestones(
      o,
      { ...o, quoteDraft: 'new quote' },
      'SNAP-A-001',
      'quote changed',
    );
    expect(next.review).toBe('REVIEW_REQUIRED');
    expect(next.milestones).not.toContain('MILE-06');
    expect(next.milestoneRecords).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ id: 'MILE-06', status: 'COMPLETED' }),
        expect.objectContaining({ id: 'MILE-06', status: 'REVIEW_REQUIRED' }),
      ]),
    );
    expect(milestoneBlockers(next, 'MILE-06').join(' ')).toContain('MILE-02');
    expect(() => completeMilestone(next, 'MILE-06')).toThrow();
  });
});
