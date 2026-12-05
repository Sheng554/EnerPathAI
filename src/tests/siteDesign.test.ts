import { describe, expect, it } from 'vitest';
import { getFixture } from '@/fixtures/loader';
import { toSceneModel } from '@/features/gis/buildingModel';
import { canonicalLayout } from '@/features/studio/layout';
import { MockServiceAdapter } from '@/services/mock/MockServiceAdapter';
import {
  accessColor,
  accessUnder,
  designKpis,
  dimensionLines,
  panelRects,
  rayHitsBox,
  shadeBoxes,
  solarAccessGrid,
  sunDirection,
  sunSamples,
} from '@/features/gis/siteDesign';

const svc = new MockServiceAdapter({ latencyMs: 0 });

describe('site design (3D environment map)', () => {
  it('sun model: noon near the equator is almost overhead; morning sun is in the east', () => {
    const noon = sunDirection(1.6, 80, 12)!;
    expect(noon.w).toBeGreaterThan(0.99);
    const morning = sunDirection(1.6, 80, 8)!;
    expect(morning.dir[0]).toBeGreaterThan(0.5); // east
    const juneNoon = sunDirection(1.6, 172, 12)!;
    expect(juneNoon.dir[2]).toBeLessThan(0); // June sun is to the north (−z) at 1.6°N
    expect(sunDirection(1.6, 80, 3)).toBeNull();
    expect(sunSamples(1.6).length).toBeGreaterThan(200);
  });

  it('ray/box test', () => {
    const box = { x0: 0, z0: 0, x1: 1, z1: 1, y0: 0, y1: 1, kind: 'plant' as const };
    expect(rayHitsBox([-1, 0.5, 0.5], [1, 0, 0], box)).toBe(true);
    expect(rayHitsBox([-1, 0.5, 0.5], [-1, 0, 0], box)).toBe(false);
    expect(rayHitsBox([-1, 2, 0.5], [1, 0, 0], box)).toBe(false);
  });

  it('Factory 01: plant enclosure and parapet shade the roof; open roof is near full sun', async () => {
    const geo = await svc.getSiteGeometry('SITE-A');
    const m = toSceneModel(geo);
    expect(shadeBoxes(m).filter((b) => b.kind === 'plant')).toHaveLength(1);
    const g = solarAccessGrid(m, geo.resource.latitude);
    expect(g.cols).toBe(60);
    expect(g.rows).toBe(30);
    const at = (x: number, z: number) => g.values[Math.floor(z - g.z0) * g.cols + Math.floor(x - g.x0)];
    expect(at(32, 16)).toBeGreaterThan(0.99); // middle of the roof
    // GEOM-A's plant (5..12, 35..42) is outside the usable zone; at 1.6°N it barely shades it.
    expect(at(8, 31.5)).toBeGreaterThan(0.98);
    expect(at(2.5, 16)).toBeLessThan(at(32, 16)); // next to the west parapet
    // A plant inside the zone shades the cell east of it in the afternoon.
    const g2 = solarAccessGrid({ ...m, obstacles: [[20, 10, 27, 17]] }, geo.resource.latitude);
    const at2 = (x: number, z: number) => g2.values[Math.floor(z - g2.z0) * g2.cols + Math.floor(x - g2.x0)];
    expect(at2(23, 13)).toBe(0); // under the plant: not usable
    expect(at2(28, 13)).toBeLessThan(0.97);
    expect(at2(45, 13)).toBeGreaterThan(at2(28, 13));
    expect(g.mean).toBeGreaterThan(0.95);
    expect(g.min).toBeGreaterThan(0);
  });

  it('Factory 02: the proposed neighbour block shades the north edge more than the south', async () => {
    const geo = await svc.getSiteGeometry('SITE-B');
    const m = toSceneModel(geo);
    const g = solarAccessGrid(m, geo.resource.latitude, 2);
    const row = (r: number) => g.values.slice(r * g.cols, (r + 1) * g.cols);
    const avg = (a: number[]) => a.reduce((s, v) => s + v, 0) / a.length;
    expect(avg(row(0))).toBeLessThan(avg(row(g.rows - 1)));
  });

  it('KPIs use the fixture yield and demand: 400 panels → 200 kWp, 270 MWh, 22.5% of demand', async () => {
    const geo = await svc.getSiteGeometry('SITE-A');
    const k = designKpis(400, geo.moduleW, geo.resource);
    expect(k.kwp).toBe(200);
    expect(k.annualKwh).toBe(270000);
    expect(k.offset).toBeCloseTo(0.225, 6);
    expect(k.monthly).toHaveLength(12);
    expect(k.monthly.reduce((a, x) => a + x.usageKwh, 0)).toBeCloseTo(1_200_000, 3);
    expect(geo.resource.label).toMatch(/assumed/i);
  });

  it('panels sit inside the roof zone; dimensions label the building and zone', async () => {
    const m = toSceneModel(await svc.getSiteGeometry('SITE-A'));
    const rects = panelRects(m, canonicalLayout(m));
    expect(rects).toHaveLength(400);
    for (const [x0, , x1, z1] of rects) {
      expect(x0).toBeGreaterThanOrEqual(m.roofRect[0]);
      expect(z1).toBeLessThanOrEqual(m.roofRect[3] + 1e-9);
      expect(x1 - x0).toBeCloseTo(m.panelW, 6);
    }
    const g = solarAccessGrid(m, 1.6);
    expect(accessUnder(g, rects)).toBeGreaterThan(0.95);
    expect(accessUnder(g, [])).toBeNull();
    expect(dimensionLines(m).map((d) => d.label)).toEqual(['64.0 m', '50.0 m', '60.0 m', '30.0 m']);
    expect(accessColor(1)).toBe('#fde68a');
    expect(accessColor(0.5)).toBe('#7c2d12');
    expect(accessColor(0.97)).toBe('#f59e0b');
    expect(getFixture().geometry.id).toBe('GEOM-A');
  });
});
