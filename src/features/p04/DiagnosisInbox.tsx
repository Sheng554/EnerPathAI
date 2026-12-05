import type { Observation } from '@/services/p04/canonical';
import { deviation, sustainedPairs } from '@/domain/monitoring/p04';
import { Card, CardHeader, CardBody } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { ButtonLink } from '@/components/ui/Button';
import { Action, type Workspace } from './ui';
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
          {records.map((r) => (
            <li className="py-3 first:pt-0" key={r.id}>
              <div className="mb-2 flex items-center justify-between gap-2">
                <strong className="text-sm">{r.periodStart.slice(0, 7)}</strong>
                <Badge
                  tone={
                    r.actualKwh == null || r.coveragePct < coverage
                      ? 'warning'
                      : (deviation(r.actualKwh, r.weatherAdjustedKwh) ??
                            -100) >= threshold
                        ? 'neutral'
                        : 'warning'
                  }
                >
                  {r.actualKwh == null || r.coveragePct < coverage
                    ? 'Missing data'
                    : (deviation(r.actualKwh, r.weatherAdjustedKwh) ?? -100) >=
                        threshold
                      ? 'Observe'
                      : 'Review'}
                </Badge>
              </div>
              <p className="mb-3 text-sm text-muted">
                {r.actualKwh == null || r.coveragePct < coverage
                  ? `${r.coveragePct}% coverage; request complete readings.`
                  : (deviation(r.actualKwh, r.weatherAdjustedKwh) ?? -100) >=
                      threshold
                    ? 'Residual is within the prototype threshold; verify before action.'
                    : pairs.some((p) => p.observationIds[1] === r.id)
                      ? `Two consecutive residuals below ${threshold}%; inspection review required.`
                      : 'Inspect if deviation persists into the next comparable month.'}
              </p>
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
          ))}
        </ul>
      </CardBody>
    </Card>
  );
}
