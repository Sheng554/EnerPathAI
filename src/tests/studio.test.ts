import { waitFor } from '@testing-library/react';
import { resetDemo } from '@/stores/reset';
import { readScenarioDraft } from '@/stores/p02Drafts';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { getFixture } from '@/fixtures/loader';
import { panelCentres, toSceneModel, type SceneModel } from '@/features/gis/buildingModel';
import { canonicalLayout, capacityKwp, checkLayout, dragTo, maxPanelsFromOrigin, moved, panelCentre, panelsForCapacity } from '@/features/studio/layout';
import { isGoldenDraft, useStudio, type StudioPathway } from '@/features/studio/studioStore';
import { services } from '@/services';
import manifest from '@/assets/models/manifest.json';
import { FACTORY_A_ENTRY } from '@/features/studio/shell';

const fx = getFixture() as unknown as { geometry: { testDrag: { validCenter: number[]; invalidCenter: number[] } } & Record<string, unknown> };

function modelA(panels = 400): SceneModel {
  return toSceneModel({ siteId: 'SITE-A', kind: 'EXISTING', anchor: [0, 0], geometry: getFixture().geometry, proposedPanelCount: panels, moduleW: 500, obstacleLabel: 'x' } as never);
}

const LOAN: StudioPathway = { id: 'P-LOAN', kind: 'ROOFTOP_OWNED', label: 'loan', canonicalPanels: 400 };

describe('P03 layout model (GEOM-A)', () => {
  const m = modelA();

  it('canonical layout reproduces P01 panelCentres and is valid', () => {
    const l = canonicalLayout(m);
    const p01 = panelCentres(m);
    for (let i = 0; i < l.panelCount; i++) panelCentre(m, l, i).forEach((v, k) => expect(v).toBeCloseTo(p01[i][k], 9));
    expect(checkLayout(m, l).valid).toBe(true);
    expect(capacityKwp(l.panelCount, 500)).toBe(200);
  });

  it('uses the fixture testDrag points: valid centre accepted, invalid centre rejected', () => {
    const one = { ...canonicalLayout(m), panelCount: 1 };
    const [vx, , vz] = fx.geometry.testDrag.validCenter;
    const [ix, , iz] = fx.geometry.testDrag.invalidCenter;
    const at = (cx: number, cz: number) => ({ ...one, originX: cx - m.pitchX / 2, originZ: cz - m.pitchZ / 2 });
    expect(checkLayout(m, at(vx, vz)).valid).toBe(true);
    expect(checkLayout(m, at(ix, iz)).valid).toBe(false);
  });

  it('rejects arrays that leave the usable roof or overlap the obstacle', () => {
    expect(checkLayout(m, moved(canonicalLayout(m), 1, 0)).valid).toBe(false); // 50 cols already fill 60 m
    const small = { ...canonicalLayout(m), columns: 5, panelCount: 10 };
    expect(checkLayout(m, { ...small, originX: 4, originZ: 33 }).valid).toBe(false); // obstacle [5,35,12,42], also outside usable z<=32
    expect(checkLayout(m, { ...small, originX: 30, originZ: 10 }).valid).toBe(true);
  });

  it('drag slides along a valid axis when the diagonal move is blocked, and stays invalid otherwise', () => {
    const l = { ...canonicalLayout(m), originZ: 4, panelCount: 300 };
    const slid = dragTo(m, l, 0.8, -2.1); // east is blocked (full-width array), north is fine
    expect(slid).toMatchObject({ originX: 2, originZ: 2 });
    expect(checkLayout(m, slid).valid).toBe(true);
    expect(checkLayout(m, dragTo(m, l, 0, 25)).valid).toBe(false); // far south: no valid axis
  });

  it('capacity editing resolves to whole panels and reports achievable capacity', () => {
    expect(panelsForCapacity(200, 500, 600)).toMatchObject({ panels: 400, achievableKwp: 200, exact: true });
    expect(panelsForCapacity(150.3, 500, 600)).toMatchObject({ panels: 300, achievableKwp: 150, exact: false });
    expect(panelsForCapacity(400, 500, 600)).toMatchObject({ panels: 600, achievableKwp: 300, clamped: true });
    expect(maxPanelsFromOrigin(m, canonicalLayout(m))).toBe(600);
  });
});

describe('P03 studio store', () => {
  beforeEach(() => resetDemo());

  it('starts at the original factory with no proposed panels, then adds them on pathway selection', async () => {
    useStudio.getState().init('PROJ-A', modelA(), 500);
    expect(useStudio.getState().layout).toBeNull();
    useStudio.getState().selectPathway(LOAN);
    expect(useStudio.getState().layout?.panelCount).toBe(400);
    expect(isGoldenDraft(useStudio.getState())).toBe(true);
  });

  it('keeps the last valid layout when an invalid drag is committed', () => {
    useStudio.getState().init('PROJ-A', modelA(), 500);
    useStudio.getState().selectPathway(LOAN);
    const before = useStudio.getState().layout!;
    const rev = useStudio.getState().revision;
    expect(useStudio.getState().commitLayout(moved(before, 5, 0))).toBe(false);
    expect(useStudio.getState().layout).toEqual(before);
    expect(useStudio.getState().revision).toBe(rev);
    expect(useStudio.getState().rejection).toMatch(/rejected/);
  });

  it('computes supported edited panels with matching finance and shared typed input', async () => {
    useStudio.getState().init('PROJ-A', modelA(), 500);
    useStudio.getState().selectPathway(LOAN);
    await useStudio.getState().evaluate();
    expect(useStudio.getState().evaluation.status).toBe('fixture');
    const l = useStudio.getState().layout!;
    expect(useStudio.getState().commitLayout({ ...l, panelCount: 300 })).toBe(true);
    const committedRevision = useStudio.getState().revision;
    await useStudio.getState().evaluate();
    expect(useStudio.getState().revision).toBeGreaterThanOrEqual(committedRevision);
    const ev = useStudio.getState().evaluation;
    expect(ev.status).toBe('computed');
    expect(ev.result?.capacityKwp.value).toBe(150);
    expect(ev.result?.potentialGenerationKwh?.value).toBeCloseTo(202500);
    expect(ev.result?.upfrontRm.value).toBeCloseTo(90000);
    const draft = readScenarioDraft('PROJ-A', 'P-LOAN');
    expect(draft?.input.layoutDraft?.panels).toHaveLength(300);
    expect(draft?.input.financeInput.energy.generation.capacityKwp).toBe(150);
  });

  it('separates contractual GET claims from physical renewable output', async () => {
    useStudio.getState().init('PROJ-A', modelA(), 500);
    useStudio.getState().selectPathway({ id: 'P-GET', kind: 'PROCUREMENT', label: 'GET', canonicalPanels: 0 });
    await useStudio.getState().evaluate();
    const result = useStudio.getState().evaluation.result!;
    expect(result.renewableSharePct.value).toBe(0);
    expect(result.gridImportKwh.value).toBe(1200000);
    expect(result.contractualClaimPct?.value).toBe(40);
    expect(result.revision).toBe(useStudio.getState().revision);
  });

  it('does not accept old responses after reset reuses the same project and revision', async () => {
    useStudio.getState().init('PROJ-A', modelA(), 500);
    useStudio.getState().selectPathway(LOAN);
    let release!: () => void;
    const spy = vi.spyOn(services, 'evaluateScenario').mockImplementationOnce(async req => {
      await new Promise<void>(resolve => { release = resolve; });
      return { ...req, source: 'FIXTURE', result: { scenarioId: 'OLD' } as never, note: 'Old generation' };
    });
    const slow = useStudio.getState().evaluate();
    await waitFor(() => expect(release).toBeTypeOf('function'));
    resetDemo();
    spy.mockRestore();
    useStudio.getState().init('PROJ-A', modelA(), 500);
    useStudio.getState().selectPathway(LOAN);
    release();
    await slow;
    expect(useStudio.getState().evaluation.result?.scenarioId).not.toBe('OLD');
  });

  it('ignores a stale evaluation response for an older revision', async () => {
    useStudio.getState().init('PROJ-A', modelA(), 500);
    useStudio.getState().selectPathway(LOAN);
    let release!: () => void;
    const spy = vi.spyOn(services, 'evaluateScenario').mockImplementationOnce(async (req) => {
      await new Promise<void>((r) => (release = r));
      return { projectId: req.projectId, scenarioId: req.scenarioId, revision: req.revision, inputHash: req.inputHash, source: 'FIXTURE', result: { scenarioId: 'OLD' } as never, note: 'old' };
    });
    const slow = useStudio.getState().evaluate();
    await waitFor(() => expect(release).toBeTypeOf('function'));
    const l = useStudio.getState().layout!;
    spy.mockRestore();
    useStudio.getState().commitLayout({ ...l, panelCount: 200 }); // newer revision
    release();
    await slow;
    await useStudio.getState().evaluate();
    expect(useStudio.getState().evaluation.result?.scenarioId).not.toBe('OLD');
  });
});

describe('factory-a-v2 manifest', () => {
  it('records provenance and calibration to the canonical 64 × 50 × 10 m body', () => {
    const e = FACTORY_A_ENTRY;
    expect(e).toBe(manifest.models.find((x) => x.id === 'factory-a-v2'));
    expect(e.provenance.modelTask).toBe('6651d2626b2e49cd92a1363b1f661631');
    const c = e.calibration;
    expect((c.hallBodyRaw.x[1] - c.hallBodyRaw.x[0]) * c.scale.x).toBeCloseTo(64, 3);
    expect((c.hallBodyRaw.z[1] - c.hallBodyRaw.z[0]) * c.scale.z).toBeCloseTo(50, 3);
    expect((c.hallBodyRaw.roofDeckY - c.hallBodyRaw.groundY) * c.scale.y).toBeCloseTo(10, 3);
  });
});
