import { useState } from 'react';
import { Tabs } from '@/components/ui/Tabs';
import { RevisionDecision } from './RevisionDecision';
import { useParams } from 'react-router-dom';
import { Card, CardHeader, CardBody } from '@/components/ui/Card';
import { MetricCard } from '@/components/evidence/MetricCard';
import { ButtonLink } from '@/components/ui/Button';
import { EmptyState } from '@/components/feedback/States';
import { useP04, Header, num } from './ui';
import { deviation } from '@/domain/monitoring/p04';
import { RevisionActions } from './RevisionActions';
import { ExpansionComparison } from './ExpansionComparison';
import { WeatherStress } from './WeatherStress';
import { Chart } from './Chart';
export default function ReviewPage() {
  const w = useP04(),
    { eventId } = useParams();
  const [tab, setTab] = useState<'evidence' | 'alternatives' | 'decision'>(
    'evidence',
  );
  const event = w.c.diagnoses.find(
    (d) =>
      d.id === eventId &&
      d.siteId === w.project.siteId &&
      d.baselineSnapshotId === w.snapshotId,
  );
  const original =
    event && w.c.observations.find((r) => event.observationIds.includes(r.id));
  const correction =
    original && w.o.observationCorrections?.[original.periodStart.slice(0, 7)];
  const record =
    original && correction
      ? {
          ...original,
          actualKwh: correction.generationKwh,
          coveragePct: correction.coveragePct,
        }
      : original;
  if (!event || !record)
    return (
      <EmptyState
        title="Diagnosis unavailable"
        body="This event does not belong to the selected project and baseline."
        action={
          <ButtonLink to={`${w.base}/monitor`}>Back to monitor</ButtonLink>
        }
      />
    );
  const residual = deviation(record.actualKwh, record.weatherAdjustedKwh);
  const coverage = w.o.alertSettings?.coverage ?? 90,
    threshold = w.o.alertSettings?.threshold ?? -10;
  return (
    <div className="space-y-5">
      <Header
        w={w}
        title="Diagnosis & revision review"
        description={`${event.id} · ${record.periodStart.slice(0, 7)}`}
        actions={
          <ButtonLink to={`${w.base}/monitor`}>Back to monitor</ButtonLink>
        }
      />
      <div className="p04-metrics grid sm:grid-cols-3">
        <MetricCard
          label="Original expectation"
          value={num(record.baselineKwh)}
          unit="kWh"
        />
        <MetricCard
          label="Weather-adjusted"
          value={num(record.weatherAdjustedKwh)}
          unit="kWh"
        />
        <MetricCard
          label="Recorded actual"
          value={num(record.actualKwh)}
          unit="kWh"
          footnote={`${record.coveragePct}% coverage · ${num(residual, 2)}% adjusted deviation`}
        />
      </div>
      <Tabs
        label="Revision workspace"
        value={tab}
        onChange={setTab}
        tabs={[
          { value: 'evidence', label: 'Evidence' },
          { value: 'alternatives', label: 'Alternatives' },
          { value: 'decision', label: 'Review & decision' },
        ]}
      />
      <div hidden={tab !== 'evidence'}>
        <div className="grid gap-5 lg:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
          <Card>
            <CardHeader title="What the evidence shows" />
            <CardBody>
              <Chart
                title="Expectation to observation"
                unit="kWh"
                categories={['Original', 'Adjusted', 'Actual']}
                series={[
                  {
                    label: 'Period generation',
                    color: 'var(--color-accent-strong)',
                    values: [
                      record.baselineKwh,
                      record.weatherAdjustedKwh,
                      record.actualKwh,
                    ],
                  },
                ]}
                caption={`${record.id} · synthetic ${record.periodStart.slice(0, 7)}. Weather adjustment is a model, not proof of causation. ${correction ? 'A correction overlay is active; the original observation remains retained.' : ''}`}
              />
            </CardBody>
          </Card>
          <Card>
            <CardHeader title="Recommended next action" />
            <CardBody>
              <strong className="text-sm">
                {record.actualKwh == null ||
                record.weatherAdjustedKwh == null ||
                record.coveragePct < coverage
                  ? 'Request complete readings'
                  : residual != null && residual >= threshold
                    ? 'Maintain and observe'
                    : 'Request professional inspection'}
              </strong>
              <p className="mt-3 text-sm text-muted">
                {record.actualKwh == null ||
                record.weatherAdjustedKwh == null ||
                record.coveragePct < coverage
                  ? 'Coverage is inadequate. No performance percentage can be inferred.'
                  : residual != null && residual >= threshold
                    ? 'Most of the original gap is reduced by weather adjustment. Verify weather and meter evidence before considering capital expenditure.'
                    : 'Investigate equipment, shading, soiling, metering and model error. A deviation does not establish a confirmed fault.'}
              </p>
            </CardBody>
          </Card>
        </div>
      </div>
      <div hidden={tab !== 'alternatives'} className="space-y-5">
        <ExpansionComparison w={w} />
        <WeatherStress w={w} />
      </div>
      <div hidden={tab !== 'decision'} className="space-y-5">
        <RevisionActions w={w} eventId={event.id} />
        <RevisionDecision w={w} eventId={event.id} />
      </div>
      <details className="rounded-md border border-border bg-surface p-4">
        <summary className="cursor-pointer text-sm font-medium">
          Diagnostic evidence & limitations
        </summary>
        <ul className="mt-4 space-y-3 text-sm text-muted">
          {event.candidateCauses.map((c) => (
            <li key={c.label}>
              {c.label} · evidence: {c.evidenceIds.join(', ')} ·{' '}
              {c.limitations.join('; ')}
            </li>
          ))}
          <li>
            Load changes, curtailment, equipment, shading and metering remain
            hypotheses without supplied measurements.
          </li>
          <li>
            Original model calibration requires separate held-out validation and
            human review.
          </li>
        </ul>
      </details>
    </div>
  );
}
