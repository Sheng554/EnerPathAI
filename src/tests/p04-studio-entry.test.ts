import { beforeEach, describe, expect, it } from 'vitest';
import { resetDemo } from '@/stores/reset';
import { services, mockAdapter } from '@/services';
import { GOLDEN_INPUT_HASH } from '@/services/contracts/ServiceAdapter';
import { useSnapshots } from '@/features/studio/snapshots';
import { receiveStudioEntry, resolveStudioEntry } from '@/services/p04/studioEntry';
import { externalInput, preferredScenario } from '@/services/p04/inputs';
import { useWorkflow } from '@/features/p04/workflow';
import { useSession } from '@/stores/session';
import { isMilestoneCurrent } from '@/features/p04/adoptionRules';

beforeEach(() => { resetDemo(); mockAdapter.setLatency(0); });
export async function saveStudioVersion(revision = 1) {
  const response = await services.evaluateScenario({ projectId: 'PROJ-A', scenarioId: 'P-LOAN', revision: 1, inputHash: GOLDEN_INPUT_HASH });
  return useSnapshots.getState().save({ name: 'Saved evaluated scenario', projectId: 'PROJ-A', scenarioId: 'P-LOAN', revision, pathway: null,
    edit: { layout: null, overrides: {}, tenure: 'RECORDED' }, assumptions: {}, horizonYears: 25, policyVersionIds: ['ATAP-2026'], tariffVersionId: 'TARIFF-DEMO-01',
    calculationVersion: response.result!.calculationVersion, result: { ...response.result!, revision } });
}
function receive(snapshotId?: string) { const { snapshots, reviews } = useSnapshots.getState(); return receiveStudioEntry('PROJ-A', snapshots, reviews, snapshotId); }
describe('P03 saved decision review ingestion', () => {
  it('requires explicit selection; imports a native pending review without approving it', async () => {
    expect(receive().state).toBe('EMPTY');
    const saved = await saveStudioVersion();
    expect(receive().state).toBe('UNSELECTED');
    expect(preferredScenario('PROJ-A')).toBeUndefined();
    const review = useSnapshots.getState().startReview(saved.id)!;
    expect(receive().state).toBe('SELECTED');
    expect(preferredScenario('PROJ-A')?.snapshotId).toBe(saved.id);
    const o = useWorkflow.getState().overlays[`PROJ-A:${saved.id}`];
    expect(o.studioDecisionReviewId).toBe(review.id);
    expect(o.review).toBe('REVIEW_REQUIRED');
    expect(isMilestoneCurrent(o, 'MILE-02')).toBe(false);
    expect(externalInput('PROJ-A', saved.id)!.saved.result).toEqual(saved.result);
    expect(externalInput('PROJ-A', saved.id)!.saved.input.assets).toEqual([]);
    expect(externalInput('PROJ-A', saved.id)!.saved.studioCapture).toEqual(saved);
  });
  it('rejects cross-project, mismatched revision and missing snapshot records without canonical fallback', async () => {
    const saved = await saveStudioVersion(); const review = useSnapshots.getState().startReview(saved.id)!;
    expect(resolveStudioEntry('PROJ-A', [{ ...saved, revision: 9 }], [review]).state).toBe('INVALID');
    expect(resolveStudioEntry('PROJ-A', [{ ...saved, scenarioId: 'OTHER' }], [review]).state).toBe('INVALID');
    expect(resolveStudioEntry('PROJ-A', [{ ...saved, projectId: 'PROJ-C' }], [review]).state).toBe('INVALID');
    expect(resolveStudioEntry('PROJ-A', [], [review]).state).toBe('INVALID');
    expect(receive('UNKNOWN').state).toBe('UNSELECTED');
    expect(preferredScenario('PROJ-A')).toBeUndefined();
  });
  it('preserves rejected/changed states on repeat entry and historical approvals on version changes', async () => {
    const first = await saveStudioVersion(); useSnapshots.getState().startReview(first.id); receive();
    useWorkflow.getState().update('PROJ-A', first.id, 'INTERNAL_DECISION', 'Review completed', (o) => ({ ...o, review: 'APPROVED_DEMO' }));
    expect(isMilestoneCurrent(useWorkflow.getState().overlays[`PROJ-A:${first.id}`], 'MILE-02')).toBe(true);
    const second = await saveStudioVersion(2); useSnapshots.getState().startReview(second.id); receive();
    expect(preferredScenario('PROJ-A')?.snapshotId).toBe(second.id);
    expect(useWorkflow.getState().overlays[`PROJ-A:${first.id}`].review).toBe('APPROVED_DEMO');
    for (const review of ['DECLINED', 'CHANGES_REQUESTED']) {
      useWorkflow.getState().update('PROJ-A', second.id, 'INTERNAL_DECISION', 'Review outcome', (o) => ({ ...o, review }));
      const before = structuredClone(useWorkflow.getState().overlays[`PROJ-A:${second.id}`]);
      receive(); receive(first.id);
      expect(useWorkflow.getState().overlays[`PROJ-A:${second.id}`]).toEqual(before);
      expect(preferredScenario('PROJ-A')?.snapshotId).toBe(second.id);
    }
    await useSnapshots.persist.rehydrate(); await useWorkflow.persist.rehydrate(); receive();
    expect(preferredScenario('PROJ-A')?.snapshotId).toBe(second.id);
  });
  it('allows an approver to read a selected native review without granting an approval', async () => {
    const saved = await saveStudioVersion(); useSnapshots.getState().startReview(saved.id);
    useSession.setState({ role: 'APPROVER' }); receive();
    expect(useWorkflow.getState().overlays[`PROJ-A:${saved.id}`].review).toBe('REVIEW_REQUIRED');
  });
});
