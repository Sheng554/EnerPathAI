import { currentObservations } from '@/domain/monitoring/diagnosis';
import { diagnosisChoices, recordDiagnosisAction } from '@/services/p04/commands';
import { useState } from 'react';
import { Tabs } from '@/components/ui/Tabs';
import { RevisionDecision } from './RevisionDecision';
import { useParams } from 'react-router-dom';
import { Card, CardHeader, CardBody } from '@/components/ui/Card';
import { MetricCard } from '@/components/evidence/MetricCard';
import { ButtonLink } from '@/components/ui/Button';
import { EmptyState } from '@/components/feedback/States';
import { useP04, Header, num, Action } from './ui';
import { resolveDiagnosis } from '@/domain/monitoring/diagnosis';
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
  const canonicalEvent = w.c.diagnoses.find(
    (d) =>
      d.id === eventId &&
      d.siteId === w.project.siteId &&
      d.baselineSnapshotId === w.snapshotId,
  );
  const diagnosis = resolveDiagnosis(w.c, w.o, eventId ?? '');
  const record = diagnosis?.record;
  const event = canonicalEvent ?? (record ? { id: diagnosis!.id, candidateCauses: [] } : undefined);
  const correction =
    record && w.o.observationCorrections?.[record.periodStart.slice(0, 7)];
  if (diagnosis?.kind === 'DEMAND_GROWTH')
    return (
      <div className="space-y-5">
        <Header
          w={w}
          title="Demand growth review"
          description={`${diagnosis.id} · 2028 planning scenario`}
          actions={
            <ButtonLink to={`${w.base}/monitor`}>Back to monitor</ButtonLink>
          }
        />
        <p className="rounded border border-border bg-surface p-4 text-sm">
          {diagnosis.message} Installed capacity remains 200 kWp. Additional
          budget, maximum demand, site/utility and contractual evidence need
          review.
        </p>
        <Tabs
          label="Demand-growth review"
          value={tab}
          onChange={setTab}
          tabs={[
            { value: 'evidence', label: 'Evidence & alternatives' },
            { value: 'decision', label: 'Revision & review' },
          ]}
        />
        <div hidden={tab !== 'evidence'}>
          <ExpansionComparison w={w} />
          <p className="mt-4 text-sm text-muted">
            Maintain and verify demand first. Procurement and efficiency
            alternatives require further financial and technical evaluation.
          </p>
        </div>
        <div hidden={tab !== 'decision'} className="space-y-5">
          <RevisionActions w={w} eventId={diagnosis.id} />
          <RevisionDecision w={w} eventId={diagnosis.id} />
        </div>
      </div>
    );
  if (!diagnosis || !event || !record)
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
                caption={`${record.periodStart.slice(0, 7)}. Weather adjustment is not proof of causation. ${correction ? 'Corrected reading; the original is retained.' : ''}`}
              />
            </CardBody>
          </Card>
          <Card>
            <CardHeader title="Recommended next action" />
            <CardBody>
              <strong className="text-sm">{diagnosis.action}</strong>
              <p className="mt-3 text-sm text-muted">{diagnosis.message}</p>
            </CardBody>
          </Card>
        </div>
      </div>
      <div hidden={tab !== 'alternatives'} className="space-y-5">
        <WeatherStress w={w} />
        <p className="text-sm text-muted">
          Maintain, verify observations and investigate before capital
          expenditure. Expansion is reviewed separately in the 2028
          demand-growth scenario.
        </p>
      </div>
      <div hidden={tab !== 'decision'} className="space-y-5">
        <Card>
          <CardHeader title={diagnosis.action} />
          <CardBody>
            <p className="mb-4 text-sm text-muted">{diagnosis.message}</p>
            <ButtonLink
              to={`${w.base}/monitor?tab=records&period=${record.id}`}
            >
              Review / correct readings
            </ButtonLink>
            {w.o.diagnosisActions?.[diagnosis.id] && <p role="status" className="mt-3 text-sm text-success">Next action: {w.o.diagnosisActions[diagnosis.id].action}</p>}
            <div className="mt-4 flex flex-wrap gap-2">
              {diagnosisChoices(record, currentObservations(w.c, w.o), w.o).map((label) => (
                <Action
                  key={label}
                  label={label}
                  disabled={w.role === 'APPROVER'}
                  description="Record the requested next action. The cause and any performance recovery still require verification."
                  onConfirm={(reason) =>
                    w.command('DIAGNOSIS_ACTION', reason, (o) => recordDiagnosisAction(o, record, currentObservations(w.c, o), label, reason))
                  }
                />
              ))}
            </div>
          </CardBody>
        </Card>
      </div>
      <details className="rounded-md border border-border bg-surface p-4">
        <summary className="cursor-pointer text-sm font-medium">
          Diagnostic evidence & limitations
        </summary>
        <ul className="mt-4 space-y-3 text-sm text-muted">
          {event.candidateCauses.map((c) => (
            <li key={c.label}>
              {c.label} ·{' '}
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
