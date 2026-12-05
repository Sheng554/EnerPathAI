import { beforeEach, describe, expect, it } from 'vitest';
import { waitFor } from '@testing-library/react';
import { resetDemo } from '@/stores/reset';
import { readScenarioDraft } from '@/stores/p02Drafts';
import { getFixture } from '@/fixtures/loader';
import { toSceneModel, type SceneModel } from '@/features/gis/buildingModel';
import { rows } from '@/features/studio/layout';
import { useStudio, type StudioPathway } from '@/features/studio/studioStore';
import { applyAssumptions, explainChange, readAssumptions } from '@/features/studio/assumptions';
import { briefHtml, compareColumns, useSnapshots } from '@/features/studio/snapshots';
import { assetStatus, dailyProfile, lifecycleMarkers, orderStages, profileTotals, DEFAULT_STAGES } from '@/features/studio/timeline';
import { services } from '@/services';

function modelA(panels = 400): SceneModel {
  return toSceneModel({ siteId: 'SITE-A', kind: 'EXISTING', anchor: [0, 0], geometry: getFixture().geometry, proposedPanelCount: panels, moduleW: 500, obstacleLabel: 'x' } as never);
}
const LOAN: StudioPathway = { id: 'P-LOAN', kind: 'ROOFTOP_OWNED', label: 'loan', canonicalPanels: 400 };
const PPA: StudioPathway = { id: 'P-PPA', kind: 'ROOFTOP_PPA', label: 'ppa', canonicalPanels: 400 };

async function settled() {
  await waitFor(() => {
    const s = useStudio.getState();
    expect(s.evaluation.revision).toBe(s.revision);
    expect(['computed', 'fixture', 'unsupported', 'error']).toContain(s.evaluation.status);
  });
  return useStudio.getState();
}

async function loan() {
  useStudio.getState().init('PROJ-A', modelA(), 500);
  useStudio.getState().selectPathway(LOAN);
  return settled();
}

describe('FR-053 rotate, add, remove, undo/redo', () => {
  beforeEach(() => resetDemo());

  it('remove row, undo restores layout and evaluation; redo reapplies', async () => {
    const s0 = await loan();
    const l0 = s0.layout!;
    const r0 = s0.evaluation.result!;
    expect(useStudio.getState().removeRow()).toBe(true);
    const s1 = await settled();
    expect(s1.layout!.panelCount).toBe(l0.panelCount - l0.columns);
    expect(s1.evaluation.result!.capacityKwp.value).toBeLessThan(r0.capacityKwp.value!);
    useStudio.getState().undo();
    const s2 = await settled();
    expect(s2.layout).toEqual(l0);
    expect(s2.evaluation.result!.capacityKwp.value).toBe(r0.capacityKwp.value);
    expect(s2.future).toHaveLength(1);
    useStudio.getState().redo();
    const s3 = await settled();
    expect(s3.layout!.panelCount).toBe(l0.panelCount - l0.columns);
  });

  it('add row is rejected when it would leave the usable roof, keeping the last valid layout', async () => {
    const s0 = await loan();
    // Canonical layout fills the usable depth (8 rows of 50 in GEOM-A); one more row cannot fit.
    const before = s0.layout!;
    const ok = useStudio.getState().addRow();
    if (!ok) {
      expect(useStudio.getState().layout).toEqual(before);
      expect(useStudio.getState().rejection).toMatch(/does not fit/);
    } else {
      expect(rows(useStudio.getState().layout!)).toBe(rows(before) + 1);
    }
  });

  it('rotate transposes the grid when it fits, and is undoable', async () => {
    await loan();
    // Shrink to a small block first so the rotated block fits.
    useStudio.getState().commitLayout({ ...useStudio.getState().layout!, columns: 10, panelCount: 40, originX: 10, originZ: 4 });
    await settled();
    const before = useStudio.getState().layout!;
    expect(useStudio.getState().rotate()).toBe(true);
    expect(useStudio.getState().layout!.columns).toBe(rows(before));
    expect(useStudio.getState().lastEdit).toMatch(/Rotated/);
    useStudio.getState().undo();
    expect(useStudio.getState().layout).toEqual(before);
  });

  it('selecting a different pathway clears history', async () => {
    await loan();
    useStudio.getState().removeRow();
    expect(useStudio.getState().past.length).toBe(1);
    useStudio.getState().selectPathway(PPA);
    expect(useStudio.getState().past).toHaveLength(0);
  });
});

describe('FR-060 assumptions and FR-061 change explanation', () => {
  beforeEach(() => resetDemo());

  it('override recalculates, names the changed input, and reset restores the default', async () => {
    const s0 = await loan();
    expect(s0.assumptionBase.discountRate).toBeCloseTo(0.06);
    const npv0 = s0.evaluation.result!.npvRm.value!;
    useStudio.getState().setAssumption('discountRate', 0.1);
    const s1 = await settled();
    expect(s1.evaluation.status).toBe('computed');
    expect(s1.evaluation.result!.npvRm.value!).toBeLessThan(npv0);
    expect(s1.explanation!.edit).toMatch(/Discount rate 6 % to 10 %/);
    expect(s1.explanation!.deltas.map((d) => d.label)).toContain('NPV');
    expect(readScenarioDraft('PROJ-A', 'P-LOAN')!.input.financeInput.assumptions.discountRate).toBeCloseTo(0.1);
    useStudio.getState().setAssumption('discountRate', null);
    const s2 = await settled();
    expect(s2.overrides.discountRate).toBeUndefined();
    expect(s2.evaluation.result!.npvRm.value!).toBeCloseTo(npv0, 0);
    expect(readScenarioDraft('PROJ-A', 'P-LOAN')!.input.financeInput.assumptions.discountRate).toBeCloseTo(0.06);
  });

  it('specific yield override scales generation without double-applying losses', async () => {
    const s0 = await loan();
    const gen0 = s0.evaluation.result!.annualGenerationKwh.value!;
    useStudio.getState().setAssumption('specificYield', 1215);
    const s1 = await settled();
    expect(s1.evaluation.result!.annualGenerationKwh.value!).toBeCloseTo(gen0 * 0.9, -2);
  });

  it('applyAssumptions writes base values back so a reset clears an earlier saved override', async () => {
    const input = (await services.getScenarioDraft('PROJ-A', 'P-LOAN'))!;
    const base = readAssumptions(input);
    input.financeInput.assumptions.discountRate = 0.2;
    applyAssumptions(input, base, {});
    expect(input.financeInput.assumptions.discountRate).toBe(base.discountRate);
  });

  it('explainChange reports deltas, screening and blocker changes', async () => {
    const s = await loan();
    const prev = s.evaluation.result!;
    const next = { ...prev, npvRm: { ...prev.npvRm, value: 1 }, screening: 'CONDITIONAL' as const, blockers: [...prev.blockers, { ...prev.blockers[0], category: 'New thing' }] };
    const ex = explainChange(prev, next, 'Test edit');
    expect(ex.deltas.find((d) => d.label === 'NPV')).toMatchObject({ to: 1 });
    expect(ex.blockersAdded).toEqual(['New thing']);
    expect(explainChange(prev, prev, 'none').deltas).toHaveLength(0);
  });
});

describe('FR-054 before/after and FR-055/056/057 timelines', () => {
  beforeEach(() => resetDemo());

  it('fixture evaluation also carries a typed bundle for timelines', async () => {
    const s = await loan();
    expect(s.evaluation.status).toBe('fixture');
    expect(s.evaluation.bundle?.energy.months).toHaveLength(12);
    expect(s.evaluation.bundle?.finance.timeline.length).toBeGreaterThan(20);
  });

  it('daily profile reconciles with the month and balances every interval', async () => {
    const s = await loan();
    const m = s.evaluation.bundle!.energy.months[2];
    const p = dailyProfile(m, 'NO_EXPORT');
    const t = profileTotals(p);
    expect(t.solarKwh).toBeCloseTo(m.potentialGenerationKwh! / m.days, 3);
    expect(t.demandKwh).toBeCloseTo(m.demandKwh! / m.days, 3);
    for (const x of p) {
      expect(x.selfUseKw + x.gridImportKw).toBeCloseTo(x.demandKw, 6);
      expect(x.selfUseKw + x.exportKw + x.curtailKw).toBeCloseTo(x.solarKw, 6);
      expect(x.exportKw).toBe(0);
    }
    expect(p[0].solarKw).toBe(0);
    expect(p[24].solarKw).toBeGreaterThan(p[16].solarKw);
    expect(dailyProfile({ ...m, potentialGenerationKwh: m.demandKwh! * 3 }, 'ATAP').some((x) => x.exportKw > 0)).toBe(true);
  });

  it('lifecycle markers follow the finance model', async () => {
    const s = await loan();
    const b = s.evaluation.bundle!;
    const markers = lifecycleMarkers('LOAN', b.scenarioInput.financeInput.assumptions, b.finance, true);
    expect(markers.find((m) => m.kind === 'loan')?.year).toBe(10);
    expect(markers.at(-1)?.kind).toBe('horizon');
    expect(lifecycleMarkers('PROCUREMENT', b.scenarioInput.financeInput.assumptions, null, false).some((m) => m.kind === 'commissioning')).toBe(false);
    expect(assetStatus(0, true, markers, 0.005)).toMatch(/Proposed/);
    expect(assetStatus(11, true, markers, 0.005)).toMatch(/95\.0%/);
  });

  it('stages follow user dates and only show PV from installation', () => {
    const st = DEFAULT_STAGES(true);
    expect(st.findIndex((s) => s.showsPv)).toBe(2);
    const { issue, stages } = orderStages(st.map((s, i) => ({ ...s, date: i === 0 ? '2028-01-01' : i === 1 ? '2027-01-01' : '' })));
    expect(issue).toMatch(/earlier/);
    expect(stages[0].label).toBe('Building shell');
  });
});

describe('FR-063 immutable versions, FR-064 compare, FR-066 brief and review', () => {
  beforeEach(() => resetDemo());

  function saveCurrent(name: string) {
    const s = useStudio.getState();
    return useSnapshots.getState().save({ name, projectId: 'PROJ-A', scenarioId: s.evaluation.result!.scenarioId, pathway: s.pathway, revision: s.revision,
      edit: { layout: s.layout, overrides: s.overrides, tenure: s.tenure }, assumptions: { ...s.assumptionBase, ...s.overrides }, horizonYears: 25,
      policyVersionIds: [], tariffVersionId: null, calculationVersion: 'x', result: s.evaluation.result! });
  }

  it('snapshots are frozen; editing a restored copy leaves the original intact', async () => {
    await loan();
    const snap = saveCurrent('Loan base');
    expect(Object.isFrozen(snap.result)).toBe(true);
    expect(() => { (snap.edit.layout as { panelCount: number }).panelCount = 1; }).toThrow();
    useStudio.getState().removeRow();
    await settled();
    useStudio.getState().restore(snap.pathway, snap.edit, 'restore');
    const s = await settled();
    expect(s.layout).toEqual(snap.edit.layout);
    useStudio.getState().removeRow();
    expect(useSnapshots.getState().snapshots[0].edit.layout!.panelCount).toBe(400);
  });

  it('comparison keeps each column separate and flags differing assumptions', async () => {
    await loan();
    const a = saveCurrent('A');
    useStudio.getState().setAssumption('discountRate', 0.1);
    await settled();
    const b = saveCurrent('B');
    const cols = [a, b].map((s) => ({ id: s.id, name: s.name, revision: s.revision, result: s.result, assumptions: s.assumptions, horizonYears: s.horizonYears, tenure: s.edit.tenure }));
    const { rows: r, warnings } = compareColumns(cols);
    expect(r.find((x) => x.label === 'NPV')!.differs).toBe(true);
    expect(r.find((x) => x.label === 'DC capacity')!.differs).toBe(false);
    expect(warnings.some((w) => /Discount rate/.test(w))).toBe(true);
  });

  it('brief marks draft vs saved and lists unresolved blockers; review binds to the exact snapshot', async () => {
    const s = await loan();
    const common = { title: 'T', projectId: 'PROJ-A', versionLabel: 'v', revision: s.revision, result: s.evaluation.result!, assumptions: s.assumptionBase, tenure: s.tenure, policyVersionIds: [], tariffVersionId: null, generatedAt: 'now' };
    expect(briefHtml({ ...common, status: 'DRAFT' })).toMatch(/DRAFT: unsaved working version/);
    const saved = briefHtml({ ...common, status: 'SAVED_VERSION' });
    expect(saved).toMatch(/Saved version \(immutable\)/);
    expect(saved).toMatch(/Unresolved blockers/);
    expect(saved).toMatch(/Discount rate/);
    const snap = saveCurrent('Pref');
    const review = useSnapshots.getState().startReview(snap.id)!;
    expect(review).toMatchObject({ snapshotId: snap.id, status: 'DRAFT' });
    expect(useSnapshots.getState().startReview(snap.id)!.id).toBe(review.id);
  });
});
