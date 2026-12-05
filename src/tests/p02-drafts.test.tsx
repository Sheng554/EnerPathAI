import { afterEach, describe, expect, it } from 'vitest';
import { act, renderHook, waitFor } from '@testing-library/react';
import { services, mockAdapter } from '@/services';
import { resetDemo } from '@/stores/reset';
import { saveScenarioDraft, useP02Drafts } from '@/stores/p02Drafts';
import { useP02ScenarioDraft } from '@/hooks/useP02ScenarioDraft';

afterEach(() => { mockAdapter.setLatency(0); act(() => resetDemo()); });
describe('shared draft consumers', () => {
  it('retains financial changes across page remounts and isolates projects and reset', async () => {
    mockAdapter.setLatency(0);
    const input = (await services.getScenarioDraft('PROJ-A', 'P-LOAN'))!;
    input.financeInput.energy.generation.capacityKwp = 150;
    input.financeInput.systemCapexRm = undefined;
    saveScenarioDraft('PROJ-A', 'P-LOAN', input);
    const first = renderHook(() => useP02ScenarioDraft('PROJ-A', 'P-LOAN'));
    await waitFor(() => expect(first.result.current.evaluation.status).toBe('success'));
    expect(first.result.current.evaluation.response?.evaluation?.finance.systemCapexRm).toBe(450000);
    first.unmount();
    const next = renderHook(({ projectId, scenarioId }) => useP02ScenarioDraft(projectId, scenarioId), { initialProps: { projectId: 'PROJ-A', scenarioId: 'P-LOAN' } });
    await waitFor(() => expect(next.result.current.evaluation.status).toBe('success'));
    expect(next.result.current.scenarioInput?.financeInput.energy.generation.capacityKwp).toBe(150);
    next.rerender({ projectId: 'PROJ-B', scenarioId: 'P-FUTURE' });
    expect(next.result.current.evaluation.response?.projectId).not.toBe('PROJ-A');
    await waitFor(() => expect(next.result.current.evaluation.response?.projectId).toBe('PROJ-B'));
    next.unmount();
    act(() => resetDemo());
    expect(useP02Drafts.getState().records).toEqual({});
  });
  it('keeps counterfactual policy facts local and applies them after assessment evidence', async () => {
    mockAdapter.setLatency(0);
    const input = (await services.getScenarioDraft('PROJ-A', 'P-LOAN'))!;
    input.policyInput.consent = 'GRANTED';
    const draft = { projectId: 'PROJ-A', mode: 'EXISTING', revision: 2, answers: { consent: { value: 'PENDING', unknown: false, origin: 'USER', quality: 'ASSUMED', sourceLabel: 'Actual pending consent' } }, tasks: [] } as never;
    const hook = renderHook(() => useP02ScenarioDraft('PROJ-A', 'P-LOAN', draft, input));
    await waitFor(() => expect(hook.result.current.evaluation.status).toBe('success'));
    expect(hook.result.current.scenarioInput?.policyInput.consent).toBe('GRANTED');
    expect(useP02Drafts.getState().records).toEqual({});
    hook.unmount();
  });
});
