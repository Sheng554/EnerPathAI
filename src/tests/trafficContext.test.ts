import { describe, expect, it } from 'vitest';
import type { LonLat } from '@/domain/geometry/polygon';
import { signalPlacements, streetJunctions, streetNetwork, type ContextRoad } from '@/features/gis/trafficContext';

const origin: LonLat = [103.6, 1.6];
const roads: ContextRoad[] = [
  { cls: 'secondary', line: [[103.598, 1.6], origin, [103.602, 1.6]] },
  { cls: 'tertiary', line: [[103.6, 1.598], origin, [103.6, 1.602]] },
];

describe('street context', () => {
  it('indexes true road widths and endpoints without treating all nearby ground as road', () => {
    const network = streetNetwork(roads, origin);
    expect(network.at(100, 4)).toBe(true);
    expect(network.at(100, 8)).toBe(false);
    expect(network.at(100, 8, 3)).toBe(true);
    expect(network.at(300, 0)).toBe(false);
    expect(network.contains(origin)).toBe(true);
    expect(streetNetwork([...roads, ...roads], origin).segments).toHaveLength(network.segments.length);
  });

  it('finds one four-arm intersection and keeps signal poles outside carriageways', () => {
    const junctions = streetJunctions([...roads, ...roads], origin);
    expect(junctions).toHaveLength(1);
    expect(junctions[0].arms).toHaveLength(4);
    const signals = signalPlacements(junctions, () => false);
    expect(signals).toHaveLength(4);
    const network = streetNetwork(roads, origin);
    expect(signals.every((p) => !network.at(p.x, p.z))).toBe(true);
    expect(signalPlacements(junctions, () => true)).toEqual([]);
  });

  it('does not add signals at a bridge crossing, road bend or service-only intersection', () => {
    expect(streetJunctions([{ ...roads[0], bridge: true }, roads[1]], origin)).toEqual([]);
    expect(streetJunctions([roads[0]], origin)).toEqual([]);
    expect(streetJunctions(roads.map((r) => ({ ...r, cls: 'service' })), origin)).toEqual([]);
  });

  it('recovers a junction when the straight road has no shared intermediate vertex', () => {
    const simplified: ContextRoad[] = [
      { cls: 'secondary', line: [roads[0].line[0], roads[0].line[2]] },
      { cls: 'minor', line: [origin, roads[1].line[2]] },
    ];
    const nodes = streetJunctions(simplified, origin);
    expect(nodes).toHaveLength(1);
    expect(nodes[0].arms).toHaveLength(3);
  });
});
