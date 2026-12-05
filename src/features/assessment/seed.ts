/**
 * Seed assessment answers from the canonical site profile and site context
 * (never invented). Every seeded answer keeps its evidence quality/source;
 * user-created projects start empty.
 */
import type { Datum, ProjectMode } from '@/contracts/domain';
import type { Answer, Answers } from '@/domain/assessment/fields';
import { FIELD_BY_KEY } from '@/domain/assessment/fields';
import type { SiteDetail } from '@/services/contracts/ServiceAdapter';

const DATUM_KEYS = [
  'footprintAreaM2',
  'roofUsableAreaM2',
  'buildingHeightM',
  'ownership',
  'consent',
  'leaseEnd',
  'industry',
  'annualDemandKwh',
  'maxDemandKw',
  'availableCashRm',
  'reserveRm',
  'budgetRm',
  'renewableTargetPct',
] as const;

function fromDatum(d: Datum<unknown>): Answer | null {
  if (d.value === null || d.value === undefined) return null;
  return {
    value: d.value as Answer['value'],
    unknown: false,
    origin: d.evidence.origin,
    quality: d.evidence.quality,
    sourceLabel: d.evidence.sourceLabel,
    sourceUrl: d.evidence.sourceUrl,
  };
}

const ctxAnswer = (value: Answer['value'], siteId: string): Answer => ({
  value,
  unknown: false,
  origin: 'DEMO',
  quality: 'ASSUMED',
  sourceLabel: `Canonical site context ${siteId} (synthetic)`,
});

const yesNo = (v: boolean | null | undefined) => (v === true ? 'YES' : v === false ? 'NO' : null);

export function seedAnswers(detail: SiteDetail | null, mode: ProjectMode): Answers {
  if (!detail) return {};
  const out: Answers = {};
  const site = detail.site;
  for (const key of DATUM_KEYS) {
    const a = fromDatum(site[key] as Datum<unknown>);
    if (!a) continue;
    const def = FIELD_BY_KEY[key];
    // Skip values that are not valid options (e.g. consent UNKNOWN) — leave unanswered rather than coerce.
    if (def?.options && !def.options.some((o) => o.value === a.value)) continue;
    out[key] = a;
  }
  const ctx = detail.context;
  if (ctx) {
    const tnb = yesNo(ctx.directTnbAccount);
    if (tnb) out.directTnbAccount = ctxAnswer(tnb, site.id);
    const mt = yesNo(ctx.multiTenant);
    if (mt) out.multiTenant = ctxAnswer(mt, site.id);
    const solar = ctx.existingSolarProgramme;
    if (solar && FIELD_BY_KEY.existingSolarProgramme.options?.some((o) => o.value === solar)) out.existingSolarProgramme = ctxAnswer(solar, site.id);
    if (ctx.implementationDate) out.implementationDate = ctxAnswer(ctx.implementationDate, site.id);
  }
  if (mode === 'FUTURE' && site.mode === 'FUTURE') {
    // Canonical GEOM-B plot is 120 m × 100 m; stage and commissioning from site context.
    out.proposedAreaM2 = { ...ctxAnswer(12000, site.id), sourceLabel: 'GEOM-B synthetic plot 120 m × 100 m' };
    out.developmentStage = ctxAnswer('PLANNING', site.id);
    if (ctx?.implementationDate) out.commissioningDate = ctxAnswer(ctx.implementationDate, site.id);
    out.demandCase = { ...ctxAnswer('BASE', site.id), sourceLabel: 'Canonical future demand case BASE (synthetic)' };
  }
  return out;
}
