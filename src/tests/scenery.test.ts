import { describe, expect, it } from 'vitest';
import type { LonLat } from '@/domain/geometry/polygon';
import { hash01, pointInRings, roadVehicles, scatterVegetation, siteDressing, streetTrees, vegetationKind } from '@/features/gis/scenery';

const square = (w: number, s: number, e: number, n: number): LonLat[] => [[w, s], [e, s], [e, n], [w, n], [w, s]];
const WIN = { west: 103.59, south: 1.62, east: 103.62, north: 1.65 };
const ORIGIN: LonLat = [103.6, 1.635];

describe('scenery placement', () => {
  it('hashes deterministically into [0, 1)', () => {
    expect(hash01(3, 4, 5)).toBe(hash01(3, 4, 5));
    expect(hash01(3, 4, 5)).not.toBe(hash01(4, 3, 5));
    for (let i = 0; i < 200; i++) {
      const v = hash01(i, i * 7, 1);
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
  });

  it('tests points against outer rings and holes', () => {
    const outer = square(0, 0, 10, 10);
    const hole = square(4, 4, 6, 6);
    expect(pointInRings([1, 1], [outer])).toBe(true);
    expect(pointInRings([5, 5], [outer, hole])).toBe(false);
    expect(pointInRings([11, 5], [outer])).toBe(false);
  });

  it('maps OSM classes to vegetation kinds', () => {
    expect(vegetationKind('landcover', 'farmland', 'orchard')).toBe('plantation');
    expect(vegetationKind('landcover', 'farmland', 'farmland')).toBeNull();
    expect(vegetationKind('landcover', 'wood', 'forest')).toBe('wood');
    expect(vegetationKind('park', 'park')).toBe('park');
    expect(vegetationKind('landuse', 'industrial')).toBeNull();
  });

  it('plants palms at ~9 m spacing inside a plantation, stable across overlapping tiles', () => {
    // ~200 m square plantation (0.0018° ≈ 200 m).
    const ring = square(103.6, 1.635, 103.6018, 1.6368);
    const one = scatterVegetation([{ kind: 'plantation', rings: [ring] }], WIN, ORIGIN);
    // Same polygon delivered twice (tile edge buffers) → no duplicates.
    const twice = scatterVegetation([{ kind: 'plantation', rings: [ring] }, { kind: 'plantation', rings: [ring] }], WIN, ORIGIN);
    expect(twice.length).toBe(one.length);
    // 200 m × 200 m at 9 m triangular spacing ≈ 40 000 / (9 · 9 · 0.866) ≈ 570, minus edge effects.
    expect(one.length).toBeGreaterThan(400);
    expect(one.length).toBeLessThan(700);
    expect(one.every((p) => p.kind === 'palm')).toBe(true);
    // Positions are local metres east/south of the origin.
    expect(Math.min(...one.map((p) => p.x))).toBeGreaterThanOrEqual(-1);
    expect(Math.max(...one.map((p) => p.z))).toBeLessThanOrEqual(1);
  });

  it('respects the avoid callback and the cap', () => {
    const ring = square(103.6, 1.635, 103.6018, 1.6368);
    expect(scatterVegetation([{ kind: 'plantation', rings: [ring] }], WIN, ORIGIN, { avoid: () => true })).toHaveLength(0);
    expect(scatterVegetation([{ kind: 'plantation', rings: [ring] }], WIN, ORIGIN, { max: 25 })).toHaveLength(25);
  });

  it('lines roads with trees on both sides, offset from the centre line', () => {
    // 360 m east-west road through the origin.
    const road = { cls: 'secondary', line: [ORIGIN, [ORIGIN[0] + 0.00324, ORIGIN[1]] as LonLat] };
    const trees = streetTrees([road, road], WIN, ORIGIN, { spacingM: 18 });
    expect(trees.length).toBeGreaterThan(30);
    expect(trees.length).toBeLessThan(45);
    for (const t of trees) expect(Math.abs(Math.abs(t.z) - 9)).toBeLessThan(0.5);
    // Service roads and paths get none.
    expect(streetTrees([{ cls: 'service', line: road.line }], WIN, ORIGIN)).toHaveLength(0);
  });

  it('dresses a factory yard: planting, parking, trucks, nothing on the building or neighbour', () => {
    const neighbour: [number, number, number, number] = [70, 0, 90, 30];
    const { yard, props } = siteDressing(64, 50, { margin: 30, avoid: [neighbour] });
    expect(yard.rect).toEqual([-30, -30, 94, 80]);
    expect(yard.parking).not.toBeNull();
    const kinds = new Set(props.map((p) => p.kind));
    for (const k of ['rainTree', 'shrub', 'car', 'truck', 'palm'] as const) expect(kinds.has(k)).toBe(true);
    for (const p of props) {
      const onBuilding = p.x > 0 && p.x < 64 && p.z > 0 && p.z < 50;
      const onNeighbour = p.x > neighbour[0] && p.x < neighbour[2] && p.z > neighbour[1] && p.z < neighbour[3];
      expect(onBuilding || onNeighbour).toBe(false);
    }
    // Same input, same dressing.
    expect(siteDressing(64, 50, { margin: 30, avoid: [neighbour] }).props).toEqual(props);
  });

  it('skips parking when the yard is too tight', () => {
    const { yard, props } = siteDressing(40, 30, { margin: 5 });
    expect(yard.parking).toBeNull();
    expect(props.some((p) => p.kind === 'car' || p.kind === 'truck')).toBe(false);
  });

  it('places illustrative vehicles in lanes of main roads, aligned with the road', () => {
    const road = { cls: 'primary', line: [ORIGIN, [ORIGIN[0] + 0.009, ORIGIN[1]] as LonLat] }; // ~1 km east-west
    const v = roadVehicles([road, road], WIN, ORIGIN);
    expect(v.length).toBeGreaterThan(5);
    for (const p of v) {
      expect(Math.abs(Math.abs(p.z) - 3.5)).toBeLessThan(0.3);
      // Length along x for an east-west road: heading ±90°.
      expect(Math.abs(Math.abs(Math.sin(p.rot)) - 1)).toBeLessThan(1e-6);
    }
    expect(roadVehicles([{ cls: 'service', line: road.line }], WIN, ORIGIN)).toHaveLength(0);
  });
});
