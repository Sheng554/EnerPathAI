import { describe, expect, it } from 'vitest';
import { initialOverlay } from '@/features/p04/workflow';
import { decideRevision } from '@/features/p04/RevisionDecision';
import { getP04Context } from '@/services/p04/canonical';
describe('P04 human revision TC-18', () => {
  it('preserves installed assets on approval and decline and rejects stale evidence', () => {
    const base = initialOverlay('PROJ-C');
    base.revisionDraft = {
      id: 'REV-C-002',
      parentId: 'SNAP-C-001',
      eventId: 'DIAG-OBS-FAULT-2',
      additionalKwp: 50,
      evidenceVersion: '{}',
      status: 'REQUESTED',
    };
    expect(() =>
      decideRevision(
        base,
        'DIAG-OBS-FAULT-2',
        'BUSINESS',
        'APPROVED_INTERNAL_DEMO',
        true,
      ),
    ).toThrow();
    const approved = decideRevision(
      base,
      'DIAG-OBS-FAULT-2',
      'APPROVER',
      'APPROVED_INTERNAL_DEMO',
      true,
    );
    expect(approved.decisionSnapshots?.[0].installedKwp).toBe(200);
    expect(approved.decisionSnapshots?.[0].proposedTotalKwp).toBe(250);
    const declined = decideRevision(
      base,
      'DIAG-OBS-FAULT-2',
      'BUSINESS',
      'DECLINED',
    );
    expect(declined.decisionSnapshots).toBeUndefined();
    expect(getP04Context('PROJ-C', 'BUSINESS').result?.capacityKwp.value).toBe(
      200,
    );
    base.revisionDraft.evidenceVersion = 'stale';
    expect(() =>
      decideRevision(
        base,
        'DIAG-OBS-FAULT-2',
        'APPROVER',
        'APPROVED_INTERNAL_DEMO',
        true,
      ),
    ).toThrow();
  });
});
