import { beforeEach, describe, expect, it } from 'vitest';
import { FIXTURE_INPUT_HASH, MockServiceAdapter, maskAccount } from '@/services/mock/MockServiceAdapter';
import { isServiceFailure } from '@/services/errors';

let svc: MockServiceAdapter;
beforeEach(() => {
  svc = new MockServiceAdapter({ latencyMs: 0 });
});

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
    expect(features.find((f) => f.id === 'FEAT-BUILDING-C')!.projectId).toBe('PROJ-C');
    const geomC = await svc.getSiteGeometry('SITE-C');
    expect(geomC.proposedPanelCount).toBe(400);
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
  });

  it('pathways return canonical Top3 IDs only', async () => {
    expect((await svc.getPathways('PROJ-A')).map((p) => p.id)).toEqual(['P-LOAN', 'P-PPA', 'P-GET']);
  });

  it('masks account references', () => {
    expect(maskAccount('DEMO-NOT-A-TNB-ACCOUNT').endsWith('OUNT')).toBe(true);
    expect(maskAccount('DEMO-NOT-A-TNB-ACCOUNT')).not.toContain('DEMO');
  });
});
