import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { FIXTURE_INPUT_HASH, MockServiceAdapter, maskAccount } from '@/services/mock/MockServiceAdapter';
import { isServiceFailure } from '@/services/errors';
import { resetDemo } from '@/stores/reset';

let svc: MockServiceAdapter;
beforeEach(() => {
  svc = new MockServiceAdapter({ latencyMs: 0 });
});
afterEach(() => resetDemo());

describe('MockServiceAdapter', () => {
  it('lists the three canonical projects with preserved IDs', async () => {
    const projects = await svc.listProjects({ role: 'BUSINESS' });
    expect(projects.map((p) => [p.id, p.siteId, p.selectedScenarioId])).toEqual([
      ['PROJ-A', 'SITE-A', 'P-LOAN'],
      ['PROJ-B', 'SITE-B', 'P-FUTURE'],
      ['PROJ-C', 'SITE-C', 'C-ORIGINAL'],
    ]);
    expect(projects.every((p) => p.isDemo)).toBe(true);
  });

  it('regional role cannot list enterprise projects and gets no site features (FR-096)', async () => {
    await expect(svc.listProjects({ role: 'REGIONAL' })).rejects.toMatchObject({ code: 'FORBIDDEN' });
    const features = await svc.getMapFeatures({ role: 'REGIONAL' });
    expect(features.some((f) => f.siteId)).toBe(false);
    expect(features.some((f) => f.layer === 'regional-aggregate')).toBe(true);
  });

  it('all enterprise map polygons are labelled SIMULATED (FR-007)', async () => {
    const features = await svc.getMapFeatures({ role: 'BUSINESS' });
    expect(features.filter((f) => f.siteId).every((f) => f.geometryStatus === 'SIMULATED')).toBe(true);
    expect(features.find((f) => f.id === 'FEAT-BUILDING-A')!.areaM2).toBeCloseTo(3200, -1);
  });

  it('public company reference carries a non-participant disclaimer', async () => {
    const detail = await svc.getSite('SITE-A', { role: 'BUSINESS' });
    const company = detail.publicReferences.find((r) => r.kind === 'company')!;
    expect(company.name).toBe('Beyonics');
    expect(company.disclaimer).toMatch(/not a participant/i);
  });

  it('demo extraction is labelled mock, masks the account and keeps unknowns null (TC-02)', async () => {
    const r = await svc.extractDocument({ demoDocumentId: 'DOC-BILL-A-12' });
    expect(r.adapter).toBe('MOCK');
    expect(r.label).toMatch(/Demo extraction/);
    const byKey = Object.fromEntries(r.fields.map((f) => [f.key, f]));
    expect(byKey.maximumDemandKw.originalValue).toBe(310);
    expect(byKey.importKwh.originalValue).toBe(100000);
    expect(String(byKey.accountNumber.originalValue)).not.toContain('DEMO-NOT-A-TNB');
    expect(byKey.exportKwh.originalValue).toBeNull();
    expect(byKey.exportKwh.status).toBe('UNKNOWN');
  });

  it('never invents fields for arbitrary files', async () => {
    const r = await svc.extractDocument({ fileName: 'my-bill.pdf', mimeType: 'application/pdf', sizeBytes: 1000 });
    expect(r.status).toBe('NO_EXTRACTION');
    expect(r.fields).toHaveLength(0);
  });

  it('rejects invalid file types and oversize files (TC-02)', async () => {
    await expect(svc.extractDocument({ fileName: 'x.exe', mimeType: 'application/x-msdownload', sizeBytes: 10 })).rejects.toMatchObject({ code: 'UNSUPPORTED_TYPE' });
    await expect(svc.extractDocument({ fileName: 'x.pdf', mimeType: 'application/pdf', sizeBytes: 11 * 1024 * 1024 })).rejects.toMatchObject({ code: 'FILE_TOO_LARGE' });
  });

  it('enrichment exposes a failed solar task; retry stays truthful (FR-016)', async () => {
    const tasks = await svc.enrichAssessment('PROJ-A', 'EXISTING');
    expect(tasks.find((t) => t.id === 'TASK-SOLAR')!.status).toBe('FAILED');
    expect(tasks.find((t) => t.id === 'TASK-ZONE')!.quality).toBe('MISSING');
    const retried = await svc.retryAcquisitionTask('PROJ-A', 'TASK-SOLAR');
    expect(retried.status).toBe('NOT_AVAILABLE');
  });

  it('future mode marks bill extraction not applicable', async () => {
    const tasks = await svc.enrichAssessment('PROJ-B', 'FUTURE');
    expect(tasks.find((t) => t.id === 'TASK-BILL')!.detail).toMatch(/no existing TNB account or bill required/);
  });

  it('fault injection returns the common error contract with a request ID (NFR-014, NFR-033)', async () => {
    svc.injectFault('getMapFeatures');
    try {
      await svc.getMapFeatures({ role: 'BUSINESS' });
      throw new Error('expected failure');
    } catch (e) {
      expect(isServiceFailure(e)).toBe(true);
      if (isServiceFailure(e)) {
        expect(e.retryable).toBe(true);
        expect(e.requestId).toMatch(/^ERR-\d+/);
      }
    }
    await expect(svc.getMapFeatures({ role: 'BUSINESS' })).resolves.toBeTruthy();
  });

  it('evaluate echoes revision; fixture result only for unedited inputs (NFR-011)', async () => {
    const r1 = await svc.evaluateScenario({ projectId: 'PROJ-A', scenarioId: 'P-LOAN', revision: 4, inputHash: FIXTURE_INPUT_HASH });
    const r2 = await svc.evaluateScenario({ projectId: 'PROJ-A', scenarioId: 'P-LOAN', revision: 4, inputHash: FIXTURE_INPUT_HASH });
    expect(r1.revision).toBe(4);
    expect(r1.result?.selfUseKwh.value).toBe(229500);
    expect(r1.result?.gridImportKwh.value).toBe(970500);
    expect(r1).toEqual(r2);
    const edited = await svc.evaluateScenario({ projectId: 'PROJ-A', scenarioId: 'P-LOAN', revision: 5, inputHash: 'edited' });
    expect(edited.source).toBe('UNSUPPORTED');
    expect(edited.result).toBeNull();
  });

  it('installed project resolves C-ORIGINAL through its snapshot', async () => {
    const r = await svc.evaluateScenario({ projectId: 'PROJ-C', scenarioId: 'C-ORIGINAL', revision: 1, inputHash: FIXTURE_INPUT_HASH });
    expect(r.source).toBe('FIXTURE');
    expect(r.result?.scenarioId).toBe('C-ORIGINAL');
    expect((await svc.getScenarioDraft('PROJ-C', 'C-ORIGINAL'))?.financeInput.energy.generation.capacityKwp).toBe(200);
    expect(r.evaluation?.historicalSnapshot).toMatchObject({ snapshotId: 'SNAP-C-001', status: 'APPROVED', simulated: true, installedAssetCount: 1 });
  });

  it('returns one detailed computed P02 bundle for edited inputs without fixture fallback', async () => {
    const draft = await svc.getScenarioDraft('PROJ-A', 'P-LOAN');
    expect(draft).not.toBeNull();
    const edited = structuredClone(draft!);
    edited.financeInput.energy.generation.capacityKwp = 150;
    edited.financeInput.energy.inverterCapacityKwac = 135;
    edited.financeInput.systemCapexRm = undefined;
    edited.policyInput.acCapacityKw = 135;

    const response = await svc.evaluateScenario({ projectId: 'PROJ-A', scenarioId: 'P-LOAN', revision: 2, inputHash: 'revision-2', scenarioInput: edited });
    expect(response.source).toBe('COMPUTED');
    expect(response.evaluation?.result.capacityKwp.value).toBe(150);
    expect(response.evaluation?.energy.annualPotentialGenerationKwh).toBeCloseTo(202_500, 6);
    expect(response.evaluation?.finance.systemCapexRm).toBe(450_000);
    expect(response.evaluation?.result.revision).toBe(2);
    expect(response.result?.capacityKwp.value).toBe(150);
  });

  it('P02 bundle recomputes canonical Project A values and diverse recommendations', async () => {
    const response = await svc.evaluateScenario({ projectId: 'PROJ-A', scenarioId: 'P-LOAN', revision: 1, inputHash: FIXTURE_INPUT_HASH });
    expect(response.evaluation?.energy.annualPotentialGenerationKwh).toBeCloseTo(270_000, 6);
    expect(response.evaluation?.energy.annualSelfUseKwh).toBeCloseTo(229_500, 6);
    expect(response.evaluation?.energy.annualGridImportKwh).toBeCloseTo(970_500, 6);
    expect(response.evaluation?.finance.monthlyDebtRm).toBeCloseTo(5_091.14473148, 6);
    expect(response.evaluation?.finance.npvRm).toBeCloseTo(611_626.0046599, 2);

    const ranked = await svc.enumeratePathways('PROJ-A');
    expect(ranked.recommendations.map((item) => item.scenarioId)).toEqual(['P-LOAN', 'P-PPA', 'P-GET']);
    expect(ranked.otherOptions.some((item) => item.scenarioId === 'P-LOAN-WORST' && item.status === 'BLOCKED')).toBe(true);
    expect(ranked.otherOptions.find((item) => item.scenarioId === 'PROJ-A-ALT-WIND')?.explanation).toMatch(/wind resource/i);
    expect(ranked.recommendations.every((item) => item.kind !== 'UNSUPPORTED')).toBe(true);
  });

  it('gates policy administration and keeps demo publication behind tests and independent review', async () => {
    await expect(svc.listPolicyAdminDrafts({ role: 'BUSINESS' })).rejects.toMatchObject({ code: 'FORBIDDEN' });
    const scope = { role: 'POLICY_ADMIN' as const };
    const draft = await svc.createPolicyAdminDraft({ baseVersionId: 'ATAP-2026', versionId: 'ATAP-TEST-2027', authorId: 'author-1', ruleSummaries: ['Changed source summary; review required'] }, scope);
    const outcomes = await svc.runPolicyAdminTests(draft.draftId, 'tester-1', scope);
    expect(outcomes).toHaveLength(3);
    expect(outcomes.every((outcome) => outcome.passed)).toBe(true);
    await svc.submitPolicyAdminDraft(draft.draftId, 'author-1', scope);
    await expect(svc.reviewPolicyAdminDraft(draft.draftId, 'ACCEPT', 'author-1', 'Same person', scope)).rejects.toThrow(/different user/);
    await svc.reviewPolicyAdminDraft(draft.draftId, 'ACCEPT', 'reviewer-2', 'Reviewed as a demo only.', scope);
    const published = await svc.publishPolicyAdminDraft(draft.draftId, 'publisher-3', scope);
    expect(published.status).toBe('PUBLISHED_DEMO');
    expect((await svc.listPolicyVersions()).find((version) => version.id === 'ATAP-TEST-2027')?.verificationState).toBe('DEMO_HYPOTHETICAL');
    const scenario = await svc.getScenarioDraft('PROJ-A', 'P-LOAN');
    scenario!.policyVersionIds = ['ATAP-TEST-2027'];
    const evaluated = await svc.evaluateScenario({ projectId: 'PROJ-A', scenarioId: 'P-LOAN', revision: 2, inputHash: 'new-policy', scenarioInput: scenario! });
    expect(evaluated.evaluation?.policy.officialApproval).toBe('NOT_ASSERTED');
    expect(evaluated.evaluation?.policy.policyId).toBe('ATAP-TEST-2027');
  });

  it('evaluates the canonical future base case and exposes low/base/high demand cases', async () => {
    const cases = await svc.getFutureDemandCases('PROJ-B');
    expect(cases.map((item) => item.demandKwh)).toEqual([1_200_000, 1_800_000, 2_400_000]);
    const draft = await svc.getScenarioDraft('PROJ-B', 'P-FUTURE');
    expect(draft?.financeInput.energy.annualDemandKwh).toBe(1_800_000);
    const response = await svc.evaluateScenario({ projectId: 'PROJ-B', scenarioId: 'P-FUTURE', revision: 1, inputHash: FIXTURE_INPUT_HASH });
    expect(response.evaluation?.energy.annualPotentialGenerationKwh).toBeCloseTo(405_000, 6);
    expect(response.evaluation?.energy.annualSelfUseKwh).toBeCloseTo(344_250, 6);
  });

  it('pathways return canonical Top3 IDs only', async () => {
    expect((await svc.getPathways('PROJ-A')).map((p) => p.id)).toEqual(['P-LOAN', 'P-PPA', 'P-GET']);
  });

  it('masks account references', () => {
    expect(maskAccount('DEMO-NOT-A-TNB-ACCOUNT').endsWith('OUNT')).toBe(true);
    expect(maskAccount('DEMO-NOT-A-TNB-ACCOUNT')).not.toContain('DEMO');
  });
});


it('explains concrete edited inputs and dependent metric changes', async () => {
  const adapter = new MockServiceAdapter({ latencyMs: 0 });
  const input = (await adapter.getScenarioDraft('PROJ-A', 'P-LOAN'))!;
  input.financeInput.energy.generation.capacityKwp = 150;
  input.financeInput.systemCapexRm = undefined;
  const edited = await adapter.evaluateScenario({ projectId: 'PROJ-A', scenarioId: 'P-LOAN', revision: 3, inputHash: 'capacity-150', scenarioInput: input });
  expect(edited.result?.changeExplanation.join(' ')).toMatch(/capacityKwp.*200.*150/);
  expect(edited.result?.changeExplanation.join(' ')).toMatch(/NPV/);
});
