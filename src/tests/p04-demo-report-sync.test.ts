import { beforeEach, afterEach, expect, it, vi } from 'vitest';
import { resetDemo } from '@/stores/reset';
import { mockAdapter } from '@/services';
import { runAdoptionFastTrack } from '@/services/p04/demoFastTrack';
import { reportReadiness } from '@/services/p04/reportReadiness';
import { makeReport, reportSources, reportTemplates, defaultReportSource } from '@/services/p04/reports';
import { getP04Context } from '@/services/p04/canonical';
import { reportAvailability } from '@/services/p04/reportAvailability';
import { useWorkflow, workflowKey } from '@/features/p04/workflow';
import { useJourneys } from '@/services/p04/journeys';
import { exportReport, printReport, reportHtml } from '@/features/p04/exportDocument';
import { useReportHistory, historicalReport } from '@/features/p04/reportHistory';
import { fastTrackSource, manuallyApprove } from './p04-fast-track.helpers';
import { p04Integration, identityFor } from '@/services/p04/integration';
import { answerQuestion } from '@/features/p04/copilotIntents';
import { resolveCopilotContext } from '@/features/p04/copilotContext';
import { currentObservations } from '@/domain/monitoring/diagnosis';

beforeEach(() => { resetDemo(); mockAdapter.setLatency(0); });
afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); });

it.each(reportTemplates)('individually resolves, previews and exports $title after one confirmation', async (template) => {
  const { source } = await fastTrackSource(); manuallyApprove(source);
  const result = await runAdoptionFastTrack(source, true, { includeOperationalMonitoring: true });
  expect(result.status).toBe('COMPLETED');
  expect(result.reportSummary).toMatchObject({ ready: 7, pending: 0, notApplicable: 1 });
  const workflow = useWorkflow.getState().overlays[workflowKey(source.projectId, source.snapshotId)];
  const context = getP04Context(source.projectId, 'BUSINESS', source.snapshotId);
  const availability = reportAvailability(template.id, { projectId: source.projectId, role: 'BUSINESS', sourceId: source.snapshotId, source: reportSources(source.projectId, 'BUSINESS').find((entry) => entry.id === source.snapshotId), context, workflow, ...useJourneys.getState() });
  if (template.id === 'LANDLORD') {
    expect(availability.state).toBe('Not applicable'); expect(availability.facts?.length).toBeGreaterThan(0);
    expect(useJourneys.getState().proposals).toHaveLength(0); return;
  }
  expect(availability.state).toBe('Ready');
  const dto = availability.report!;
  expect(dto).toMatchObject({ sourceId: source.snapshotId, projectId: source.projectId, scenarioId: source.scenarioId, revision: source.revision });
  expect(reportHtml(dto)).toContain(template.title);
  const blobs: Blob[] = [];
  Object.defineProperty(URL, 'createObjectURL', { configurable: true, value: vi.fn((blob: Blob) => { blobs.push(blob); return 'blob:report'; }) });
  Object.defineProperty(URL, 'revokeObjectURL', { configurable: true, value: vi.fn() });
  const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
  exportReport(dto, 'html'); exportReport(dto, 'json');
  expect(click).toHaveBeenCalledTimes(2);
  expect(blobs.map((blob) => blob.type)).toEqual(['text/html;charset=utf-8', 'application/json']);
  const contents = await Promise.all(blobs.map((blob) => new Promise<string>((resolve) => { const reader = new FileReader(); reader.onload = () => resolve(String(reader.result)); reader.readAsText(blob); })));
  expect(contents[0]).toContain(source.snapshotId); expect(JSON.parse(contents[1])).toEqual(dto);
  const preview = { onload: null as null | (() => void), focus: vi.fn(), print: vi.fn() };
  vi.spyOn(window, 'open').mockReturnValue(preview as unknown as Window);
  printReport(dto); preview.onload!(); expect(preview.print).toHaveBeenCalledOnce();
  useReportHistory.getState().record(dto, 'html');
  expect(historicalReport(useReportHistory.getState().records[0], 'BUSINESS')).toEqual(dto);
  if (template.id === 'RFQ') expect(dto.workflowRecordId).toBe(useJourneys.getState().rfqs[0].id);
  if (template.id === 'FINANCE') expect(dto.workflowRecordId).toBe(context.finance!.id);
  if (template.id === 'ESG') { expect(dto.milestones?.filter((entry) => entry.status === 'COMPLETED').length).toBeGreaterThanOrEqual(7); expect(contents[0]).toContain('Implementation:'); }
  if (template.id === 'MONITOR') { expect(dto.observations).toHaveLength(4); expect(workflow.demoOperationalReview?.source).toEqual(source); }
});

it('provides all eight reports for rented property using an actual matching consent record', async () => {
  const { source } = await fastTrackSource({ rented: true }); manuallyApprove(source);
  const result = await runAdoptionFastTrack(source, true, { includeOperationalMonitoring: true });
  expect(result.reportSummary).toMatchObject({ ready: 8, pending: 0, notApplicable: 0 });
  const proposal = useJourneys.getState().proposals[0];
  expect(proposal).toMatchObject({ projectId: source.projectId, scenarioVersion: source.snapshotId, scenarioId: source.scenarioId });
  const dto = makeReport(source.projectId, source.snapshotId, 'LANDLORD', 'BUSINESS');
  expect(dto.workflowRecordId).toBe(proposal.id); expect(reportHtml(dto)).toContain('Property consent');
});

it.each(['CASH', 'PPA'] as const)('does not fabricate loan or landlord approvals for owned %s', async (model) => {
  const { source } = await fastTrackSource({ model }); manuallyApprove(source);
  const result = await runAdoptionFastTrack(source, true, { includeOperationalMonitoring: true });
  // The PPA producer uses a different forecast, so its monitoring needs matching readings.
  expect(result.reportSummary).toMatchObject({ ready: model === 'PPA' ? 5 : 6, pending: model === 'PPA' ? 1 : 0, notApplicable: 2 });
  expect(useJourneys.getState().proposals).toHaveLength(0);
  expect(() => makeReport(source.projectId, source.snapshotId, 'FINANCE', 'BUSINESS')).toThrow();
});

it('keeps outcome pending for an incompatible installed size without overwriting installation', async () => {
  const { source } = await fastTrackSource({ capacity: 150 }); manuallyApprove(source);
  const result = await runAdoptionFastTrack(source, true, { includeOperationalMonitoring: true });
  expect(result).toMatchObject({ status: 'COMPLETED', operationalOutcome: 'INCOMPATIBLE', reportSummary: { ready: 6, pending: 1, notApplicable: 1 } });
  expect(useWorkflow.getState().overlays[workflowKey(source.projectId, source.snapshotId)].importedObservations).toBeUndefined();
});

it('rejects mismatched observation records and defaults to the installed version over a new unapproved preference', async () => {
  const { source } = await fastTrackSource(); manuallyApprove(source);
  await runAdoptionFastTrack(source, true, { includeOperationalMonitoring: true });
  const o = useWorkflow.getState().overlays[workflowKey(source.projectId, source.snapshotId)];
  const invalid = structuredClone(o); invalid.importedObservations![0].siteId = 'WRONG-SITE';
  expect(() => makeReport(source.projectId, source.snapshotId, 'MONITOR', 'BUSINESS', invalid)).toThrow(/mismatched/);
  const { source: next } = await fastTrackSource({ capacity: 150 });
  expect(defaultReportSource(reportSources(source.projectId, 'BUSINESS'), next.snapshotId, useWorkflow.getState().overlays)).toBe(source.snapshotId);
  expect(reportReadiness(source)).toMatchObject({ ready: 7, pending: 0, notApplicable: 1 });
});

it('classifies procurement reports from an explicit supported producer mock without manufacturing installations', async () => {
  const { input } = await fastTrackSource({ model: 'PROCUREMENT', selected: false });
  const supplied = structuredClone(input);
  supplied.saved.id += '-SUPPORTED-PRODUCER-MOCK';
  supplied.saved.result = { ...supplied.saved.result, screening: 'ELIGIBLE', readyToCommit: true, blockers: [], ruleChecks: [], calculationVersion: 'MOCK-VERIFIED-PROCUREMENT-PRODUCER' };
  supplied.policyBlockers = [];
  p04Integration.provideInput(supplied);
  const source = identityFor(supplied.project.id, supplied.saved.id);
  p04Integration.selectPreferred(source, 'Explicit producer mock selection'); manuallyApprove(source);
  const result = await runAdoptionFastTrack(source, true, { includeOperationalMonitoring: true });
  expect(result).toMatchObject({ status: 'COMPLETED', operationalOutcome: 'NOT_APPLICABLE', reportSummary: { ready: 3, pending: 0, notApplicable: 5 } });
  expect(useJourneys.getState().rfqs).toHaveLength(0);
  const o = useWorkflow.getState().overlays[workflowKey(source.projectId, source.snapshotId)];
  expect(o.installationEvidence).toBeUndefined(); expect(o.commissioningEvidence).toBeUndefined(); expect(o.importedObservations).toBeUndefined();
});

it('keeps Copilot, monitoring and outcome reporting on the same exact-version business records', async () => {
  const { source } = await fastTrackSource(); manuallyApprove(source);
  await runAdoptionFastTrack(source, true, { includeOperationalMonitoring: true });
  const c = getP04Context(source.projectId, 'BUSINESS', source.snapshotId);
  const o = useWorkflow.getState().overlays[workflowKey(source.projectId, source.snapshotId)];
  const records = currentObservations(c, o);
  const route = `/app/projects/${source.projectId}/monitor`;
  const context = resolveCopilotContext(route, `?snapshot=${source.snapshotId}&period=${records[2].id}`, c, o);
  const reply = answerQuestion('Why did generation fall?', c, o, context);
  expect(context.scenarioVersion).toBe(source.snapshotId);
  expect(reply.answer).toContain(records[2].periodStart.slice(0, 7));
  expect(reply.answer).toContain('17,000');
  expect(answerQuestion('Installation status', c, o, context).answer).toContain('operational demo records are available');
  const dto = makeReport(source.projectId, source.snapshotId, 'MONITOR', 'BUSINESS', o);
  expect(dto.observations?.map((record) => record.actual)).toEqual(records.map((record) => record.actualKwh));
});
