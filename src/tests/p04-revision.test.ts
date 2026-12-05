import { describe, expect, it } from 'vitest';
import {
  initialOverlay,
  useWorkflow,
  workflowKey,
} from '@/features/p04/workflow';
import {
  createRevision,
  decideRevision,
  revisionHandoff,
} from '@/domain/monitoring/revisions';
import { demandGrowthEventId as event } from '@/domain/monitoring/diagnosis';
import { useSession } from '@/stores/session';
import { getP04Context } from '@/services/p04/canonical';
describe('FR-089/090 immutable revisions and typed handoff', () => {
  const create = (o = initialOverlay('PROJ-C')) =>
    createRevision(o, 'PROJ-C', 'SNAP-C-001', event, 50, 'BUSINESS', 'draft');
  it('rejects wrong contexts and prevents silent replacement of final versions', () => {
    expect(() =>
      createRevision(
        initialOverlay('PROJ-C'),
        'PROJ-C',
        'SNAP-C-001',
        'DIAG-OBS-MISSING',
        50,
        'BUSINESS',
        'draft',
      ),
    ).toThrow();
    let o = decideRevision(create(), event, 'BUSINESS', 'REQUESTED');
    expect(() =>
      decideRevision(o, event, 'BUSINESS', 'APPROVED_INTERNAL_DEMO', true),
    ).toThrow();
    o = decideRevision(
      o,
      event,
      'APPROVER',
      'APPROVED_INTERNAL_DEMO',
      true,
      'conditional internal',
    );
    expect(o.decisionSnapshots?.[0].installedKwp).toBe(200);
    expect(() => create(o)).toThrow(/overwritten/);
    const next = createRevision(
      o,
      'PROJ-C',
      'SNAP-C-001',
      event,
      100,
      'BUSINESS',
      'explicit successor',
      o.revisionDraft!.id,
    );
    expect(next.revisionDraft!.version).toBe(2);
    expect(next.revisionHistory![0]).toEqual(o.revisionDraft);
    expect(next.decisionSnapshots).toEqual(o.decisionSnapshots);
    expect(revisionHandoff(next.revisionDraft!)).toMatchObject({
      contractVersion: 'P04-REVISION-1',
      parentSnapshotId: 'SNAP-C-001',
      changes: { additionalKwp: 100, proposedTotalKwp: 300 },
      installedKwp: 200,
      studioStatus: 'PENDING_P03',
      evaluationStatus: 'PENDING_P02',
    });
  });
  it('declines without installation changes, and requires a successor after evidence requests', () => {
    const requested = decideRevision(create(), event, 'BUSINESS', 'REQUESTED');
    expect(() =>
      decideRevision(requested, event, 'BUSINESS', 'DECLINED'),
    ).toThrow();
    const declined = decideRevision(
      requested,
      event,
      'APPROVER',
      'DECLINED',
      false,
      'budget unverified',
    );
    expect(declined.decisionSnapshots).toBeUndefined();
    expect(declined.revisionDraft!.decisions.at(-1)?.reason).toBe(
      'budget unverified',
    );
    expect(getP04Context('PROJ-C', 'BUSINESS').result!.capacityKwp.value).toBe(
      200,
    );
    const evidence = decideRevision(
      requested,
      event,
      'APPROVER',
      'EVIDENCE_REQUESTED',
    );
    expect(() =>
      decideRevision(evidence, event, 'BUSINESS', 'REQUESTED'),
    ).toThrow();
  });
  it('marks an active proposal stale after threshold changes', () => {
    useSession.setState({ role: 'BUSINESS' });
    const key = workflowKey('PROJ-C', 'SNAP-C-001');
    useWorkflow.setState({ overlays: { [key]: create() } });
    useWorkflow
      .getState()
      .update(
        'PROJ-C',
        'SNAP-C-001',
        'ALERT_SETTINGS_CHANGED',
        'threshold corrected',
        (o) => ({
          ...o,
          alertSettings: { version: 1, coverage: 95, threshold: -15 },
        }),
      );
    const stale = useWorkflow.getState().overlays[key];
    expect(stale.revisionDraft!.status).toBe('REEVALUATION_REQUIRED');
    expect(() => decideRevision(stale, event, 'BUSINESS', 'REQUESTED')).toThrow(
      /Evidence/,
    );
  });
});
