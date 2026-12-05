import { describe, expect, it } from 'vitest';
import { getP04Context } from '@/services/p04/canonical';
import { initialOverlay } from '@/features/p04/workflow';
import { deviation } from '@/domain/monitoring/p04';
import {
  classifyObservation,
  currentObservations,
  resolveDiagnosis,
  demandGrowthEventId,
} from '@/domain/monitoring/diagnosis';
describe('FR-084–088 evidence-specific diagnosis', () => {
  const c = getP04Context('PROJ-C', 'BUSINESS');
  it('treats unknown, invalid and zero denominators as insufficient evidence', () => {
    for (const denominator of [null, 0, -1, NaN, Infinity]) {
      expect(deviation(20000, denominator)).toBeNull();
      expect(
        classifyObservation(
          { ...c.observations[0], weatherAdjustedKwh: denominator },
          c.observations,
        ).kind,
      ).toBe('INSUFFICIENT_OBSERVATIONS');
    }
    expect(deviation(NaN, 100)).toBeNull();
    expect(deviation(-1, 100)).toBeNull();
  });
  it('separates weather, persistent, missing readings and demand growth using corrections/settings', () => {
    const o = initialOverlay('PROJ-C');
    expect(resolveDiagnosis(c, o, 'DIAG-OBS-RAIN')?.kind).toBe(
      'WEATHER_RELATED',
    );
    expect(resolveDiagnosis(c, o, 'DIAG-OBS-FAULT-2')?.kind).toBe(
      'PERSISTENT_UNDERPERFORMANCE',
    );
    expect(resolveDiagnosis(c, o, 'DIAG-OBS-MISSING')?.kind).toBe(
      'INSUFFICIENT_OBSERVATIONS',
    );
    expect(resolveDiagnosis(c, o, demandGrowthEventId)?.kind).toBe(
      'DEMAND_GROWTH',
    );
    o.observationCorrections = {
      '2027-05': {
        generationKwh: 22500,
        coveragePct: 100,
        source: 'DEMO_INVERTER',
        at: '2026-12-05',
        reason: 'correction',
      },
    };
    expect(resolveDiagnosis(c, o, 'DIAG-OBS-FAULT-2')?.kind).toBe('OBSERVE');
    o.alertSettings = { version: 1, coverage: 90, threshold: -30 };
    expect(currentObservations(c, o)[2].actualKwh).toBe(22500);
    expect(resolveDiagnosis(c, o, 'DIAG-OBS-FAULT-1')?.kind).not.toBe(
      'PERSISTENT_UNDERPERFORMANCE',
    );
  });
});
