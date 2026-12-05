import { describe, expect, it } from 'vitest';
import { completeMilestone, initialOverlay } from '@/features/p04/workflow';
describe('P04 adoption prerequisites', () => {
  it('requires all workstreams and does not permit approval to install equipment', () => {
    let o = initialOverlay('PROJ-A');
    o.review = 'APPROVED_DEMO';
    o = completeMilestone(o, 'MILE-02');
    expect(() => completeMilestone(o, 'MILE-06')).toThrow();
    o.landlord = 'OWNED_VERIFIED_DEMO';
    o = completeMilestone(o, 'MILE-03');
    o.rfq = 'PREPARED_DEMO';
    o.inspection = 'PASS_DEMO';
    o = completeMilestone(o, 'MILE-04');
    o.loan = 'ACCEPTED_DEMO';
    o = completeMilestone(o, 'MILE-05');
    expect(() => completeMilestone(o, 'MILE-06')).toThrow();
    o.contract = true;
    o.regulatoryEvidence = true;
    o = completeMilestone(o, 'MILE-06');
    expect(() => completeMilestone(o, 'MILE-07')).toThrow();
  });
  it('rental decline cannot resolve owned pathway property evidence', () => {
    const o = initialOverlay('PROJ-A');
    o.landlord = 'DECLINED_DEMO';
    expect(() => completeMilestone(o, 'MILE-03')).toThrow();
  });
});
