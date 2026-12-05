import { getP04Context } from './canonical';
import { reportSources, reportTemplates } from './reports';
import { reportAvailability } from './reportAvailability';
import { useWorkflow, workflowKey } from '@/features/p04/workflow';
import { useJourneys } from './journeys';
import type { P04Identity } from './contracts';
import type { ReportReadinessSummary } from './demoLifecycleTypes';

/** A projection of the eight real eligibility checks, never a report-unlock command. */
export function reportReadiness(source: P04Identity): ReportReadinessSummary {
  const context = getP04Context(source.projectId, 'BUSINESS', source.snapshotId);
  const saved = reportSources(source.projectId, 'BUSINESS').find((entry) => entry.id === source.snapshotId);
  const { proposals, rfqs } = useJourneys.getState();
  const workflow = useWorkflow.getState().overlays[workflowKey(source.projectId, source.snapshotId)];
  const reports = reportTemplates.map((template) => ({ id: template.id, title: template.title, state: reportAvailability(template.id, { projectId: source.projectId, role: 'BUSINESS', source: saved, sourceId: source.snapshotId, context, workflow, proposals, rfqs }).state }));
  return { reports, ready: reports.filter((entry) => entry.state === 'Ready').length, pending: reports.filter((entry) => entry.state === 'Pending' || entry.state === 'Update required').length, notApplicable: reports.filter((entry) => entry.state === 'Not applicable').length };
}
