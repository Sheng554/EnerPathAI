import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { FileText } from 'lucide-react';
import { Card, CardBody, CardHeader } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { EmptyState } from '@/components/feedback/States';
import {
  reportSources,
  reportTemplates,
  makeReport,
  type TemplateId,
} from '@/services/p04/reports';
import { Button } from '@/components/ui/Button';
import { Drawer } from './Drawer';
import { useReportHistory, historicalReport } from './reportHistory';
import { useJourneys } from '@/services/p04/journeys';
import { date } from './ui';
import { ReportExport } from './ReportExport';
import { ReportCharts } from './ReportCharts';
import { useP04, Header, inputClass, num, rm } from './ui';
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
      if (value === 'LANDLORD') previous.set('snapshot', 'DEMO-P04-P-PPA-r1');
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
  const sources = reportSources(w.project.id, w.role),
    sourceId = params.get('snapshot') ?? sources[0]?.id ?? '';
  const historic = history.find(
    (h) =>
      h.id === params.get('report') &&
      h.sourceId === sourceId &&
      h.template === template,
  );
  let dto,
    error = '';
  try {
    if (params.get('report') && !historic)
      throw new Error(
        'Historical export does not match this project, template and source. Open a matching entry from Report history.',
      );
    dto = historic
      ? historicalReport(historic, w.role)
      : makeReport(w.project.id, sourceId, template, w.role, w.o, {
          proposalId: params.get('record') ?? undefined,
          rfqId: params.get('record') ?? undefined,
          observationMode:
            params.get('observations') === 'CORRECTED'
              ? 'CORRECTED'
              : 'CANONICAL',
        });
  } catch (e) {
    error = (e as Error).message;
  }
  return (
    <div className="space-y-5">
      <Header
        w={w}
        title="Report Centre"
        contextScenario={dto?.scenarioId}
        contextVersion={sourceId}
        description=""
        actions={
          <Button size="sm" onClick={() => setHistoryOpen(true)}>
            Report history ({history.length})
          </Button>
        }
      />
      <div className="grid items-start gap-5 lg:grid-cols-[260px_minmax(0,1fr)]">
        <label className="no-print block text-sm font-medium lg:hidden">
          Report template
          <select
            className={`${inputClass} mt-2`}
            value={template}
            onChange={(e) => setTemplate(e.target.value as TemplateId)}
          >
            {reportTemplates.map((t) => (
              <option key={t.id} value={t.id}>
                {t.title}
              </option>
            ))}
          </select>
        </label>
        <Card className="no-print hidden lg:block">
          <CardHeader title="Report template" />
          <CardBody>
            <nav className="space-y-1" aria-label="Report templates">
              {reportTemplates.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTemplate(t.id)}
                  aria-current={template === t.id ? 'true' : undefined}
                  className={`flex w-full items-center gap-2 rounded-md px-3 py-2.5 text-left text-sm ${template === t.id ? 'bg-accent-soft font-semibold text-accent-strong' : 'hover:bg-surface-sunken'}`}
                >
                  <FileText size={15} />
                  {t.title}
                </button>
              ))}
            </nav>
          </CardBody>
        </Card>
        <div className="space-y-4">
          <label className="no-print block text-sm font-medium">
            Exact source version
            <select
              value={sourceId}
              className={`${inputClass} mt-2`}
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
                <option value={sourceId}>{sourceId || 'No version'}</option>
              )}
              {sources.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.id} · {s.scenarioId} r{s.revision}
                </option>
              ))}
            </select>
          </label>
          {(template === 'LANDLORD' || template === 'RFQ') && (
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
                {(template === 'LANDLORD'
                  ? proposals.filter((p) => p.scenarioVersion === sourceId)
                  : rfqs.filter((r) => r.scenarioVersion === sourceId)
                ).map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.id}
                  </option>
                ))}
              </select>
            </label>
          )}
          {template === 'MONITOR' && (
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
                <option value="CANONICAL">Original canonical readings</option>
                <option value="CORRECTED">Current correction overlay</option>
              </select>
            </label>
          )}
          {!dto ? (
            <EmptyState title="Report unavailable" body={error} />
          ) : (
            <Card>
              <CardHeader
                title={dto.title}
                subtitle={`${dto.projectId} · ${dto.scenarioId} · ${dto.sourceId}`}
                actions={
                  <ReportExport
                    dto={dto}
                    onExport={(format) =>
                      useReportHistory.getState().record(dto, format)
                    }
                  />
                }
              />
              <CardBody>
                {historic && (
                  <p className="mb-4 text-xs text-muted">
                    Historical export {historic.id} · {date(historic.createdAt)}{' '}
                    MYT · original source and recorded workflow state
                  </p>
                )}
                <div className="mb-5 flex flex-wrap gap-2">
                  <Badge>{dto.status}</Badge>
                  <Badge>{dto.recipient}</Badge>
                </div>
                {dto.workflowRecordId && (
                  <p className="mb-4 text-xs text-muted">
                    Workflow record: {dto.workflowRecordId}
                  </p>
                )}
                <dl className="divide-y divide-border">
                  {Object.entries(dto.fields).map(([label, value]) => (
                    <div
                      className="grid gap-2 py-3 text-sm sm:grid-cols-[1.2fr_1fr]"
                      key={label}
                    >
                      <dt className="text-muted">{label}</dt>
                      <dd className="font-medium">
                        {typeof value === 'number'
                          ? label.includes('MYR')
                            ? rm(value)
                            : num(value, 2)
                          : (value ?? 'N/A')}
                      </dd>
                    </div>
                  ))}
                </dl>
                <ReportCharts dto={dto} />
                <details className="mt-5">
                  <summary className="cursor-pointer text-sm">
                    Versions, assumptions & limitations
                  </summary>
                  <p className="mt-3 text-xs text-muted">
                    {dto.calculationVersion} · {dto.assumptionSet} ·{' '}
                    {dto.policyVersions.join(', ')} · {dto.tariffVersion} · data{' '}
                    {dto.dataDate}
                  </p>
                  <ul className="mt-3 space-y-2 text-xs text-muted">
                    {dto.limitations.map((l) => (
                      <li key={l}>{l}</li>
                    ))}
                  </ul>
                </details>
              </CardBody>
            </Card>
          )}
        </div>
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
                {h.template} · {h.sourceId}
              </strong>
              <p className="my-2 text-xs text-muted">
                {date(h.createdAt)} MYT · {h.format} · {h.recipient} ·
                fingerprint {h.fingerprint}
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
                Open exact source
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
