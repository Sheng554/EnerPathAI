import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { History } from 'lucide-react';
import {
  reportSources,
  reportTemplates,
  defaultReportSource,
  type TemplateId,
} from '@/services/p04/reports';
import { Button } from '@/components/ui/Button';
import { Drawer } from './Drawer';
import { useReportHistory, historicalReport } from './reportHistory';
import { useJourneys } from '@/services/p04/journeys';
import { date } from './ui';
import { ReportExport } from './ReportExport';
import { ReportVisuals, reportIcons } from './ReportVisuals';
import './reports.css';
import { useP04, Header, inputClass } from './ui';
import { scenarioName } from './presentation';
import { reportAvailability } from '@/services/p04/reportAvailability';
import {
  ReportAvailabilityIcon,
  ReportAvailabilityEmpty,
} from './ReportAvailability';
import { useWorkflow, workflowKey } from './workflow';
import { getP04Context } from '@/services/p04/canonical';
export default function ReportsPage() {
  const w = useP04(),
    [params, setParams] = useSearchParams();
  const rawTemplate = params.get('template');
  const template: TemplateId = reportTemplates.some((t) => t.id === rawTemplate)
    ? (rawTemplate as TemplateId)
    : 'BRIEF';
  const setTemplate = (value: TemplateId) =>
    setParams((previous) => {
      previous.set('template', value);
      previous.delete('report');
      previous.delete('record');
      return previous;
    });
  const [historyOpen, setHistoryOpen] = useState(false);
  const proposals = useJourneys((s) => s.proposals).filter(
    (p) => p.projectId === w.project.id,
  );
  const rfqs = useJourneys((s) => s.rfqs).filter(
    (r) => r.projectId === w.project.id,
  );
  const history = useReportHistory((s) => s.records).filter(
    (r) => r.projectId === w.project.id,
  );
  const workflows = useWorkflow((state) => state.overlays);
  const sources = reportSources(w.project.id, w.role),
    sourceId =
      params.get('snapshot') ??
      defaultReportSource(sources, w.snapshotId, workflows);
  const source = sources.find((entry) => entry.id === sourceId);
  const storedWorkflow = workflows[workflowKey(w.project.id, sourceId)];
  const reportContext = getP04Context(w.project.id, w.role, sourceId || undefined);
  const reportWorkflow =
    storedWorkflow ?? (w.snapshotId === sourceId ? w.o : undefined);
  const availabilities = Object.fromEntries(
    reportTemplates.map((report) => [
      report.id,
      reportAvailability(report.id, {
        projectId: w.project.id,
        role: w.role,
        source,
        sourceId,
        context: reportContext,
        workflow: reportWorkflow,
        proposals,
        rfqs,
        recordId:
          report.id === template
            ? (params.get('record') ?? undefined)
            : undefined,
        observationMode:
          params.get('observations') === 'CORRECTED'
            ? 'CORRECTED'
            : 'CANONICAL',
      }),
    ]),
  );
  const historic = history.find(
    (h) =>
      h.id === params.get('report') &&
      h.sourceId === sourceId &&
      h.template === template,
  );
  let availability = availabilities[template];
  let dto = availability.report;
  let historyUnavailable = false;
  if (params.get('report')) {
    try {
      if (!historic)
        throw new Error(
          'Historical report selection does not match this saved version.',
        );
      dto = historicalReport(historic, w.role);
      availability = { ...availability, state: 'Ready', report: dto };
      availabilities[template] = availability;
    } catch {
      dto = undefined;
      historyUnavailable = true;
      availability = {
        ...availability,
        state: 'Update required',
        title: 'Review the saved export',
        description:
          'The original export cannot be verified for this selection. Generate a current report from the selected version.',
        prerequisites: [],
      };
      availabilities[template] = availability;
    }
  }
  const matchingRecords = (template === 'LANDLORD' ? proposals : rfqs).filter(
    (record) =>
      record.projectId === w.project.id &&
      record.scenarioVersion === sourceId &&
      record.scenarioId === source?.scenarioId,
  );
  return (
    <div className="report-workspace">
      <Header
        w={w}
        title="Report Centre"
        contextScenario={dto?.scenarioId ?? source?.scenarioId}
        contextVersion={sourceId}
        description=""
        actions={
          <div className="report-header-actions no-print">
            <label className="report-version">
              Report version
              <select
                value={sourceId}
                className={inputClass}
                onChange={(e) =>
                  setParams((p) => {
                    p.set('snapshot', e.target.value);
                    p.delete('report');
                    p.delete('record');
                    return p;
                  })
                }
              >
                {!sources.some((s) => s.id === sourceId) && (
                  <option value={sourceId}>
                    {sourceId ? 'Selected plan unavailable' : 'No saved plan'}
                  </option>
                )}
                {sources.map((s) => (
                  <option key={s.id} value={s.id}>
                    {scenarioName(s.scenarioId)} · revision {s.revision}
                  </option>
                ))}
              </select>
            </label>
            <Button size="sm" onClick={() => setHistoryOpen(true)}>
              <History size={15} />
              Report history ({history.length})
            </Button>
            {dto && (
              <ReportExport
                dto={dto}
                onExport={(format) =>
                  useReportHistory.getState().record(dto, format)
                }
              />
            )}
          </div>
        }
      />
      <nav className="report-selector no-print" aria-label="Report types">
        {reportTemplates.map((t) => {
          const Icon = reportIcons[t.id];
          const status = availabilities[t.id].state;
          return (
            <button
              key={t.id}
              type="button"
              aria-current={template === t.id ? 'page' : undefined}
              aria-label={`${t.title}: ${status}`}
              title={`${t.title} — ${status}`}
              onClick={() => setTemplate(t.id)}
            >
              <Icon size={16} />
              <span>{t.title}</span>
              <ReportAvailabilityIcon state={status} />
            </button>
          );
        })}
      </nav>
      <div className="report-content">
        <div className="report-record-controls">
          {!historic &&
            matchingRecords.length > 0 &&
            availability.state !== 'Not applicable' &&
            (template === 'LANDLORD' || template === 'RFQ') && (
              <label className="no-print block text-sm font-medium">
                Workflow record
                <select
                  disabled={!!historic}
                  className={`${inputClass} mt-2`}
                  value={params.get('record') ?? ''}
                  onChange={(e) =>
                    setParams((p) => {
                      p.set('record', e.target.value);
                      p.delete('report');
                      return p;
                    })
                  }
                >
                  <option value="">Latest matching record</option>
                  {matchingRecords.map((r, index) => (
                    <option key={r.id} value={r.id}>
                      Request {index + 1}
                    </option>
                  ))}
                </select>
              </label>
            )}
          {template === 'MONITOR' && dto && (
            <label className="no-print block text-sm font-medium">
              Observation version
              <select
                disabled={!!historic}
                className={`${inputClass} mt-2`}
                value={params.get('observations') ?? 'CANONICAL'}
                onChange={(e) =>
                  setParams((p) => {
                    p.set('observations', e.target.value);
                    p.delete('report');
                    return p;
                  })
                }
              >
                <option value="CANONICAL">Original energy records</option>
                <option value="CORRECTED">Corrected energy records</option>
              </select>
            </label>
          )}
        </div>
        {!dto ? (
          <ReportAvailabilityEmpty
            availability={availability}
            template={template}
            onGenerate={
              historyUnavailable
                ? () =>
                    setParams((previous) => {
                      previous.delete('report');
                      previous.delete('record');
                      return previous;
                    })
                : undefined
            }
          />
        ) : (
          <article data-tour="report" className="report-preview" aria-label={dto.title}>
            {historic && (
              <p className="report-history-note">
                Saved export · {date(historic.createdAt)} MYT
              </p>
            )}
            <ReportVisuals
              dto={dto}
              snapshot={reportContext.snapshots.find(
                (snapshot) => snapshot.id === dto.sourceId,
              )}
              workflow={
                !historic && reportWorkflow?.preferredSelection
                  ? reportWorkflow
                  : undefined
              }
            />
            <details className="report-supporting report-limitations">
              <summary>Assumptions & limitations</summary>
              <ul>
                {dto.limitations
                  .filter((l) => !/synthetic frontend prototype/i.test(l))
                  .map((l) => (
                    <li key={l}>{l}</li>
                  ))}
              </ul>
            </details>
          </article>
        )}
      </div>
      <Drawer
        open={historyOpen}
        onClose={() => setHistoryOpen(false)}
        title="Report history"
      >
        <ul className="space-y-3">
          {history.map((h) => (
            <li
              key={h.id}
              className="rounded-md border border-border p-4 text-sm"
            >
              <strong>
                {reportTemplates.find((t) => t.id === h.template)?.title ??
                  'Report'}
              </strong>
              <p className="my-2 text-xs text-muted">
                {date(h.createdAt)} MYT · {h.format} · {h.recipient}
              </p>
              <Button
                size="sm"
                onClick={() => {
                  setParams((p) => {
                    p.set('snapshot', h.sourceId);
                    p.set('template', h.template);
                    p.set('report', h.id);
                    p.delete('record');
                    if (h.content?.workflowRecordId)
                      p.set('record', h.content.workflowRecordId);
                    p.set(
                      'observations',
                      h.content?.observationVersion &&
                        h.content.observationVersion !== w.c.version
                        ? 'CORRECTED'
                        : 'CANONICAL',
                    );
                    return p;
                  });
                  setHistoryOpen(false);
                }}
              >
                Open saved report
              </Button>
            </li>
          ))}
        </ul>
        {!history.length && (
          <p className="text-sm text-muted">
            No exports recorded for this project.
          </p>
        )}
      </Drawer>
    </div>
  );
}
