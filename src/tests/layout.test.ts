import { describe, expect, it } from 'vitest';
import { getFixture } from '@/fixtures/loader';
import {
  adaptFutureGeometry,
  calculatePanelGridCapacity,
  generatePanelGrid,
  validatePanelLayout,
  type PanelLayoutGeometry,
  type PanelPlacement,
} from '@/domain/geometry/layout';

const canonicalGeometry = getFixture().geometry as PanelLayoutGeometry;

describe('P02 roof layout validation (FR-033, TC-06)', () => {
  it('generates canonical panel positions and validates 400 panels in bounds', () => {
    const placements = generatePanelGrid(canonicalGeometry, 400, 'PV-A');
    const result = validatePanelLayout(canonicalGeometry, placements);

    expect(placements).toHaveLength(400);
    expect([placements[0].x, placements[0].z]).toEqual([2.6, 3.25]);
    expect(placements[0].y).toBeCloseTo(10.15, 8);
    expect(result.valid).toBe(true);
    expect(result.conflicts).toEqual([]);
  });

  it('rejects out-of-bounds, overlapping and obstacle-intersecting panels with asset references', () => {
    const outside: PanelPlacement = { id: 'PV-OUT', x: 63.8, y: 10.15, z: 3.25 };
    const duplicate: PanelPlacement = { id: 'PV-DUP', x: 2.6, y: 10.15, z: 3.25 };
    const obstacleGeometry = { ...canonicalGeometry, obstacleRectsXZ: [[2, 2, 4, 4] as [number, number, number, number]] };
    const obstacle = validatePanelLayout(obstacleGeometry, [{ id: 'PV-OBS', x: 2.6, y: 10.15, z: 3.25 }]);
    const combined = validatePanelLayout(canonicalGeometry, [outside, duplicate, { id: 'PV-ORIGINAL', x: 2.6, y: 10.15, z: 3.25 }]);

    expect(combined.conflicts.map((conflict) => conflict.kind)).toContain('OUT_OF_BOUNDS');
    expect(combined.conflicts.map((conflict) => conflict.kind)).toContain('PANEL_OVERLAP');
    expect(combined.conflicts.some((conflict) => conflict.panelIds.includes('PV-OUT'))).toBe(true);
    expect(obstacle.conflicts[0].kind).toBe('OBSTACLE_INTERSECTION');
    expect(obstacle.conflicts[0].geometryRef).toBe('GEOM-A');
  });

  it('rejects impossible panel counts and calculates the grid capacity from module rating', () => {
    expect(() => generatePanelGrid(canonicalGeometry, 901)).toThrow(RangeError);
    expect(calculatePanelGridCapacity(canonicalGeometry, 500)).toEqual({ maxPanels: 900, capacityKwp: 450 });
    expect(() => calculatePanelGridCapacity(canonicalGeometry, 0)).toThrow(RangeError);
  });

  it('adapts the future-development roof to the same geometry validator', () => {
    const futureGeometry = adaptFutureGeometry(getFixture().geometryFuture);
    const placements = generatePanelGrid(futureGeometry, 600, 'PV-B');
    const result = validatePanelLayout(futureGeometry, placements);

    expect(futureGeometry.id).toBe('GEOM-B');
    expect(calculatePanelGridCapacity(futureGeometry, 500)).toEqual({ maxPanels: 1386, capacityKwp: 693 });
    expect(result.valid).toBe(true);
    expect(result.checkedPanels).toBe(600);
  });
});
