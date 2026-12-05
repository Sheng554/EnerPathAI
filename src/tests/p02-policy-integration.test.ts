import { afterEach, describe, expect, it } from 'vitest';
import { MockServiceAdapter } from '@/services/mock/MockServiceAdapter';
import { evaluateSharedScenario, useP02Evaluation } from '@/stores/p02Evaluation';
import { resetDemo } from '@/stores/reset';
import { evaluatePolicy, evaluateProgrammeCompatibility } from '@/domain/policy/evaluation';
const scope = { role: 'POLICY_ADMIN' } as const;
afterEach(() => resetDemo());
describe('integrated policy publication', () => {
  it('retains programme rules and conflicts for reviewed successors, and marks prior results stale', async () => {
    const adapter = new MockServiceAdapter({ latencyMs: 0 });
    await evaluateSharedScenario({ projectId: 'PROJ-A', scenarioId: 'P-LOAN', revision: 1, inputHash: 'FIXTURE' });
    const before = JSON.stringify((await adapter.evaluateScenario({ projectId: 'PROJ-C', scenarioId: 'C-ORIGINAL', revision: 1, inputHash: 'FIXTURE' })).result);
    const affected = await adapter.getPolicyImpact('ATAP-2026', scope);
    expect(affected.some(item => item.projectId === 'PROJ-C' && item.scenarioId === 'C-ORIGINAL')).toBe(true);
    expect(affected.every(item => Object.keys(item).sort().join(',') === 'projectId,revision,scenarioId,snapshotId')).toBe(true);
    const draft = await adapter.createPolicyAdminDraft({ baseVersionId: 'ATAP-2026', versionId: 'ATAP-DEMO-NEXT', authorId: 'author' }, scope);
    await adapter.runPolicyAdminTests(draft.draftId, 'tester', scope);
    await adapter.submitPolicyAdminDraft(draft.draftId, 'author', scope);
    await adapter.reviewPolicyAdminDraft(draft.draftId, 'ACCEPT', 'reviewer', 'Reviewed prototype scope', scope);
    const published = await adapter.publishPolicyAdminDraft(draft.draftId, 'reviewer', scope);
    const input = (await adapter.getScenarioDraft('PROJ-A', 'P-LOAN'))!;
    input.policyInput.acCapacityKw = 5000;
    const policy = evaluatePolicy(input.policyInput, published.version);
    expect(policy.ruleTrace.some(rule => rule.ruleId === 'ATAP-AC' && rule.status === 'FAIL')).toBe(true);
    input.policyVersionIds = [published.version.id];
    const comparison = await adapter.enumeratePathways('PROJ-A', 'LIFECYCLE_VALUE', { scenarioId: 'P-LOAN', input });
    expect(comparison.evaluations.find(item => item.scenarioId === 'P-LOAN')?.policy.ruleTrace.some(rule => rule.ruleId === 'ATAP-AC' && rule.status === 'FAIL')).toBe(true);
    expect(evaluateProgrammeCompatibility([published.version.id, 'SELCO-2026'], await adapter.listPolicyVersions()).status).toBe('INELIGIBLE');
    expect(Object.values(useP02Evaluation.getState().records).some(record => record.stale)).toBe(true);
    expect(JSON.stringify((await adapter.evaluateScenario({ projectId: 'PROJ-C', scenarioId: 'C-ORIGINAL', revision: 1, inputHash: 'FIXTURE' })).result)).toBe(before);
  });
  it('rejects successor IDs that already belong to canonical policies', async () => {
    const adapter = new MockServiceAdapter({ latencyMs: 0 });
    await expect(adapter.createPolicyAdminDraft({ baseVersionId: 'ATAP-2026', versionId: 'SELCO-2026', authorId: 'author' }, scope)).rejects.toThrow(/already exists/);
    await expect(adapter.rollbackPolicyAdminVersion('ATAP-2026', 'ATAP-2026', 'GET-2025', 'author', scope)).rejects.toThrow(/already exists/);
  });
});
