import type raw from '@/fixtures/enerpath.v1.json';
import { getFixture } from '@/fixtures/loader';
import { readSavedEvaluationInput, type DecisionReviewDraft, type StudioSnapshot } from '@/features/studio/snapshots';
import { getP04Context, type Snapshot } from './canonical';
import { externalInput, preferredScenario, setPreferredScenario, supplyP04Input } from './inputs';
import { inputFromStudioSnapshot } from './studioInput';
import { useWorkflow, workflowKey } from '@/features/p04/workflow';
import type { P04Input } from './contracts';

/** A P03 review is an explicit selection, never an approval. Last appended review wins. */
export function resolveStudioEntry(projectId: string, snapshots: StudioSnapshot[], reviews: DecisionReviewDraft[], snapshotId?: string) {
  const review = [...reviews].reverse().find((r) => r.projectId === projectId && (!snapshotId || r.snapshotId === snapshotId));
  const saved = snapshots.find((s) => s.id === review?.snapshotId && s.projectId === projectId);
  if (!review) return { state: snapshots.some((s) => s.projectId === projectId) ? 'UNSELECTED' : 'EMPTY' } as const;
  if (!saved || review.status !== 'DRAFT' || saved.result.projectId !== projectId || saved.result.scenarioId !== saved.scenarioId
    || saved.result.revision !== saved.revision || saved.calculationVersion !== saved.result.calculationVersion
    || !saved.calculationVersion || !Number.isInteger(saved.revision) || saved.revision < 1) return { state: 'INVALID' } as const;
  return { state: 'SELECTED', saved, review } as const;
}

/** Read-only compatibility adapter. Unknown input fields stay absent, not copied from a fixture evaluation. */
export function studioEntryInput(studio: StudioSnapshot, context?: Pick<P04Input, 'project' | 'site'>): P04Input {
  const c = context ?? getP04Context(studio.projectId, 'BUSINESS');
  const kind = studio.pathway?.kind;
  const captured = readSavedEvaluationInput(studio.id);
  const financingModel = captured?.scenarioInput.financeInput.financingModel ?? (kind === 'ROOFTOP_PPA' ? 'PPA' : kind === 'PROCUREMENT' || kind === 'BASELINE' ? 'PROCUREMENT' : kind === 'ROOFTOP_OWNED' ? 'LOAN' : (getFixture() as unknown as typeof raw).scenarioInputs.find((input) => input.projectId === studio.projectId && input.scenarioId === studio.scenarioId)?.financingModel);
  if (!financingModel) throw new Error('The saved scenario must include its selected energy pathway.');
  const input: Snapshot['input'] = {
    projectId: studio.projectId, siteId: c.site.id, scenarioId: studio.scenarioId, revision: studio.revision,
    assets: [], financingModel,
    overrides: {}, policyVersionIds: [...studio.policyVersionIds],
    ...(studio.horizonYears == null ? {} : { horizonYears: studio.horizonYears }),
    ...(studio.tariffVersionId == null ? {} : { tariffVersionId: studio.tariffVersionId }),
  };
  // Native null metadata means not captured; the existing adapter checks exact captured values.
  const supplied = inputFromStudioSnapshot(studio, { contractVersion: 'P04-1', project: { ...c.project, selectedScenarioId: studio.scenarioId }, site: c.site,
    input, policyBlockers: studio.result.blockers, observations: [] });
  supplied.saved.studioCapture = structuredClone(studio);
  if (captured?.projectId === studio.projectId && captured.scenarioId === studio.scenarioId && captured.revision === studio.revision) supplied.assessment = structuredClone(captured.scenarioInput);
  return supplied;
}

export function receiveStudioEntry(projectId: string, snapshots: StudioSnapshot[], reviews: DecisionReviewDraft[], snapshotId?: string, context?: Pick<P04Input, 'project' | 'site'>) {
  const entry = resolveStudioEntry(projectId, snapshots, reviews, snapshotId);
  if (entry.state !== 'SELECTED') return entry;
  const { saved, review } = entry;
  const key = workflowKey(projectId, saved.id);
  const existing = useWorkflow.getState().overlays[key];
  // A historical URL can load its records but must not change the active preference.
  const consumed = existing?.studioDecisionReviewId === review.id;
  const cached = externalInput(projectId, saved.id);
  if (cached) {
    if (cached.saved.input.projectId !== saved.projectId || cached.saved.input.scenarioId !== saved.scenarioId || cached.saved.input.revision !== saved.revision) throw new Error('The saved review does not match its original version.');
    if (JSON.stringify(cached.saved.result) !== JSON.stringify(saved.result) || (cached.saved.studioCapture && JSON.stringify(cached.saved.studioCapture) !== JSON.stringify(saved))) throw new Error('The saved review version differs from its original evaluation. Save and select a new version.');
  }
  if (!cached) supplyP04Input(studioEntryInput(saved, context));
  if (!consumed) {
    const c = getP04Context(projectId, 'BUSINESS', saved.id);
    useWorkflow.getState().update(projectId, saved.id, 'STUDIO_REVIEW_RECEIVED', 'Selected saved scenario received from Energy Studio', (o) => ({ ...o,
      studioDecisionReviewId: review.id, preferredSelection: o.preferredSelection ?? { at: review.createdAt, reason: 'Selected in Energy Studio' },
      adoptionContext: o.adoptionContext ?? { version: saved.id, scenarioId: saved.scenarioId, pathway: c.snapshots[0].input.financingModel === 'PPA' ? 'PPA' : c.snapshots[0].input.financingModel === 'PROCUREMENT' ? 'PROCUREMENT' : ['CASH', 'PURCHASE'].includes(c.snapshots[0].input.financingModel) ? 'PURCHASE' : 'LOAN', propertyMode: c.site.ownership.value === 'RENTED' ? 'RENTED' : 'OWNED' },
    }));
  }
  if ((!consumed && reviews.filter((r) => r.projectId === projectId).at(-1)?.id === review.id) || !preferredScenario(projectId)) setPreferredScenario({ projectId, scenarioId: saved.scenarioId, snapshotId: saved.id, revision: saved.revision });
  return entry;
}
