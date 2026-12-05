import { useMemo } from 'react';
import type { AssessmentDraft } from '@/stores/assessment';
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
  const base = useAsync((_signal) => services.getScenarioDraft(projectId, scenarioId), [projectId, scenarioId], !!scenarioId);
  const source = override ?? (base.status === 'success' ? base.data : null);
  const editedAssessment = !!assessmentDraft && isEdited(assessmentDraft);
  const scenarioInput = source && assessmentDraft && editedAssessment ? applyAssessmentDraft(source, assessmentDraft) : source;
  const revision = Math.max(1, assessmentDraft?.revision ?? 1) + revisionBump;
  const inputHash = !override && !editedAssessment ? GOLDEN_INPUT_HASH : scenarioInput ? hashScenarioInputs(scenarioInput) : 'MISSING';
  const request = useMemo<EvaluateRequest | null>(() => scenarioInput ? ({
    projectId, scenarioId, revision, inputHash, scenarioInput: inputHash === GOLDEN_INPUT_HASH ? undefined : scenarioInput,
  }) : null, [projectId, scenarioId, revision, inputHash, JSON.stringify(scenarioInput)]);
  const evaluation = useP02ScenarioEvaluation(request);
  return { base, scenarioInput, request, evaluation, edited: !!override || editedAssessment };
}
