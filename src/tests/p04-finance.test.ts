import { describe, expect, it } from 'vitest';
import { getP04Context } from '@/services/p04/canonical';
import { initialOverlay, transitionLoan } from '@/features/p04/workflow';
describe('P04 finance and quotations TC-15/16', () => {
  it('keeps incomplete quote out of normalized ranking', () => {
    const c = getP04Context('PROJ-A', 'BUSINESS');
    expect(c.quotes.map((q) => q.tenYearNominalCapexPlusOmRm)).toEqual([
      660000,
      null,
      661500,
    ]);
    expect(
      c.alternatives.find((r) => r.scenarioId === 'P-QUOTE-B')?.annualNetRm
        .value,
    ).toBeCloseTo(41772.41, 2);
  });
  it('executes readiness, submission, review and decline without accepting automatically', () => {
    const c = getP04Context('PROJ-A', 'BUSINESS');
    let o = initialOverlay('PROJ-A');
    o.documents = c.finance!.documents.map((d) => d.name);
    for (const state of [
      'READY_FOR_SUBMISSION',
      'SUBMITTED_DEMO',
      'UNDER_REVIEW_DEMO',
      'DECLINED_DEMO',
    ] as const)
      o = transitionLoan(o, state, 7);
    expect(o.loan).toBe('DECLINED_DEMO');
    expect(() => transitionLoan(o, 'ACCEPTED_DEMO', 7)).toThrow();
    expect(c.snapshots[0].id).toBe('SNAP-A-001');
    expect(c.snapshots[0].status).toBe('SAVED');
  });
});
