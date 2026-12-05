import { useMemo } from 'react';
import type { AssessmentDraft } from '@/stores/assessment';
import { useP02PolicyAdmin } from '@/stores/p02PolicyAdmin';
import { draftKey, saveScenarioDraft, useP02Drafts } from '@/stores/p02Drafts';
import { services } from '@/services';
import { GOLDEN_INPUT_HASH, type EvaluateRequest, type ScenarioDraftInput } from '@/services/contracts/ServiceAdapter';
import { applyAssessmentDraft } from '@/services/p02/assessmentMapping';
import { hashScenarioInputs } from '@/stores/p02Evaluation';
import { useAsync } from './useAsync';
import { useP02ScenarioEvaluation } from './useP02ScenarioEvaluation';

function isEdited(draft: AssessmentDraft): boolean {
  return Object.values(draft.answers).some((answer) => answer.origin === 'USER' || answer.original !== undefined) ||
    !!draft.extraction?.fields.some((field) => field.correctedValue !== undefined) ||
    draft.tasks.some((task) => !!task.override) || draft.quickScan;
}

export function useP02ScenarioDraft(
  projectId: string,
  scenarioId: string,
  assessmentDraft?: AssessmentDraft,
  override?: ScenarioDraftInput,
  revisionBump = 0,
) {
  const base = useAsync(async (_signal) => ({ projectId, scenarioId, input: await services.getScenarioDraft(projectId, scenarioId), futureCases: await services.getFutureDemandCases(projectId) }), [projectId, scenarioId], !!scenarioId);
  const policyDrafts = useP02PolicyAdmin(state => state.drafts);
  const shared = useP02Drafts(state => state.records[draftKey(projectId, scenarioId)]);
  const sequence = useP02Drafts(state => state.sequence);
  const matches = base.status === 'success' && base.data.projectId === projectId && base.data.scenarioId === scenarioId;
  const canonical = matches ? base.data.input : null;
  const editedAssessment = !!assessmentDraft && isEdited(assessmentDraft);
  const mapped = canonical && assessmentDraft ? applyAssessmentDraft(canonical, assessmentDraft, matches ? base.data.futureCases : []) : canonical;
  // Local policy counterfactual takes precedence and is never written into shared scenario facts.
  const local = override && (!override.identity || (override.identity.projectId === projectId && override.identity.scenarioId === scenarioId)) ? override : undefined;
  const scenarioInput = local ?? shared?.input ?? mapped;
  const revision = Math.max(1, assessmentDraft?.revision ?? 1, shared?.revision ?? 0, sequence) + revisionBump;
  const inputHash = !override && !shared && !editedAssessment ? GOLDEN_INPUT_HASH : scenarioInput ? hashScenarioInputs(scenarioInput) : 'MISSING';
  const request = useMemo<EvaluateRequest | null>(() => scenarioInput ? ({
    projectId, scenarioId, revision, inputHash, scenarioInput: inputHash === GOLDEN_INPUT_HASH ? undefined : scenarioInput,
  }) : null, [projectId, scenarioId, revision, inputHash, JSON.stringify(scenarioInput)]);
  const evaluation = useP02ScenarioEvaluation(request);
  const policyUpdates = policyDrafts.filter(draft => draft.status === 'PUBLISHED_DEMO' && scenarioInput?.policyVersionIds.includes(draft.baseVersionId));
  function applyPolicyUpdates() {
    if (!scenarioInput) return;
    const input = structuredClone(scenarioInput);
    for (const update of policyUpdates) input.policyVersionIds = input.policyVersionIds.map(id => id === update.baseVersionId ? update.version.id : id);
    saveScenarioDraft(projectId, scenarioId, input);
  }
  return { policyUpdates, applyPolicyUpdates, base, scenarioInput, request, evaluation, edited: !!override || !!shared || editedAssessment };
}
