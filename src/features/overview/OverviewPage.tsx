/**
 * Overview (FR-002/010): portfolio KPIs with evidence, action inbox,
 * recent events and the installed project's predicted-vs-actual mini chart.
 * Predicted (model) and actual (metered, simulated) are never merged.
 */
import { useMemo, useSyncExternalStore } from 'react';
import { useNavigate } from 'react-router-dom';
import { Activity, ArrowRight, Bell, CheckCheck, ClipboardList, Factory, Map, ShieldAlert, X } from 'lucide-react';
import { ENTERPRISE, STATE_LABEL } from '@/domain/enterprise/factories';
import { useFactories } from '@/features/enterprise/useFactories';
import { useGis } from '@/stores/gis';
import { useAsync } from '@/hooks/useAsync';
import { services } from '@/services';
import { useProjects } from '@/stores/projects';
import { recentEvents, subscribe } from '@/stores/events';
import { useAssessment } from '@/stores/assessment';
import { useFormat, useT } from '@/i18n';
import { Card, CardBody, CardHeader, PageHeader } from '@/components/ui/Card';
import { ButtonLink } from '@/components/ui/Button';
import { MetricCard } from '@/components/evidence/MetricCard';
import { ChartWithTable } from '@/components/evidence/ChartWithTable';
import { ErrorState, LoadingBlock } from '@/components/feedback/States';
import { useProjectList } from '@/features/projects/useProjectList';

function useEventLog() {
  return useSyncExternalStore(
    (cb) => subscribe(cb),
    () => recentEvents()[0]?.at ?? '',
  );
}

export default function OverviewPage() {
  const t = useT();
  const f = useFormat();
  const navigate = useNavigate();
  const { projects, status, error, reload } = useProjectList();
  const setActive = useProjects((s) => s.setActive);
  const factories = useFactories();
  const selectFactory = useGis((s) => s.selectFactory);
  const read = useProjects((s) => s.readNotificationIds);
  const markRead = useProjects((s) => s.markRead);
  const drafts = useAssessment((s) => s.drafts);
  useEventLog();
  const events = recentEvents().slice(0, 6);
  const obs = useAsync((_s) => services.getObservationSummary('PROJ-C'), []);

  const totals = useMemo(
    () => ({
      count: projects.length,
      evidence: projects.reduce((s, p) => s + p.evidenceCount, 0),
      blockers: projects.reduce((s, p) => s + p.blockerCount, 0),
      future: projects.filter((p) => p.mode === 'FUTURE').length,
    }),
    [projects],
  );

  const inbox = useMemo(() => {
    const items: { id: string; title: string; body: string; to: string; projectId: string }[] = [];
    for (const p of projects) {
      const d = drafts[p.id];
      if (p.status === 'SIMULATED_INSTALLED') continue;
      if (!d) items.push({ id: `start-${p.id}`, title: `Start assessment`, body: p.name, to: `/app/projects/${p.id}/assessment`, projectId: p.id });
      else if (!d.completedSteps.includes('review'))
        items.push({ id: `continue-${p.id}`, title: `Continue assessment`, body: `${p.name} · ${d.completedSteps.length} of 7 steps complete`, to: `/app/projects/${p.id}/assessment`, projectId: p.id });
      if (p.blockerCount > 0) items.push({ id: `blk-${p.id}`, title: `Resolve ${p.blockerCount} blocker${p.blockerCount === 1 ? '' : 's'}`, body: p.name, to: `/app/projects/${p.id}/assessment/review`, projectId: p.id });
    }
    return items.filter((i) => !read.includes(i.id));
  }, [projects, drafts, read]);

  return (
    <div>
      <PageHeader
        eyebrow={t('nav.overview')}
        title="Good to see you"
        description={`${ENTERPRISE.name} (demo enterprise): factories, open actions and what changed recently.`}
        actions={
          <>
            <ButtonLink to="/app/explore" variant="primary" icon={<Map size={15} />}>
              {t('nav.factoryMap')}
            </ButtonLink>
          </>
        }
      />

      {status === 'error' && error ? (
        <ErrorState error={error} onRetry={reload} />
      ) : status === 'loading' ? (
        <LoadingBlock rows={3} />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <MetricCard label="Factories" value={f.number(factories.length)} icon={<Factory size={15} />} footnote={`${factories.filter((x) => x.state === 'PLANNED').length} planned`} />
          <MetricCard label="Evidence items" value={f.number(totals.evidence)} icon={<CheckCheck size={15} />} evidence={{ quality: 'ASSUMED', origin: 'DEMO', sourceLabel: 'Synthetic sample data' }} />
          <MetricCard label="Open blockers" value={f.number(totals.blockers)} icon={<ShieldAlert size={15} />} evidence={{ quality: 'ASSUMED', origin: 'DEMO', sourceLabel: 'Synthetic sample data' }} />
          <MetricCard label="Open actions" value={f.number(inbox.length)} icon={<Bell size={15} />} footnote="From assessment progress" />
        </div>
      )}

      <div className="mt-5 grid gap-5 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <Card>
          <CardHeader title="Factories" subtitle={`${ENTERPRISE.name} · synthetic demo records`} actions={<ButtonLink to="/app/explore" size="sm" variant="ghost">Open map</ButtonLink>} />
          <CardBody className="p-0">
            <ul className="divide-y divide-border">
              {factories.map((fac) => (
                <li key={fac.id}>
                  <button
                    type="button"
                    className="flex w-full items-center gap-3 px-5 py-3 text-left hover:bg-surface-sunken"
                    onClick={() => {
                      selectFactory(fac.id, fac.featureIds[0] ?? null);
                      if (fac.projectId) setActive(fac.projectId);
                      navigate('/app/explore');
                    }}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-[13px] font-semibold text-ink">{fac.code}</div>
                      <div className="truncate text-xs text-subtle">{fac.name}</div>
                    </div>
                    <span className="hidden shrink-0 text-right text-xs text-muted sm:block">
                      {STATE_LABEL[fac.state]}
                      <span className="block text-[11px] text-subtle">{fac.lifecycle}</span>
                    </span>
                    <ArrowRight size={15} className="shrink-0 text-subtle" />
                  </button>
                </li>
              ))}
            </ul>
          </CardBody>
        </Card>
        <Card>
          <CardHeader title="Action inbox" subtitle="Reminders derived from your progress" />
          <CardBody className="p-0">
            {inbox.length === 0 ? (
              <p className="px-5 py-6 text-[13px] text-muted">You're all caught up.</p>
            ) : (
              <ul className="divide-y divide-border">
                {inbox.slice(0, 6).map((i) => (
                  <li key={i.id} className="group flex items-center gap-1 pr-2 hover:bg-surface-sunken">
                    <button type="button" className="flex min-w-0 flex-1 items-start gap-3 py-3 pl-5 text-left" onClick={() => (setActive(i.projectId), navigate(i.to))}>
                      <ClipboardList size={16} className="mt-0.5 shrink-0 text-accent-strong" aria-hidden="true" />
                      <span className="min-w-0 flex-1">
                        <span className="block text-[13px] font-medium text-ink">{i.title}</span>
                        <span className="block truncate text-xs text-muted">{i.body}</span>
                      </span>
                    </button>
                    <button
                      type="button"
                      aria-label={`Dismiss ${i.title}`}
                      onClick={() => markRead(i.id)}
                      className="grid h-7 w-7 shrink-0 place-items-center rounded-md text-subtle hover:bg-surface hover:text-ink"
                    >
                      <X size={14} aria-hidden="true" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </CardBody>
        </Card>
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <Card>
          <CardHeader title="Installed system performance" subtitle="Predicted (weather-adjusted) and actual output, shown side by side" />
          <CardBody>
            {obs.status === 'loading' && <LoadingBlock rows={2} />}
            {obs.status === 'error' && <ErrorState error={obs.error} onRetry={obs.reload} />}
            {obs.status === 'success' &&
              (obs.data.length ? (
                <ChartWithTable
                  title="Monthly energy"
                  unit="kWh"
                  categories={obs.data.map((o) => o.period)}
                  series={[
                    { key: 'pred', label: 'Weather-adjusted baseline (model)', color: '#9db4a3', values: obs.data.map((o) => o.weatherAdjustedKwh), kind: 'bar' },
                    { key: 'act', label: 'Actual (simulated meter)', color: '#2c7a14', values: obs.data.map((o) => o.actualKwh), kind: 'line' },
                  ]}
                  format={(v) => f.number(v)}
                  caption="Simulated monitoring data for the installed sample site."
                />
              ) : (
                <p className="text-[13px] text-muted">No monitoring data.</p>
              ))}
          </CardBody>
        </Card>
        <Card>
          <CardHeader title="Recent activity" subtitle="Cross-screen events this session" />
          <CardBody className="p-0">
            {events.length === 0 ? (
              <p className="px-5 py-6 text-[13px] text-muted">No activity yet in this session.</p>
            ) : (
              <ul className="divide-y divide-border">
                {events.map((e, i) => (
                  <li key={i} className="flex items-start gap-3 px-5 py-2.5 text-[13px]">
                    <Activity size={14} className="mt-0.5 text-accent-strong" />
                    <div className="min-w-0 flex-1">
                      <div className="font-medium text-ink">{e.event.type.replaceAll('_', ' ').toLowerCase()}</div>
                      <div className="truncate text-xs text-muted">
                        {'projectId' in e.event ? (projects.find((p) => 'projectId' in e.event && p.id === e.event.projectId)?.name ?? '') : ''}
                        {'field' in e.event ? ` · ${e.event.field}` : ''}
                      </div>
                    </div>
                    <time className="text-[11px] text-subtle">{new Date(e.at).toLocaleTimeString(f.locale)}</time>
                  </li>
                ))}
              </ul>
            )}
          </CardBody>
        </Card>
      </div>
    </div>
  );
}
