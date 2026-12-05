import { describe, expect, it } from 'vitest';
import { buildingIndex, buildingPlacements, decodeBuildings, inCoverage, insideBuilding, TYPICAL_HEIGHT_M, type BuildingData } from '@/features/gis/buildings';

const DATA: BuildingData = {
  source: 'test',
  licence: 'test',
  coverage: [[103.5, 1.5, 103.7, 1.7]],
  b: [
    // 40 m × 10 m, long axis east-west, 12 m measured height, warehouse
    [103600000, 1600000, 400, 100, 0, 120, 0],
    // 20 m × 8 m, long axis north-south, unknown height, house
    [103601000, 1600000, 200, 80, 90, 0, 3],
    // ~2.2 km away
    [103620000, 1600000, 100, 100, 0, 0, 1],
  ],
};

describe('real building footprints', () => {
  const list = decodeBuildings(DATA);

  it('decodes sizes, angles and heights (typical when unknown)', () => {
    expect(list[0]).toMatchObject({ length: 40, width: 10, height: 12, measuredHeight: true, type: 0 });
    expect(list[1].measuredHeight).toBe(false);
    expect(list[1].height).toBeGreaterThanOrEqual(TYPICAL_HEIGHT_M[3] * 0.9);
    expect(list[1].height).toBeLessThanOrEqual(TYPICAL_HEIGHT_M[3] * 1.1);
    expect(list[1].angle).toBeCloseTo(Math.PI / 2);
  });

  it('checks coverage', () => {
    expect(inCoverage(DATA, [103.6, 1.6])).toBe(true);
    expect(inCoverage(DATA, [103.8, 1.6])).toBe(false);
  });

  it('tests points against the oriented box', () => {
    const dLon = 1 / 111_290; // ~1 m
    expect(insideBuilding(list[0], [103.6 + 15 * dLon, 1.6])).toBe(true);
    expect(insideBuilding(list[0], [103.6 + 25 * dLon, 1.6])).toBe(false);
    // Rotated house: long along north-south.
    expect(insideBuilding(list[1], [103.601, 1.6 + 9 / 110_574])).toBe(true);
    expect(insideBuilding(list[1], [103.601 + 9 * dLon, 1.6])).toBe(false);
    const idx = buildingIndex(list);
    expect(idx.contains([103.6, 1.6])).toBe(true);
    expect(idx.contains([103.61, 1.61])).toBe(false);
  });

  it('places nearest buildings within the radius, sized and skipping avoided ones', () => {
    const p = buildingPlacements(list, [103.6, 1.6], { radiusM: 1500 });
    expect(p).toHaveLength(2);
    expect(p[0]).toMatchObject({ kind: 'bWarehouse', size: [40, 12, 10] });
    expect(p[1].kind).toBe('bHouse');
    expect(buildingPlacements(list, [103.6, 1.6], { avoid: (q) => q[0] === 103.6 })).toHaveLength(1);
    expect(buildingPlacements(list, [103.6, 1.6], { radiusM: 5000, max: 1 })).toHaveLength(1);
  });
});
