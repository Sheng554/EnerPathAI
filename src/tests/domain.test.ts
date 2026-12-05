import { describe, expect, it } from 'vitest';
import {
  geometryAnchor,
  geometryAreaM2,
  largestOuterRing,
  pickClickedPolygon,
  polygonAreaM2,
  rectangleAround,
  ringAreaM2,
  validatePolygon,
  type LonLat,
} from '@/domain/geometry/polygon';
import { applyBillCorrections, summariseBills } from '@/domain/assessment/bills';
import { deployableCapitalRm } from '@/domain/finance/deployable';
import { summarisePortfolio } from '@/domain/portfolio/summary';
import { type Answers, unknownAnswer, userAnswer } from '@/domain/assessment/fields';
import { validateStep } from '@/domain/assessment/validation';
import { openQuestions, questionProgress } from '@/domain/assessment/questions';
import { detectConflicts } from '@/domain/assessment/conflicts';
import { getFixture } from '@/fixtures/loader';

const NOW = '2026-12-05T00:00:00Z';
const A: LonLat = [103.60736, 1.63656];

describe('polygon validation (FR-006, TC-03)', () => {
  it('computes ~3,200 m² for the synthetic 64 × 50 m building', () => {
    expect(ringAreaM2(rectangleAround(A, 64, 50))).toBeCloseTo(3200, 0);
  });

  it('accepts a simple polygon and reports area', () => {
    const r = validatePolygon(rectangleAround(A, 120, 100));
    expect(r.valid).toBe(true);
    if (r.valid) expect(r.areaM2).toBeCloseTo(12000, 0);
  });

  it('rejects a self-intersecting bow-tie', () => {
    const bowtie: LonLat[] = [[103.6, 1.63], [103.601, 1.631], [103.601, 1.63], [103.6, 1.631]];
    const r = validatePolygon(bowtie);
    expect(r.valid).toBe(false);
    if (!r.valid) expect(r.reason).toBe('SELF_INTERSECTING');
  });

  it('rejects fewer than three distinct points', () => {
    const r = validatePolygon([[103.6, 1.63], [103.601, 1.63], [103.6, 1.63]]);
    expect(r.valid).toBe(false);
  });

  it('computes Polygon area minus holes and sums MultiPolygon footprints', () => {
    const outer = rectangleAround(A, 100, 100);
    const hole = rectangleAround(A, 40, 50);
    expect(polygonAreaM2([outer, hole])).toBeCloseTo(8000, -1);

    const wing = rectangleAround([103.609, 1.637], 50, 40);
    const multi = {
      type: 'MultiPolygon' as const,
      coordinates: [[outer, hole], [wing]],
    };
    expect(geometryAreaM2(multi)).toBeCloseTo(10000, -1);
    expect(largestOuterRing(multi)).toEqual(outer);
    const [cx, cy] = geometryAnchor(multi);
    expect(cx).toBeCloseTo(A[0], 4);
    expect(cy).toBeCloseTo(A[1], 4);

    // Clicking inside the second wing isolates only that wing
    const picked = pickClickedPolygon(multi, [103.609, 1.637]);
    expect(picked.type).toBe('Polygon');
    expect(geometryAreaM2(picked)).toBeCloseTo(2000, -1);
  });
});

describe('bills keep unknown as unknown (NFR-015)', () => {
  it('a null corrected field nulls the annual total instead of zeroing', () => {
    const bills = applyBillCorrections(getFixture().bills, 'BILL-A-12', { importKwh: null });
    const s = summariseBills(bills);
    expect(s.annualImportKwh).toBeNull();
    expect(s.missingFields).toContain('BILL-A-12.importKwh');
  });

  it('a corrected value recomputes the annual total deterministically', () => {
    const s = summariseBills(applyBillCorrections(getFixture().bills, 'BILL-A-12', { importKwh: 110_000 }));
    expect(s.annualImportKwh).toBe(1_210_000);
  });
});

describe('deployable capital (canonical §6 formula)', () => {
  it('A: min(120k, max(0, 220k − 100k)) = 120k', () => {
    expect(deployableCapitalRm(220_000, 100_000, 120_000)).toBe(120_000);
  });
  it('B: min(200k, 350k − 150k) = 200k', () => {
    expect(deployableCapitalRm(350_000, 150_000, 200_000)).toBe(200_000);
  });
  it('unknown input → null, never zero', () => {
    expect(deployableCapitalRm(null, 100_000, 120_000)).toBeNull();
  });
});

describe('portfolio summary uses unique site IDs (FR-009)', () => {
  it('duplicates are counted once; unknown area keeps total unknown', () => {
    const s = summarisePortfolio([
      { siteId: 'SITE-A', areaM2: 3200, annualDemandKwh: 1_200_000 },
      { siteId: 'SITE-A', areaM2: 3200, annualDemandKwh: 1_200_000 },
      { siteId: 'SITE-B', areaM2: 12000, annualDemandKwh: 1_800_000 },
    ]);
    expect(s.uniqueSiteCount).toBe(2);
    expect(s.totalAreaM2).toBe(15200);
    expect(summarisePortfolio([{ siteId: 'X', areaM2: null, annualDemandKwh: 1 }]).totalAreaM2).toBeNull();
  });
});

describe('mode-conditional validation (FR-002, FR-010, TC-01)', () => {
  it('Future Development documents step never requires a bill', () => {
    const r = validateStep('documents', { mode: 'FUTURE', answers: {}, billConfirmed: false, quickScan: false });
    expect(r.valid).toBe(true);
  });

  it('Existing Business requires a confirmed bill or Quick Scan', () => {
    const ctx = { mode: 'EXISTING' as const, answers: {}, billConfirmed: false, quickScan: false };
    expect(validateStep('documents', ctx).valid).toBe(false);
    expect(validateStep('documents', { ...ctx, quickScan: true }).valid).toBe(true);
  });

  it('future site step requires proposed area and stage; existing does not', () => {
    expect(validateStep('site', { mode: 'FUTURE', answers: {}, billConfirmed: false, quickScan: false }).errors).toHaveProperty('proposedAreaM2');
    expect(validateStep('site', { mode: 'EXISTING', answers: {}, billConfirmed: false, quickScan: false }).errors).not.toHaveProperty('proposedAreaM2');
  });

  it('explicit unknown satisfies a required field (FR-018)', () => {
    const answers: Answers = { ownership: unknownAnswer(undefined, NOW) };
    expect(validateStep('site', { mode: 'EXISTING', answers, billConfirmed: false, quickScan: false }).errors).not.toHaveProperty('ownership');
  });

  it('rejects out-of-range numbers', () => {
    const answers: Answers = { renewableTargetPct: userAnswer(undefined, 140, NOW) };
    expect(validateStep('goals', { mode: 'EXISTING', answers, billConfirmed: false, quickScan: false }).errors.renewableTargetPct).toMatch(/at most 100/);
  });
});

describe('adaptive questioning (FR-017)', () => {
  it('rented site asks for consent and lease end', () => {
    const answers: Answers = { ownership: userAnswer(undefined, 'RENTED', NOW) };
    const keys = openQuestions('EXISTING', answers).map((q) => q.key);
    expect(keys).toContain('consent');
    expect(keys).toContain('leaseEnd');
  });

  it('owned site does not ask for consent', () => {
    const answers: Answers = { ownership: userAnswer(undefined, 'OWNED', NOW) };
    expect(openQuestions('EXISTING', answers).map((q) => q.key)).not.toContain('consent');
  });

  it('follows canonical order: account before ownership before cash', () => {
    const keys = openQuestions('EXISTING', {}).map((q) => q.key);
    expect(keys.indexOf('directTnbAccount')).toBeLessThan(keys.indexOf('ownership'));
    expect(keys.indexOf('ownership')).toBeLessThan(keys.indexOf('availableCashRm'));
  });

  it('unknown answers remain open but are ranked after unanswered ones', () => {
    const answers: Answers = { directTnbAccount: unknownAnswer(undefined, NOW) };
    const qs = openQuestions('EXISTING', answers);
    expect(qs[qs.length - 1].key).toBe('directTnbAccount');
    expect(questionProgress('EXISTING', answers).unknown).toBe(1);
  });
});

describe('conflict detection (FR-019)', () => {
  it('flags a manual annual demand that differs from the bills sum until resolved', () => {
    const bills = summariseBills(getFixture().bills);
    const answers: Answers = { annualDemandKwh: userAnswer(undefined, 1_100_000, NOW) };
    const c = detectConflicts(answers, bills, {});
    expect(c).toHaveLength(1);
    expect(c[0].resolution).toBeNull();
    expect(detectConflicts(answers, bills, { annualDemandKwh: 'DOCUMENT' })[0].resolution).toBe('DOCUMENT');
  });

  it('no conflict when the values match', () => {
    const bills = summariseBills(getFixture().bills);
    expect(detectConflicts({ annualDemandKwh: userAnswer(undefined, 1_200_000, NOW) }, bills, {})).toHaveLength(0);
  });
});

describe('userAnswer preserves the original value (FR-013)', () => {
  it('keeps the first original across multiple edits', () => {
    const seeded = { value: 300, unknown: false, origin: 'DEMO' as const, quality: 'ASSUMED' as const, sourceLabel: 'Synthetic fixture' };
    const e1 = userAnswer(seeded, 310, NOW);
    const e2 = userAnswer(e1, 320, NOW);
    expect(e2.original?.value).toBe(300);
    expect(e2.origin).toBe('USER');
  });
});
