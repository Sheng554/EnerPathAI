import { afterEach, describe, expect, it } from 'vitest';
import type { AssessmentDraft } from '@/stores/assessment';
import { applyAssessmentDraft } from '@/services/p02/assessmentMapping';
import { FIXTURE_INPUT_HASH } from '@/services/mock/MockServiceAdapter';
import { mockAdapter, services } from '@/services';
import { evaluateSharedScenario, hashScenarioInputs, scenarioEvaluationKey, useP02Evaluation } from '@/stores/p02Evaluation';
import { resetDemo } from '@/stores/reset';

afterEach(() => {
  mockAdapter.setLatency(0);
  resetDemo();
});

describe('shared P02 evaluation revisions and P01 evidence mapping', () => {
  it('preserves answer provenance while mapping an edited demand into the model', async () => {
    const base = await services.getScenarioDraft('PROJ-A', 'P-LOAN');
    expect(base).not.toBeNull();
    const draft = {
      projectId: 'PROJ-A', mode: 'EXISTING', revision: 2, currentStep: 'review', completedSteps: [], quickScan: false,
      extraction: null, billHistory: [], conflictResolutions: {}, tasks: [], updatedAt: '2026-12-05T00:00:00Z',
      answers: {
        annualDemandKwh: { value: 900_000, unknown: false, origin: 'USER', quality: 'ESTIMATED', sourceLabel: 'Edited assessment', original: { value: 1_200_000, origin: 'DEMO', quality: 'ASSUMED', sourceLabel: 'Canonical fixture' } },
        availableCashRm: { value: null, unknown: true, origin: 'USER', quality: 'MISSING', sourceLabel: 'Unknown by user' },
      },
    } as AssessmentDraft;
    const mapped = applyAssessmentDraft(base!, draft);
    expect(mapped.financeInput.energy.annualDemandKwh).toBe(900_000);
    expect(mapped.financeInput.energy.monthlyDemandKwh?.reduce((sum, month) => sum + month, 0)).toBeCloseTo(900_000, 6);
    expect(mapped.financeInput.financingCashRm).toBeNull();
    expect(mapped.inputEvidence?.annualDemandKwh).toMatchObject({ quality: 'ESTIMATED', sourceLabel: 'Edited assessment', original: { value: 1_200_000 } });
  });

  it('ignores a delayed older request when a newer revision completes first', async () => {
    const draft = await services.getScenarioDraft('PROJ-A', 'P-LOAN');
    expect(draft).not.toBeNull();
    mockAdapter.setLatency(100);
    const old = evaluateSharedScenario({ projectId: 'PROJ-A', scenarioId: 'P-LOAN', revision: 1, inputHash: FIXTURE_INPUT_HASH });
    await new Promise((resolve) => setTimeout(resolve, 5));
    mockAdapter.setLatency(0);
    const current = evaluateSharedScenario({ projectId: 'PROJ-A', scenarioId: 'P-LOAN', revision: 2, inputHash: hashScenarioInputs(draft) });
    const accepted = await current;
    expect(accepted?.revision).toBe(2);
    expect(await old).toBeNull();
    const key = scenarioEvaluationKey({ projectId: 'PROJ-A', scenarioId: 'P-LOAN', revision: 2, inputHash: hashScenarioInputs(draft) });
    expect(useP02Evaluation.getState().records[key]).toMatchObject({ status: 'success', stale: false });
  });

  it('discards pending evaluation when demo reset changes the generation', async () => {
    mockAdapter.setLatency(100);
    const pending = evaluateSharedScenario({ projectId: 'PROJ-A', scenarioId: 'P-LOAN', revision: 1, inputHash: FIXTURE_INPUT_HASH });
    await new Promise((resolve) => setTimeout(resolve, 5));
    resetDemo();
    expect(await pending).toBeNull();
    expect(useP02Evaluation.getState().records).toEqual({});
  });
});
