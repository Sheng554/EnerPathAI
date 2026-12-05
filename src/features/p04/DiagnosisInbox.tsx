import type { Observation } from '@/services/p04/canonical';
import { sustainedPairs } from '@/domain/monitoring/p04';
import { Card, CardHeader, CardBody } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { ButtonLink } from '@/components/ui/Button';
import { Action, type Workspace } from './ui';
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
  return (
    <Card>
      <CardHeader
        title="Review inbox"
        actions={<Badge tone="warning">{pairs.length} sustained review</Badge>}
      />
      <CardBody>
        <ul className="divide-y divide-border">
          {records.map((r) => {
            const diagnosis = classifyObservation(r, records, w.o);
            return (
              <li className="py-3 first:pt-0" key={r.id}>
                <div className="mb-2 flex items-center justify-between gap-2">
                  <strong className="text-sm">
                    {r.periodStart.slice(0, 7)}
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
                    {diagnosis.kind.replaceAll('_', ' ').toLowerCase()}
                  </Badge>
                </div>
                <p className="mb-3 text-sm text-muted">{diagnosis.message}</p>
                <ButtonLink
                  size="sm"
                  to={`${w.base}/monitor/review/DIAG-${r.id}`}
                >
                  Open diagnosis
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
                    description={
                      w.snapshotId +
                      ' · ' +
                      r.id +
                      '. Record a reason; the anomaly remains unchanged.'
                    }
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
          <li className="pt-4">
            <strong className="text-sm">
              Demand growth · 2028 planning case
            </strong>
            <p className="my-3 text-sm text-muted">
              Separate +25% demand scenario; compare maintain, procurement and
              expansion after verification.
            </p>
            <ButtonLink
              size="sm"
              to={`${w.base}/monitor/review/${demandGrowthEventId}`}
            >
              Review demand growth
            </ButtonLink>
          </li>
        </ul>
      </CardBody>
    </Card>
  );
}
