import { describe, expect, it } from 'vitest';
import { landscapePockets } from '@/features/gis/factoryLandscape';

describe('Factory 01 landscape pockets', () => {
  const plot = { x0: -16, z0: -16, x1: 80, z1: 66 };

  it('keeps dense planting outside the existing factory plot without overlapping islands', () => {
    const pockets = landscapePockets(plot, () => true);
    expect(pockets.length).toBeGreaterThan(20);
    for (const p of pockets) {
      expect(p.x + p.radius <= plot.x0 || p.x - p.radius >= plot.x1 || p.z + p.radius <= plot.z0 || p.z - p.radius >= plot.z1).toBe(true);
      for (const q of pockets) if (q !== p) expect(Math.hypot(q.x - p.x, q.z - p.z)).toBeGreaterThan(p.radius + q.radius);
    }
  });

  it('rejects complete planting envelopes on roads or occupied ground', () => {
    const clear = (x: number, _z: number, margin: number) => x + margin < 90 || x - margin > 120;
    const pockets = landscapePockets(plot, clear);
    expect(pockets.length).toBeGreaterThan(0);
    for (const p of pockets) expect(clear(p.x, p.z, p.radius + 1)).toBe(true);
    expect(landscapePockets(plot, () => false)).toEqual([]);
  });

  it('keeps the same islands when the camera changes the local origin', () => {
    const first = landscapePockets(plot, () => true);
    const shifted = landscapePockets({ x0: plot.x0 + 137, x1: plot.x1 + 137, z0: plot.z0 - 83, z1: plot.z1 - 83 }, () => true);
    expect(shifted).toHaveLength(first.length);
    shifted.forEach((p, i) => {
      expect(p.x - first[i].x).toBeCloseTo(137, 8);
      expect(p.z - first[i].z).toBeCloseTo(-83, 8);
      expect(p.seed).toBe(first[i].seed);
    });
  });
});
