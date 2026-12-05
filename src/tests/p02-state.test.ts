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


describe('assessment material inputs', () => {
  it('does not mutate the source roof constraint and retains assessment revision', async () => {
    const base = (await services.getScenarioDraft('PROJ-A', 'P-LOAN'))!;
    const draft = { projectId: 'PROJ-A', mode: 'EXISTING', revision: 7, answers: {
      roofUsableAreaM2: { value: 500, unknown: false, origin: 'USER', quality: 'ASSUMED', sourceLabel: 'Roof estimate' },
    }, tasks: [] } as unknown as AssessmentDraft;
    const mapped = applyAssessmentDraft(base, draft);
    expect(base.financeInput.energy.roofConstraints?.usableRoofAreaM2).not.toBe(500);
    expect(mapped.assessmentRevision).toBe(7);
  });
  it('maps future demand case, commissioning date and ranking priority', async () => {
    const base = (await services.getScenarioDraft('PROJ-B', 'P-FUTURE'))!;
    const a = (value: string) => ({ value, unknown: false, origin: 'USER', quality: 'ASSUMED', sourceLabel: 'Future plan' });
    const draft = { projectId: 'PROJ-B', mode: 'FUTURE', revision: 3, answers: {
      demandCase: a('HIGH'), commissioningDate: a('2031-03-01'), priority: a('LOW_UPFRONT'),
    }, tasks: [] } as unknown as AssessmentDraft;
    const mapped = applyAssessmentDraft(base, draft, await services.getFutureDemandCases('PROJ-B'));
    expect(mapped.financeInput.energy.annualDemandKwh).toBe(2_400_000);
    expect(mapped.policyInput.meanOrDeclaredDemandKw).toBe(600);
    expect(mapped.policyInput.implementationDate).toBe('2031-03-01');
    expect(mapped.financeInput.energy.calendarYear).toBe(2031);
    expect(mapped.objective).toBe('LOW_UPFRONT');
    expect(mapped.inputEvidence?.demandCase.sourceLabel).toBe('Future plan');
  });
  it('uses a numeric manual solar resource override and records unmodelled inputs', async () => {
    const base = (await services.getScenarioDraft('PROJ-A', 'P-LOAN'))!;
    const draft = { projectId: 'PROJ-A', mode: 'EXISTING', revision: 2, answers: {
      operatingHours: { value: 12, unknown: false, origin: 'USER', quality: 'ASSUMED', sourceLabel: 'Shift estimate' },
    }, tasks: [{ id: 'TASK-SOLAR', override: { value: '1200', reason: 'Manual annual kWh/kWp estimate', origin: 'USER' } }] } as unknown as AssessmentDraft;
    const mapped = applyAssessmentDraft(base, draft);
    expect(mapped.financeInput.energy.generation.annualSpecificYieldKwhPerKwp).toBe(1200);
    expect(mapped.financeInput.energy.generation.monthlySpecificYieldKwhPerKwp?.reduce((a,b) => a+b, 0)).toBeCloseTo(1200);
    expect(mapped.inputEvidence?.operatingHours.value).toBe(12);
    expect(mapped.inputLimitations?.join(' ')).toMatch(/operatingHours/);
  });
});


it('captures typed request inputs before asynchronous evaluation and respects an already aborted signal', async () => {
  const input = (await services.getScenarioDraft('PROJ-A', 'P-LOAN'))!;
  mockAdapter.setLatency(10);
  const request = { projectId: 'PROJ-A', scenarioId: 'P-LOAN', revision: 5, inputHash: hashScenarioInputs(input), scenarioInput: input };
  const promise = evaluateSharedScenario(request);
  input.financeInput.energy.generation.capacityKwp = 999;
  expect((await promise)?.result?.capacityKwp.value).toBe(200);
  const controller = new AbortController();
  controller.abort();
  expect(await evaluateSharedScenario({ ...request, revision: 6 }, controller.signal)).toBeNull();
});
