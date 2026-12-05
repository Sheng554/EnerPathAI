import type { Observation } from '@/services/p04/canonical';
export const deviation = (actual: number | null, expected: number | null) =>
  actual == null ||
  expected == null ||
  !Number.isFinite(actual) ||
  !Number.isFinite(expected) ||
  actual < 0 ||
  expected <= 0
    ? null
    : ((actual - expected) / expected) * 100;
export function sustainedPairs(
  records: Observation[],
  coverage = 90,
  threshold = -10,
) {
  const sorted = [...records].sort((a, b) =>
    a.periodStart.localeCompare(b.periodStart),
  );
  return sorted.slice(1).flatMap((r, i) => {
    const prev = sorted[i],
      month = (s: string) => Number(s.slice(0, 4)) * 12 + Number(s.slice(5, 7));
    const residual = deviation(r.actualKwh, r.weatherAdjustedKwh),
      previous = deviation(prev.actualKwh, prev.weatherAdjustedKwh);
    return r.coveragePct >= coverage &&
      prev.coveragePct >= coverage &&
      month(r.periodStart) - month(prev.periodStart) === 1 &&
      residual != null &&
      previous != null &&
      residual < threshold &&
      previous < threshold
      ? [
          {
            id: `DEMO-PERSISTENT-${prev.id}-${r.id}`,
            observationIds: [prev.id, r.id],
          },
        ]
      : [];
  });
}
