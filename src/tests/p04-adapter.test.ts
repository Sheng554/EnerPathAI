import { describe, expect, it } from 'vitest';
import { getP04Context, getSnapshot } from '@/services/p04/canonical';

describe('P04 canonical scope', () => {
  it('preserves finance golden values and immutable snapshot', () => {
    const a = getP04Context('PROJ-A', 'BUSINESS');
    expect(a.finance?.monthlyPaymentRm).toBeCloseTo(5091.14, 2);
    expect(
      a.finance?.documents.filter((d) => d.state === 'RECEIVED_DEMO'),
    ).toHaveLength(3);
    expect(Object.isFrozen(a.snapshots[0])).toBe(true);
  });
  it('never leaks installed or finance observations across projects', () => {
    expect(getP04Context('PROJ-A', 'BUSINESS').observations).toHaveLength(0);
    expect(getP04Context('PROJ-C', 'BUSINESS').finance).toBeNull();
    expect(getP04Context('PROJ-B', 'BUSINESS').snapshots).toHaveLength(0);
    expect(() => getSnapshot('PROJ-A', 'SNAP-C-001', 'BUSINESS')).toThrow();
  });
  it('rejects non-business and unknown project contexts', () => {
    expect(() => getP04Context('PROJ-A', 'REGIONAL')).toThrow();
    expect(() => getP04Context('PROJ-A', 'LANDLORD')).toThrow();
    expect(() => getP04Context('bad', 'BUSINESS')).toThrow();
  });
});
