/**
 * Overview (FR-002/010): portfolio KPIs with evidence, action inbox,
 * recent events and the installed project's predicted-vs-actual mini chart.
 * Predicted (model) and actual (metered, simulated) are never merged.
 */
import { useMemo, useSyncExternalStore } from 'react';
import { useNavigate } from 'react-router-dom';
import { Activity, ArrowRight, Bell, CheckCheck, ClipboardList, FolderKanban, Map, ShieldAlert } from 'lucide-react';
import { useAsync } from '@/hooks/useAsync';
import { services } from '@/services';
import { useProjects } from '@/stores/projects';
import { recentEvents, subscribe } from '@/stores/events';
import { useAssessment } from '@/stores/assessment';
import { useFormat, useT } from '@/i18n';
import { Card, CardBody, CardHeader, PageHeader } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button, ButtonLink } from '@/components/ui/Button';
import { MetricCard } from '@/components/evidence/MetricCard';
import { ChartWithTable } from '@/components/evidence/ChartWithTable';
import { EmptyState, ErrorState, LoadingBlock } from '@/components/feedback/States';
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
      if (!d) items.push({ id: `start-${p.id}`, title: `Start assessment · ${p.id}`, body: p.name, to: `/app/projects/${p.id}/assessment`, projectId: p.id });
      else if (!d.completedSteps.includes('review'))
        items.push({ id: `continue-${p.id}`, title: `Continue assessment · ${p.id}`, body: `${d.completedSteps.length} of 7 steps complete`, to: `/app/projects/${p.id}/assessment`, projectId: p.id });
      if (p.blockerCount > 0) items.push({ id: `blk-${p.id}`, title: `${p.blockerCount} blocker(s) · ${p.id}`, body: 'Review evidence gaps before pathway decisions.', to: `/app/projects/${p.id}/assessment/review`, projectId: p.id });
    }
    return items.filter((i) => !read.includes(i.id));
  }, [projects, drafts, read]);

  return (
    <div>
      <PageHeader
        eyebrow={t('nav.overview')}
        title="Good to see you"
        description="Your demo portfolio, open actions and what changed recently."
        actions={
          <>
            <ButtonLink to="/app/explore" icon={<Map size={15} />}>
              {t('nav.explore')}
            </ButtonLink>
            <ButtonLink to="/app/projects" variant="primary" icon={<FolderKanban size={15} />}>
              {t('nav.projects')}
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
          <MetricCard label="Active projects" value={f.number(totals.count)} icon={<FolderKanban size={15} />} footnote={`${totals.future} future development`} />
          <MetricCard label="Evidence items" value={f.number(totals.evidence)} icon={<CheckCheck size={15} />} evidence={{ quality: 'ASSUMED', origin: 'DEMO', sourceLabel: 'Canonical fixture counts (synthetic)' }} />
          <MetricCard label="Open blockers" value={f.number(totals.blockers)} icon={<ShieldAlert size={15} />} evidence={{ quality: 'ASSUMED', origin: 'DEMO', sourceLabel: 'Canonical fixture blockers (synthetic)' }} />
          <MetricCard label="Open actions" value={f.number(inbox.length)} icon={<Bell size={15} />} footnote="From assessment progress" />
        </div>
      )}

      <div className="mt-5 grid gap-5 lg:grid-cols-[1.4fr_1fr]">
        <Card>
          <CardHeader title="Projects" subtitle="Canonical demo projects and your drafts" actions={<ButtonLink to="/app/projects" size="sm" variant="ghost">View all</ButtonLink>} />
          <CardBody className="p-0">
            {projects.length === 0 && status === 'success' ? (
              <div className="p-5">
                <EmptyState title="No projects" body="Use the demo launcher or draw a site on the map." action={<ButtonLink to="/demo" variant="primary">Open demo launcher</ButtonLink>} />
              </div>
            ) : (
              <ul className="divide-y divide-border">
                {projects.slice(0, 6).map((p) => (
                  <li key={p.id}>
                    <button
                      type="button"
                      className="flex w-full items-center gap-3 px-5 py-3 text-left hover:bg-surface-sunken"
                      onClick={() => {
                        setActive(p.id);
                        navigate(p.status === 'SIMULATED_INSTALLED' ? `/app/projects/${p.id}/monitor` : `/app/projects/${p.id}/assessment`);
                      }}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-[13px] font-semibold text-ink">{p.name}</div>
                        <div className="text-xs text-subtle">
                          {p.id} · {p.siteLabel}
                        </div>
                      </div>
                      <Badge tone={p.mode === 'FUTURE' ? 'info' : 'accent'}>{t(`mode.${p.mode}` as const)}</Badge>
                      <Badge>{p.lifecycleStage}</Badge>
                      <ArrowRight size={15} className="text-subtle" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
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
                  <li key={i.id} className="flex items-start gap-3 px-5 py-3">
                    <ClipboardList size={16} className="mt-0.5 text-accent-strong" />
                    <div className="min-w-0 flex-1">
                      <div className="text-[13px] font-medium text-ink">{i.title}</div>
                      <div className="text-xs text-muted">{i.body}</div>
                    </div>
                    <Button size="sm" variant="ghost" onClick={() => (setActive(i.projectId), navigate(i.to))}>
                      Open
                    </Button>
                    <Button size="sm" variant="ghost" aria-label={`Dismiss ${i.title}`} onClick={() => markRead(i.id)}>
                      ✕
                    </Button>
                  </li>
                ))}
              </ul>
            )}
          </CardBody>
        </Card>
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-[1.4fr_1fr]">
        <Card>
          <CardHeader title="PROJ-C · predicted vs actual (simulated)" subtitle="Weather-adjusted baseline and simulated metered actuals, shown side by side — never blended." />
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
                  caption="Synthetic monitoring data from the canonical fixture. P04 owns the full Energy Monitor."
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
                        {'projectId' in e.event ? e.event.projectId : ''}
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
