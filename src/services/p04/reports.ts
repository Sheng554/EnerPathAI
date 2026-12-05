import { getFixture } from '@/fixtures/loader';
import type raw from '@/fixtures/enerpath.v1.json';
import type { Role } from '@/contracts/domain';
import { getP04Context, type P04Context } from './canonical';
export interface ReportSource {
  id: string;
  projectId: string;
  scenarioId: string;
  revision: number;
  name: string;
  status: string;
  result:
    | NonNullable<P04Context['result']>
    | (typeof raw)['scenarioResults'][number];
  policyVersions: string[];
  tariffVersion: string;
  assumptionSet: string;
  createdAt: string;
}
export function reportSources(projectId: string, role: Role): ReportSource[] {
  const c = getP04Context(projectId, role),
    f = getFixture() as unknown as typeof raw;
  const sources: ReportSource[] = c.snapshots.map((s) => ({
    id: s.id,
    projectId: s.input.projectId,
    scenarioId: s.input.scenarioId,
    revision: s.input.revision,
    name: s.name,
    status: s.status,
    result: s.result,
    policyVersions: s.input.policyVersionIds,
    tariffVersion: s.input.tariffVersionId,
    assumptionSet: s.input.assumptionSetId,
    createdAt: s.createdAt,
  }));
  // Immutable local report projections of existing canonical inputs/results; no invented calculations.
  for (const id of projectId === 'PROJ-A'
    ? ['P-PPA']
    : projectId === 'PROJ-B'
      ? ['P-FUTURE']
      : []) {
    const input = f.scenarioInputs.find(
        (i) => i.projectId === projectId && i.scenarioId === id,
      ),
      result = f.scenarioResults.find(
        (r) => r.projectId === projectId && r.scenarioId === id,
      );
    if (input && result)
      sources.push({
        id: `DEMO-P04-${id}-r1`,
        projectId,
        scenarioId: id,
        revision: 1,
        name: `${id} canonical report projection`,
        status: 'SAVED_DEMO_PROJECTION',
        result,
        policyVersions: input.policyVersionIds,
        tariffVersion: input.tariffVersionId,
        assumptionSet: input.assumptionSetId,
        createdAt: `${c.asOf}T09:00:00+08:00`,
      });
  }
  return sources.map((s) => Object.freeze(s));
}
export const reportTemplates = [
  { id: 'BRIEF', title: 'Decision brief', scope: 'BUSINESS' },
  { id: 'TECHNICAL', title: 'Technical feasibility', scope: 'BUSINESS' },
  { id: 'RFQ', title: 'Request for quotation', scope: 'PROVIDER' },
  { id: 'LANDLORD', title: 'Property consent', scope: 'LANDLORD' },
  { id: 'FINANCE', title: 'Financing readiness', scope: 'FINANCE' },
  { id: 'COMPLIANCE', title: 'Compliance checklist', scope: 'BUSINESS' },
  { id: 'ESG', title: 'Projected transition plan', scope: 'BUSINESS' },
  { id: 'MONITOR', title: 'Outcome verification', scope: 'BUSINESS' },
] as const;
export type TemplateId = (typeof reportTemplates)[number]['id'];
export interface ReportDTO {
  template: TemplateId;
  title: string;
  recipient: string;
  purpose: string;
  sourceId: string;
  projectId: string;
  scenarioId: string;
  revision: number;
  calculationVersion: string;
  policyVersions: string[];
  tariffVersion: string;
  assumptionSet: string;
  dataDate: string;
  status: string;
  fields: Record<string, string | number | null>;
  limitations: string[];
  cashflows?: number[];
  observations?: {
    period: string;
    baseline: number;
    adjusted: number | null;
    actual: number | null;
    coverage: number;
  }[];
}
export function makeReport(
  projectId: string,
  sourceId: string,
  template: TemplateId,
  role: Role,
  workflow?: { documents: string[]; loan: string },
): ReportDTO {
  const c = getP04Context(projectId, role),
    s = reportSources(projectId, role).find((s) => s.id === sourceId),
    t = reportTemplates.find((t) => t.id === template);
  if (!s || !t)
    throw new Error('Choose a saved version belonging to this project.');
  if (template === 'LANDLORD' && (!c.landlord || s.scenarioId !== 'P-PPA'))
    throw new Error(
      'LAND-A belongs to the alternate P-PPA scenario. Select its canonical report projection.',
    );
  if (template === 'MONITOR' && projectId !== 'PROJ-C')
    throw new Error('No installed observations belong to this project.');
  const r = s.result;
  const dto: ReportDTO = {
    template,
    title: t.title,
    recipient: t.scope,
    purpose: t.title,
    sourceId: s.id,
    projectId,
    scenarioId: s.scenarioId,
    revision: s.revision,
    calculationVersion: r.calculationVersion,
    policyVersions: s.policyVersions,
    tariffVersion: s.tariffVersion,
    assumptionSet: s.assumptionSet,
    dataDate: c.asOf,
    status: s.status,
    fields: {},
    limitations: [
      'Synthetic frontend prototype; no bank, utility or engineering approval.',
      'Unresolved site, technical, policy and commercial evidence must be reviewed.',
    ],
  };
  if (template === 'LANDLORD') {
    dto.fields = {
      Site: c.project.siteId,
      'Proposed capacity (kWp DC)': r.capacityKwp.value,
      'Lease end': c.landlord!.leaseEnd,
      'PPA end': c.landlord!.ppaTermEnd,
      'Term gap (years)': c.landlord!.termGapYears,
      Responsibilities: c.landlord!.required.join('; '),
    };
  } else if (template === 'RFQ' || template === 'TECHNICAL') {
    dto.fields = {
      Site: c.project.siteId,
      'Proposed capacity (kWp DC)': r.capacityKwp.value,
      'Annual generation model (kWh)': r.annualGenerationKwh.value,
      'Self-use (kWh)': r.selfUseKwh.value,
      'Technical verification':
        'Pending structural, electrical, utility and site review',
    };
  } else if (template === 'COMPLIANCE') {
    dto.fields = {
      Screening: r.screening,
      'Ready to commit': r.readyToCommit ? 'Yes' : 'No',
      'Policy review': r.ruleChecks
        .map((v) => `${v.ruleId}: ${v.status} — ${v.explanation}`)
        .join('; '),
    };
  } else if (template === 'ESG') {
    dto.fields = {
      'On-site renewable share (%)': r.renewableSharePct.value,
      'Physical self-use (kWh/year)': r.selfUseKwh.value,
      'Emissions basis':
        'Location-based projection using the fixture provisional factor; no certified outcome',
      'Contractual certificates':
        'Pending compatibility and certificate evidence',
    };
  } else if (template === 'MONITOR') {
    dto.fields = {
      'Installed capacity (kWp DC)': r.capacityKwp.value,
      Baseline: s.id,
      'Generation readings':
        'Synthetic March–June 2027 observations; missing periods remain N/A',
    };
    dto.observations = c.observations.map((o) => ({
      period: o.periodStart.slice(0, 7),
      baseline: o.baselineKwh,
      adjusted: o.weatherAdjustedKwh,
      actual: o.actualKwh,
      coverage: o.coveragePct,
    }));
  } else {
    dto.fields = {
      'Capacity (kWp DC)': r.capacityKwp.value,
      'Annual generation (kWh)': r.annualGenerationKwh.value,
      'Upfront equity (MYR)': r.upfrontRm.value,
      'Monthly debt (MYR)': r.monthlyDebtRm.value,
      'Year 1 net equity benefit (MYR)': r.annualNetRm.value,
      '25-year NPV (MYR)': r.npvRm.value,
      'Renewable share (%)': r.renewableSharePct.value,
      Screening: r.screening,
    };
    dto.cashflows = [...r.annualCashflows];
    dto.limitations.push(
      '25-year, 6% discount, 0.5% annual degradation; no unverified tax/MD savings or base export credit.',
    );
  }
  if (template === 'FINANCE') {
    if (c.finance && s.scenarioId === 'P-LOAN') {
      const received =
        workflow?.documents ??
        c.finance.documents
          .filter((d) => d.state === 'RECEIVED_DEMO')
          .map((d) => d.name);
      dto.fields['Demo application state'] = workflow?.loan ?? c.finance.state;
      dto.fields['Evidence references received'] =
        `${received.length}/${c.finance.documents.length}`;
      dto.fields['Missing references'] =
        c.finance.documents
          .filter((d) => !received.includes(d.name))
          .map((d) => d.name)
          .join('; ') || 'None; external verification remains required';
    } else
      dto.fields['Loan application'] =
        'Not applicable / no lender pack for this selected scenario';
  }
  return structuredClone(dto);
}
