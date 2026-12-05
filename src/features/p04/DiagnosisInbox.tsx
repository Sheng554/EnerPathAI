import type { Observation } from '@/services/p04/canonical';
import { deviation, sustainedPairs } from '@/domain/monitoring/p04';
import { Card, CardHeader, CardBody } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { ButtonLink } from '@/components/ui/Button';
import { Action, num, type Workspace } from './ui';
import { AlertTriangle, CloudSun, Database, Activity } from 'lucide-react';
import {
  classifyObservation,
  demandGrowthEventId,
} from '@/domain/monitoring/diagnosis';
export function DiagnosisInbox({
  w,
  records,
}: {
  w: Workspace;
  records: Observation[];
}) {
  const coverage = w.o.alertSettings?.coverage ?? 90,
    threshold = w.o.alertSettings?.threshold ?? -10;
  const pairs = sustainedPairs(records, coverage, threshold);
  const priorities = { PERSISTENT_UNDERPERFORMANCE: 0, INSUFFICIENT_OBSERVATIONS: 1, PERFORMANCE_REVIEW: 2, WEATHER_RELATED: 3, OBSERVE: 4, DEMAND_GROWTH: 5 };
  const alerts = records.map((r) => ({ r, diagnosis: classifyObservation(r, records, w.o) }))
    .sort((a, b) => priorities[a.diagnosis.kind] - priorities[b.diagnosis.kind]);
  return (
    <Card className="min-w-0 rounded-xl">
      <CardHeader
        title="Performance Alerts"
        actions={<Badge tone="warning">{pairs.length} sustained</Badge>}
      />
      <CardBody>
        <ul className="divide-y divide-border">
          {alerts.map(({ r, diagnosis }) => {
            const title = { PERSISTENT_UNDERPERFORMANCE: 'Sustained underperformance', INSUFFICIENT_OBSERVATIONS: 'Incomplete generation records', PERFORMANCE_REVIEW: 'Generation needs review', WEATHER_RELATED: 'Weather-adjusted variation', OBSERVE: 'Performance within threshold', DEMAND_GROWTH: 'Demand growth' }[diagnosis.kind];
            const informational = ['OBSERVE', 'WEATHER_RELATED'].includes(diagnosis.kind);
            const Icon = diagnosis.kind === 'WEATHER_RELATED' ? CloudSun : diagnosis.kind === 'INSUFFICIENT_OBSERVATIONS' ? Database : informational ? Activity : AlertTriangle;
            const pair = pairs.find((item) => item.observationIds[1] === r.id);
            const start = pair && records.find((item) => item.id === pair.observationIds[0]);
            const period = start ? `${start.periodStart.slice(0, 7)} – ${r.periodStart.slice(0, 7)}` : r.periodStart.slice(0, 7);
            return (
              <li className="py-3 first:pt-0" key={r.id}>
                <div className="mb-2 flex items-center justify-between gap-2">
                  <strong className="flex items-center gap-2 text-[13px]">
                    <Icon size={15} className={informational ? 'shrink-0 text-info' : 'shrink-0 text-warning'} aria-hidden="true" />{title}
                  </strong>
                  <Badge
                    tone={
                      diagnosis.kind === 'INSUFFICIENT_OBSERVATIONS'
                        ? 'warning'
                        : ['OBSERVE', 'WEATHER_RELATED'].includes(
                              diagnosis.kind,
                            )
                          ? 'neutral'
                          : 'warning'
                    }
                  >
                    {informational ? 'Observe' : 'Review'}
                  </Badge>
                </div>
                <p className="mb-2 text-xs text-muted">{period} · {r.coveragePct}% coverage{deviation(r.actualKwh, r.weatherAdjustedKwh) != null && ` · ${num(deviation(r.actualKwh, r.weatherAdjustedKwh), 1)}% adjusted`}</p>
                <ButtonLink
                  size="sm"
                  style={{ borderRadius: 8 }}
                  to={`${w.base}/monitor/review/DIAG-${r.id}`}
                >
                  {informational ? 'View observation' : 'Review event'}
                </ButtonLink>
                <details className="mt-2">
                  <summary className="cursor-pointer text-xs text-muted">
                    Review reminder
                  </summary>
                  <p className="my-2 text-xs text-muted">
                    {w.o.snoozedEvents?.[r.id]
                      ? 'Reminder snoozed: ' + w.o.snoozedEvents[r.id]
                      : 'The anomaly remains visible when a reminder is snoozed.'}
                  </p>
                  <Action
                    label={
                      w.o.snoozedEvents?.[r.id]
                        ? 'Resume reminder'
                        : 'Snooze reminder'
                    }
                    description="Record a reminder preference and reason. The anomaly remains unchanged."
                    onConfirm={(reason) =>
                      w.command('REMINDER_CHANGED', reason, (o) => {
                        const snoozedEvents = { ...o.snoozedEvents };
                        if (snoozedEvents[r.id]) delete snoozedEvents[r.id];
                        else snoozedEvents[r.id] = reason;
                        return { ...o, snoozedEvents };
                      })
                    }
                  />
                </details>
              </li>
            );
          })}
          {(w.project.id === 'PROJ-C' && !w.c.supplied || w.o.demoOperationalReview?.compatibleExpansions) && <li className="pt-4">
            <strong className="text-sm">
              Demand growth · 2028 planning case
            </strong>
            <p className="my-2 text-xs text-muted">+25% planned demand · unverified scenario</p>
            <ButtonLink
              size="sm"
              style={{ borderRadius: 8 }}
              to={`${w.base}/monitor/review/${demandGrowthEventId}`}
            >
              Review demand growth
            </ButtonLink>
          </li>}
        </ul>
      </CardBody>
    </Card>
  );
}
