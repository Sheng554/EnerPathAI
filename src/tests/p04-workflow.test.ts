import { beforeEach, describe, expect, it } from 'vitest';
import {
  initialOverlay,
  transitionLoan,
  completeMilestone,
  useWorkflow,
} from '@/features/p04/workflow';
import { resetDemo } from '@/stores/reset';
import { useSession } from '@/stores/session';
describe('P04 guarded overlay', () => {
  beforeEach(() => resetDemo());
  it('blocks missing evidence and invalid financing shortcuts', () => {
    const o = initialOverlay('PROJ-A');
    expect(() => transitionLoan(o, 'READY_FOR_SUBMISSION', 7)).toThrow();
    expect(() => transitionLoan(o, 'APPROVED_DEMO', 7)).toThrow();
    expect(() => completeMilestone(o, 'MILE-06')).toThrow();
  });
  it('guards snapshot ownership and role and participates in demo reset', () => {
    expect(() =>
      useWorkflow
        .getState()
        .update('PROJ-A', 'SNAP-C-001', 'test', 'reason', (o) => o),
    ).toThrow();
    useWorkflow
      .getState()
      .update('PROJ-A', 'SNAP-A-001', 'DRAFT', 'Synthetic reference', (o) => ({
        ...o,
        rfq: 'PREPARED_DEMO',
      }));
    expect(Object.keys(useWorkflow.getState().overlays)).toHaveLength(1);
    useSession.getState().setRole('REGIONAL');
    expect(() =>
      useWorkflow
        .getState()
        .update('PROJ-A', 'SNAP-A-001', 'test', 'reason', (o) => o),
    ).toThrow();
    resetDemo();
    expect(useWorkflow.getState().overlays).toEqual({});
  });
});
