import type { P04Context } from '@/services/p04/canonical';
import type { Overlay } from './workflow';
import type { Role } from '@/contracts/domain';
import { reportSources } from '@/services/p04/reports';
import { identityFor, requestRevision } from '@/services/p04/integration';
import {
  monitoringEvidenceVersion,
  demandGrowthEventId,
} from '@/domain/monitoring/diagnosis';
export interface CopilotContext {
  route: string;
  scenarioId: string;
  scenarioVersion: string;
  eventId?: string;
  observationId?: string;
}
export interface RevisionActionContext {
  projectId: string;
  parentId: string;
  eventId: string;
  evidenceVersion: string;
  route: string;
}
export function resolveCopilotContext(
  pathname: string,
  search: string,
  c: P04Context,
  o?: Overlay,
): CopilotContext {
  const params = new URLSearchParams(search),
    eventId = pathname.match(/\/monitor\/review\/([^/]+)$/)?.[1];
  const diagnosis = c.diagnoses.find((d) => d.id === eventId);
  const reportSource = pathname.endsWith('/reports')
    ? reportSources(c.project.id, 'BUSINESS').find(
        (s) => s.id === params.get('snapshot'),
      )
    : undefined;
  const observationId =
    diagnosis?.observationIds[0] ??
    params.get('observation') ??
    (params.get('period') !== 'ALL' ? params.get('period') : undefined) ??
    undefined;
  return {
    route: pathname + search,
    scenarioId: pathname.endsWith('/adoption')
      ? (o?.adoptionContext?.scenarioId ?? c.project.selectedScenarioId)
      : (reportSource?.scenarioId ?? c.project.selectedScenarioId),
    scenarioVersion: pathname.endsWith('/adoption')
      ? (o?.adoptionContext?.version ?? c.snapshots[0]?.id ?? 'UNSAVED')
      : (params.get('snapshot') ?? c.snapshots[0]?.id ?? 'UNSAVED'),
    eventId,
    observationId,
  };
}
export function applyCopilotRevision(
  o: Overlay,
  c: P04Context,
  action: RevisionActionContext,
  current: CopilotContext,
  role: Role,
  reason: string,
): Overlay {
  if (
    action.projectId !== c.project.id ||
    action.parentId !== c.snapshots[0]?.id ||
    action.eventId !== demandGrowthEventId ||
    action.evidenceVersion !== monitoringEvidenceVersion(o) ||
    action.route !== current.route
  )
    throw new Error(
      'Copilot context or evidence changed. Ask again before confirming.',
    );
  return requestRevision(
    o,
    identityFor(c.project.id, action.parentId),
    action.eventId,
    50,
    role,
    reason,
  );
}
