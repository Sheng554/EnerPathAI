/**
 * M1 golden assertions (canonical §12.1) — locations and OCR — plus fixture
 * integrity. These replace running scripts/audit_canonical_mock_data.py for
 * the P01 subset inside the app test suite.
 */
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { FIXTURE_SHA256, FIXTURE_VERSION } from '@/contracts/fixture';
import { getFixture, validateFixture, FixtureValidationError } from '@/fixtures/loader';
import { summariseBills } from '@/domain/assessment/bills';

const fx = getFixture();

describe('canonical fixture integrity', () => {
  it('is byte-identical to the canonical JSON (checksum)', () => {
    const bytes = readFileSync(resolve(__dirname, '../fixtures/enerpath.v1.json'));
    expect(createHash('sha256').update(bytes).digest('hex')).toBe(FIXTURE_SHA256);
  });

  it('declares version 1.0.0 and is deeply frozen', () => {
    expect(fx.fixtureVersion).toBe(FIXTURE_VERSION);
    expect(Object.isFrozen(fx.sites[0].location)).toBe(true);
  });

  it('rejects a different fixture version', () => {
    expect(() => validateFixture({ ...structuredClone(fx), fixtureVersion: 'ENERPATH-FIXTURE-2.0.0' })).toThrow(FixtureValidationError);
  });

  it('rejects swapped [lat, lon] coordinates', () => {
    const bad = structuredClone(fx) as unknown as { sites: { location: { value: number[] } }[] };
    bad.sites[0].location.value = [1.63656, 103.60736];
    expect(() => validateFixture(bad)).toThrow(/swapped/);
  });
});

describe('M1 locations golden assertion', () => {
  it('park A and plot B use canonical [lon, lat] anchors labelled ESTIMATED', () => {
    const a = fx.sites.find((s) => s.id === 'SITE-A')!;
    const b = fx.sites.find((s) => s.id === 'SITE-B')!;
    expect(a.location.value).toEqual([103.60736, 1.63656]);
    expect(b.location.value).toEqual([103.444806, 1.675083]);
    expect(a.location.evidence.quality).toBe('ESTIMATED');
    expect(b.location.evidence.quality).toBe('ESTIMATED');
    expect(fx.publicReferences.existingPark.irdaListed).toBe(true);
    expect(fx.publicReferences.futurePark.notActualPlot).toBe(true);
    expect(fx.publicReferences.company.notParticipant).toBe(true);
  });

  it('map launch defaults match §2', () => {
    expect(fx.mapDefaults.centerLonLat).toEqual([103.53, 1.65]);
    expect(fx.mapDefaults.zoom).toBe(11);
  });
});

describe('M1 OCR golden assertion', () => {
  const summary = summariseBills(fx.bills);

  it('12 bills total 1,200,000 kWh and RM600,000', () => {
    expect(summary.count).toBe(12);
    expect(summary.annualImportKwh).toBe(1_200_000);
    expect(summary.annualTotalRm).toBe(600_000);
  });

  it('mean MD is 300 kW and November 2026 MD is 310 kW', () => {
    expect(summary.meanMaximumDemandKw).toBeCloseTo(300, 2);
    expect(summary.latest?.period).toBe('2026-11');
    expect(summary.latest?.maximumDemandKw).toBe(310);
  });

  it('OCR review uses BILL-A-12 with null confidence (no inference)', () => {
    expect(fx.ocr.fields.id).toBe('BILL-A-12');
    expect(fx.ocr.confidence).toBeNull();
    expect(fx.ocr.status).toBe('REVIEW_REQUIRED');
  });

  it('future project B has no bill and no TNB account', () => {
    expect(fx.projects.find((p) => p.id === 'PROJ-B')!.mode).toBe('FUTURE');
    expect(fx.siteContext['SITE-B'].directTnbAccount).toBeNull();
  });
});
