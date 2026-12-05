import type raw from '@/fixtures/enerpath.v1.json';
import { getFixture } from '@/fixtures/loader';
import type { Role, ScenarioResult } from '@/contracts/domain';
import { externalInput, externalInputs } from './inputs';
import { financePreparation } from './financePreparation';

type Canonical = typeof raw;
export interface Observation {
  id: string;
  siteId: string;
  periodStart: string;
  periodEnd: string;
  baselineKwh: number;
  weatherAdjustedKwh: number | null;
  actualKwh: number | null;
  coveragePct: number;
  baselineDeviationPct: number | null;
  adjustedDeviationPct: number | null;
  status: string;
  decision: string;
  weatherEvidence?: string;
}
export type Quote = Canonical['quotes'][number];
export type Snapshot = Omit<Canonical['scenarioSnapshots'][number], 'input' | 'result'> & {
  input: Pick<Canonical['scenarioInputs'][number], 'projectId' | 'siteId' | 'scenarioId' | 'revision' | 'assets' | 'financingModel' | 'policyVersionIds'> & Partial<Omit<Canonical['scenarioInputs'][number], 'projectId' | 'siteId' | 'scenarioId' | 'revision' | 'assets' | 'financingModel' | 'policyVersionIds' | 'overrides'>> & { overrides: Partial<Canonical['scenarioInputs'][number]['overrides']> };
  studioCapture?: import('@/features/studio/snapshots').StudioSnapshot;
  result: Canonical['scenarioResults'][number] | ScenarioResult;
};
export type Expansion = Canonical['expansionCases'][number];
export const businessRoles: Role[] = ['BUSINESS', 'DEVELOPER', 'APPROVER'];

/** P04 read-only projection; the common loader validates/freezes the exact hash-tested JSON. */
export function getP04Context(projectId: string, role: Role, snapshotId?: string) {
  if (!businessRoles.includes(role))
    throw new Error('This project is outside your demo role scope.');
  const f = getFixture() as unknown as Canonical;
  const supplied = externalInput(projectId, snapshotId) ?? (!snapshotId && !f.projects.some((project) => project.id === projectId) ? externalInputs(projectId)[0] : undefined);
  const project = supplied?.project ?? f.projects.find((p) => p.id === projectId);
  const site = supplied?.site ?? (project && f.sites.find((s) => s.id === project.siteId));
  if (!project || !site)
    throw new Error('No canonical P04 workspace exists for this project.');
  const originalSnapshots = f.scenarioSnapshots.filter(
    (s) => s.input.projectId === projectId,
  );
  const snapshots: Snapshot[] = supplied ? [supplied.saved] : [...originalSnapshots].filter((s) => !snapshotId || s.id === snapshotId).sort((a, b) => Number(b.id === snapshotId) - Number(a.id === snapshotId));
  const result =
    snapshots[0]?.result ??
    f.scenarioResults.find(
      (s) =>
        s.projectId === projectId &&
        s.scenarioId === project.selectedScenarioId,
    );
  const finance = supplied ? supplied.finance ?? financePreparation(supplied.saved, f.financeApplication, supplied.assessment) : projectId === 'PROJ-A' ? f.financeApplication : null;
  const savedFinanceInput = supplied?.assessment?.financeInput;
  return {
    project,
    site,
    result,
    snapshots,
    asOf: f.asOf,
    version: f.fixtureVersion,
    finance,
    quotes: supplied ? supplied.suppliers ?? [] : projectId === 'PROJ-A' ? f.quotes : [],
    roadmap: f.roadmap,
    landlord: supplied ? supplied.landlord ?? null : projectId === 'PROJ-A' ? f.landlordProposal : null,
    observations: supplied ? supplied.observations : projectId === 'PROJ-C' ? f.monitoring : [],
    diagnoses: projectId === 'PROJ-C' ? f.diagnosisEvents : [],
    expansions: projectId === 'PROJ-C' && !supplied ? f.expansionCases : [],
    weatherStress:
      projectId === 'PROJ-C' && !supplied
        ? f.scenarioResults.find((r) => r.scenarioId === 'P-LOAN-WORST')
        : null,
    review: projectId === 'PROJ-C' ? f.expansionReview : null,
    settings: f.monitoringSettings,
    templates: f.reportTemplates.filter((t) => t.scope !== 'REGIONAL'),
    alternatives:
      supplied ? supplied.alternatives ?? [] : projectId === 'PROJ-A'
        ? f.scenarioResults.filter((s) =>
            ['P-PPA', 'P-LOAN-150', 'P-QUOTE-B', 'P-LOAN-WORST'].includes(
              s.scenarioId,
            ),
          )
        : [],
    commissioningDate: supplied?.commissioningDate ?? (projectId === 'PROJ-C' ? f.siteContext['SITE-C'].commissioningDate : undefined),
    integrationBlockers: supplied?.policyBlockers ?? [],
    supplied: !!supplied,
    loanTerms: supplied ? supplied.evaluatedLoanTerms ?? (savedFinanceInput?.financingModel === 'LOAN' && finance?.requestedRm != null ? { amountRm: finance.requestedRm, tenureMonths: savedFinanceInput.assumptions.loanMonths, annualRatePct: savedFinanceInput.assumptions.loanAnnualRate * 100, conditions: 'Exact saved evaluated assumptions; indicative, not a bank offer' } : undefined) : projectId === 'PROJ-A' ? { amountRm: f.financeApplication.requestedRm, tenureMonths: f.assumptions.loanMonths, annualRatePct: f.assumptions.loanAnnualRate * 100, conditions: 'Evaluated assumptions' } : undefined,
    monthlyCosts: supplied?.monthlyCosts,
    inputOrigin: supplied?.origin,
  };
}
export type P04Context = ReturnType<typeof getP04Context>;

export function getSnapshot(projectId: string, snapshotId: string, role: Role) {
  const snapshot = getP04Context(projectId, role, snapshotId).snapshots.find(
    (s) => s.id === snapshotId,
  );
  if (!snapshot) throw new Error('Snapshot does not belong to this project.');
  return snapshot;
}
