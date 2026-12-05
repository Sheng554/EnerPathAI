import type raw from '@/fixtures/enerpath.v1.json';
import { getFixture } from '@/fixtures/loader';
import type { Role } from '@/contracts/domain';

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
export type Snapshot = Canonical['scenarioSnapshots'][number];
export type Expansion = Canonical['expansionCases'][number];
export const businessRoles: Role[] = ['BUSINESS', 'DEVELOPER', 'APPROVER'];

/** P04 read-only projection; the common loader validates/freezes the exact hash-tested JSON. */
export function getP04Context(projectId: string, role: Role) {
  if (!businessRoles.includes(role))
    throw new Error('This project is outside your demo role scope.');
  const f = getFixture() as unknown as Canonical;
  const project = f.projects.find((p) => p.id === projectId);
  const site = project && f.sites.find((s) => s.id === project.siteId);
  if (!project || !site)
    throw new Error('No canonical P04 workspace exists for this project.');
  const snapshots = f.scenarioSnapshots.filter(
    (s) => s.input.projectId === projectId,
  );
  const result =
    snapshots[0]?.result ??
    f.scenarioResults.find(
      (s) =>
        s.projectId === projectId &&
        s.scenarioId === project.selectedScenarioId,
    );
  return {
    project,
    site,
    result,
    snapshots,
    asOf: f.asOf,
    version: f.fixtureVersion,
    finance: projectId === 'PROJ-A' ? f.financeApplication : null,
    quotes: projectId === 'PROJ-A' ? f.quotes : [],
    roadmap: f.roadmap,
    landlord: projectId === 'PROJ-A' ? f.landlordProposal : null,
    observations: projectId === 'PROJ-C' ? f.monitoring : [],
    diagnoses: projectId === 'PROJ-C' ? f.diagnosisEvents : [],
    expansions: projectId === 'PROJ-C' ? f.expansionCases : [],
    weatherStress:
      projectId === 'PROJ-C'
        ? f.scenarioResults.find((r) => r.scenarioId === 'P-LOAN-WORST')
        : null,
    review: projectId === 'PROJ-C' ? f.expansionReview : null,
    settings: f.monitoringSettings,
    templates: f.reportTemplates.filter((t) => t.scope !== 'REGIONAL'),
    alternatives:
      projectId === 'PROJ-A'
        ? f.scenarioResults.filter((s) =>
            ['P-PPA', 'P-LOAN-150', 'P-QUOTE-B', 'P-LOAN-WORST'].includes(
              s.scenarioId,
            ),
          )
        : [],
    commissioningDate: f.siteContext['SITE-C'].commissioningDate,
  };
}
export type P04Context = ReturnType<typeof getP04Context>;

export function getSnapshot(projectId: string, snapshotId: string, role: Role) {
  const snapshot = getP04Context(projectId, role).snapshots.find(
    (s) => s.id === snapshotId,
  );
  if (!snapshot) throw new Error('Snapshot does not belong to this project.');
  return snapshot;
}
