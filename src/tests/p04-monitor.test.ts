import { describe, expect, it } from 'vitest';
import { getP04Context } from '@/services/p04/canonical';
import { deviation, sustainedPairs } from '@/domain/monitoring/p04';
import { parseObservations } from '@/domain/monitoring/import';
describe('P04 monitoring golden cases', () => {
  const records = getP04Context('PROJ-C', 'BUSINESS').observations;
  it('distinguishes weather and persistent residuals and breaks on missing periods', () => {
    expect(deviation(20000, 25000)).toBe(-20);
    expect(deviation(20000, 20800)).toBeCloseTo(-3.84615385);
    expect(deviation(100, 0)).toBeNull();
    expect(deviation(null, 100)).toBeNull();
    expect(sustainedPairs(records).map((p) => p.observationIds)).toEqual([
      ['OBS-FAULT-1', 'OBS-FAULT-2'],
    ]);
    expect(sustainedPairs([records[1], records[3], records[2]])).toHaveLength(
      1,
    );
    expect(sustainedPairs([records[0], records[1]])).toHaveLength(0);
    expect(sustainedPairs(records, 90, -30)).toHaveLength(0);
    expect(
      sustainedPairs([{ ...records[1], coveragePct: 60 }, records[2]]),
    ).toHaveLength(0);
  });
  it('rejects duplicates, wrong source, units and impossible values', () => {
    const header = 'period,generationKwh,coveragePct,source,unit,timezone\n';
    const row = '2027-03,20000,100,DEMO_INVERTER,kWh,Asia/Kuala_Lumpur';
    expect(parseObservations(header + row, ['2027-03'])[0].error).toMatch(
      /correction/,
    );
    expect(parseObservations(header + row, ['2027-03'], true)[0].error).toBe(
      '',
    );
    expect(
      parseObservations(
        header + row.replace('DEMO_INVERTER', 'BILL'),
        ['2027-03'],
        true,
      )[0].error,
    ).toMatch(/bills/);
    expect(
      parseObservations(
        header + row.replace('20000', '-2'),
        ['2027-03'],
        true,
      )[0].error,
    ).toMatch(/Invalid/);
  });
});
