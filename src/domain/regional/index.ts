/**
 * P05 regional intelligence domain (FR-101–FR-107). Pure functions over the
 * engine-only synthetic cohort. Outputs are aggregate DTOs only: no company
 * identifiers, bills, finance or exact locations ever leave this module.
 */

export type Barrier = 'FINANCE' | 'LANDLORD' | 'POLICY' | 'TECHNICAL';
export const BARRIERS: Barrier[] = ['FINANCE', 'LANDLORD', 'POLICY', 'TECHNICAL'];
export type Stage = 'ASSESSED' | 'FEASIBLE' | 'RFQ' | 'FINANCED' | 'SIGNED' | 'IMPLEMENTED';
const STAGE_ORDER: Stage[] = ['ASSESSED', 'FEASIBLE', 'RFQ', 'FINANCED', 'SIGNED', 'IMPLEMENTED'];

export interface CohortMember {
  id: string;
  zoneId: string;
  stage: Stage;
  capacityKwp: number;
  barriers: Barrier[];
  consented: boolean;
  segment: string;
}

export const MIN_GROUP_SIZE = 5;

export interface RegionalFilter {
  zoneId: string; // 'ALL' or a zone id
  segment: string; // 'ALL' or a segment id
}

/** Aggregate DTO: the only shape regional screens and exports may use. */
export interface RegionalAggregate {
  zoneId: string;
  segment: string;
  period: string;
  synthetic: true;
  suppressed: boolean;
  groupCount: number | null;
  assessed: number | null;
  feasible: number | null;
  rfq: number | null;
  financingArranged: number | null;
  signed: number | null;
  implemented: number | null;
  potentialCapacityKwp: number | null;
  verifiedCapacityKwp: number | null;
  barrierCounts: Record<Barrier, number | null>;
}

const atLeast = (m: CohortMember, s: Stage) => STAGE_ORDER.indexOf(m.stage) >= STAGE_ORDER.indexOf(s);

export function filterCohort(cohort: CohortMember[], f: RegionalFilter, excludedIds: string[] = []): CohortMember[] {
  return cohort.filter(
    (m) => m.consented && !excludedIds.includes(m.id) && (f.zoneId === 'ALL' || m.zoneId === f.zoneId) && (f.segment === 'ALL' || m.segment === f.segment),
  );
}

export function aggregate(cohort: CohortMember[], f: RegionalFilter, excludedIds: string[] = [], period = '2026-12-DEMO'): RegionalAggregate {
  const g = filterCohort(cohort, f, excludedIds);
  const base = { zoneId: f.zoneId, segment: f.segment, period, synthetic: true as const };
  if (g.length < MIN_GROUP_SIZE) {
    return {
      ...base,
      suppressed: true,
      groupCount: null,
      assessed: null,
      feasible: null,
      rfq: null,
      financingArranged: null,
      signed: null,
      implemented: null,
      potentialCapacityKwp: null,
      verifiedCapacityKwp: null,
      barrierCounts: { FINANCE: null, LANDLORD: null, POLICY: null, TECHNICAL: null },
    };
  }
  const count = (s: Stage) => g.filter((m) => atLeast(m, s)).length;
  const barrierCounts = Object.fromEntries(BARRIERS.map((b) => [b, g.filter((m) => m.barriers.includes(b)).length])) as Record<Barrier, number>;
  return {
    ...base,
    suppressed: false,
    groupCount: g.length,
    assessed: g.length,
    feasible: count('FEASIBLE'),
    rfq: count('RFQ'),
    financingArranged: count('FINANCED'),
    signed: count('SIGNED'),
    implemented: count('IMPLEMENTED'),
    potentialCapacityKwp: g.reduce((a, m) => a + m.capacityKwp, 0),
    verifiedCapacityKwp: g.filter((m) => m.stage === 'IMPLEMENTED').reduce((a, m) => a + m.capacityKwp, 0),
    barrierCounts,
  };
}

/** Companies with ≥2 barriers — shown so overlaps are not double-counted. */
export function overlappingBarrierCount(cohort: CohortMember[], f: RegionalFilter, excludedIds: string[] = []): number | null {
  const g = filterCohort(cohort, f, excludedIds);
  if (g.length < MIN_GROUP_SIZE) return null;
  return g.filter((m) => m.barriers.length > 1).length;
}

/* ------------------------------------------------------------------ */
/* Intervention Lab (FR-103–FR-105)                                    */
/* ------------------------------------------------------------------ */

export interface InterventionControls {
  fundRm: number;
  perProjectCapRm: number;
  landlordMediation: boolean;
  policyAdvisory: boolean;
  technicalInspections: number;
}

export const DEFAULT_CONTROLS: InterventionControls = {
  fundRm: 0,
  perProjectCapRm: 25000,
  landlordMediation: false,
  policyAdvisory: false,
  technicalInspections: 0,
};

export interface InterventionResult {
  allocatedFundingRm: number;
  /** Unique candidate businesses with at least one blocker addressed. */
  uniqueBusinessesTouched: number;
  /** Businesses whose every blocker is addressed (decision-ready, NOT adopted). */
  newlyDecisionReady: number;
  additionalReadyCapacityKwp: number;
  readyTotal: number;
  /** Touched but still blocked by another barrier. */
  partiallyUnblocked: number;
  remainingBarrierCounts: Record<Barrier, number>;
  baselineBarrierCounts: Record<Barrier, number>;
  suppressed: boolean;
}

/**
 * Deterministic allocation in id order. Each blocked business is counted once
 * no matter how many interventions touch it; financing support is capped per
 * project; landlord mediation and policy advisory resolve their category for
 * all eligible candidates; technical inspections resolve up to N.
 */
export function simulateIntervention(cohort: CohortMember[], c: InterventionControls, f: RegionalFilter = { zoneId: 'ALL', segment: 'ALL' }, excludedIds: string[] = []): InterventionResult {
  const g = filterCohort(cohort, f, excludedIds).slice().sort((a, b) => a.id.localeCompare(b.id));
  const blocked = g.filter((m) => m.stage === 'ASSESSED' && m.barriers.length > 0);
  const baselineReady = g.filter((m) => atLeast(m, 'FEASIBLE')).length;
  const resolved = new Map<string, Set<Barrier>>();
  const mark = (id: string, b: Barrier) => {
    if (!resolved.has(id)) resolved.set(id, new Set());
    resolved.get(id)!.add(b);
  };
  let budget = Math.max(0, c.fundRm);
  const cap = Math.max(1, c.perProjectCapRm);
  let allocated = 0;
  for (const m of blocked) {
    if (!m.barriers.includes('FINANCE') || budget < cap) continue;
    budget -= cap;
    allocated += cap;
    mark(m.id, 'FINANCE');
  }
  let inspections = Math.max(0, Math.floor(c.technicalInspections));
  for (const m of blocked) {
    if (c.landlordMediation && m.barriers.includes('LANDLORD')) mark(m.id, 'LANDLORD');
    if (c.policyAdvisory && m.barriers.includes('POLICY')) mark(m.id, 'POLICY');
    if (inspections > 0 && m.barriers.includes('TECHNICAL')) {
      inspections -= 1;
      mark(m.id, 'TECHNICAL');
    }
  }
  const ready = blocked.filter((m) => m.barriers.every((b) => resolved.get(m.id)?.has(b)));
  const baselineBarrierCounts = Object.fromEntries(BARRIERS.map((b) => [b, g.filter((m) => m.barriers.includes(b)).length])) as Record<Barrier, number>;
  const remainingBarrierCounts = Object.fromEntries(
    BARRIERS.map((b) => [b, g.filter((m) => m.barriers.includes(b) && !resolved.get(m.id)?.has(b)).length]),
  ) as Record<Barrier, number>;
  return {
    allocatedFundingRm: allocated,
    uniqueBusinessesTouched: resolved.size,
    newlyDecisionReady: ready.length,
    additionalReadyCapacityKwp: ready.reduce((a, m) => a + m.capacityKwp, 0),
    readyTotal: baselineReady + ready.length,
    partiallyUnblocked: resolved.size - ready.length,
    remainingBarrierCounts,
    baselineBarrierCounts,
    suppressed: g.length < MIN_GROUP_SIZE,
  };
}

/* ------------------------------------------------------------------ */
/* Export (FR-107)                                                     */
/* ------------------------------------------------------------------ */

export const EXPORT_FIELDS = ['zoneId', 'segment', 'period', 'groupCount', 'assessed', 'feasible', 'rfq', 'financingArranged', 'signed', 'implemented', 'potentialCapacityKwp', 'verifiedCapacityKwp', 'FINANCE', 'LANDLORD', 'POLICY', 'TECHNICAL'] as const;

/** CSV of non-suppressed aggregates only; suppressed cells are omitted entirely. */
export function regionalExportCsv(rows: RegionalAggregate[]): string {
  const lines = [['synthetic', ...EXPORT_FIELDS].join(',')];
  for (const r of rows) {
    if (r.suppressed) continue;
    const vals = EXPORT_FIELDS.map((k) => (k in r.barrierCounts ? r.barrierCounts[k as Barrier] : (r as unknown as Record<string, unknown>)[k]));
    lines.push(['true', ...vals.map((v) => String(v ?? ''))].join(','));
  }
  return lines.join('\n');
}
