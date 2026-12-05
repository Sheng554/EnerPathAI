import { describe, expect, it } from 'vitest';
import { nearAccessRoad, utilityPlacements, type AccessRoad } from '@/features/gis/industrialDetails';
import { roadLamps, type Placement, type Yard } from '@/features/gis/scenery';
import type { LonLat } from '@/domain/geometry/polygon';

describe('additional industrial scenery', () => {
  const yard: Yard = { rect: [-18, -18, 82, 68], parking: [2, -9.5, 62, -4], gate: [25, -19, 39, -15] };

  it('fits equipment on clear ground and avoids existing vehicles, parking and annexes', () => {
    const [p] = utilityPlacements(64, 50, yard, []);
    expect(p).toMatchObject({ kind: 'utilitySkid', x: 67.8, z: 32.5 });
    const truck: Placement = { kind: 'truck', x: p.x, z: p.z, rot: 0, scale: 1 };
    const [moved] = utilityPlacements(64, 50, yard, [truck]);
    expect(moved.x).toBeLessThan(0);
    expect(utilityPlacements(64, 50, yard, [], [64, 0, 75, 50])[0].x).toBeLessThan(0);
  });

  it('does not force equipment into a tight yard or completely occupied site', () => {
    expect(utilityPlacements(64, 50, { ...yard, rect: [-5, -5, 69, 55] }, [])).toEqual([]);
    expect(utilityPlacements(64, 50, yard, [], [-18, -18, 82, 68])).toEqual([]);
  });

  it('keeps access clear at the sides and endpoints of roads', () => {
    const roads: AccessRoad[] = [{ a: [67.8, 0], b: [67.8, 50], radius: 3 }];
    expect(nearAccessRoad(67.8, 25, roads)).toBe(true);
    expect(nearAccessRoad(71, 25, roads)).toBe(false);
    expect(nearAccessRoad(71, 25, roads, 0.5)).toBe(true);
    expect(nearAccessRoad(67.8, 60, roads)).toBe(false);
    expect(utilityPlacements(64, 50, yard, [], null, roads)[0].x).toBeLessThan(0);
  });

  it('deduplicates roadside fittings, keeps them near the view, and respects avoidance', () => {
    const origin: LonLat = [103.6, 1.6];
    const road = { cls: 'secondary', line: [[103.596, 1.6], [103.604, 1.6]] as LonLat[] };
    const lamps = roadLamps([road], origin, () => false);
    expect(lamps.length).toBeGreaterThan(10);
    expect(roadLamps([road, road], origin, () => false)).toEqual(lamps);
    expect(lamps.every((p) => p.x * p.x + p.z * p.z <= 420 ** 2 && Math.abs(p.z) === 7)).toBe(true);
    expect(roadLamps([road], origin, () => true)).toEqual([]);
    expect(roadLamps([{ ...road, cls: 'service' }], origin, () => false)).toEqual([]);
  });
});
