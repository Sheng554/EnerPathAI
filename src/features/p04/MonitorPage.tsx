import { useSearchParams } from 'react-router-dom';
import { currentObservations } from '@/domain/monitoring/diagnosis';
import { Card, CardHeader, CardBody } from '@/components/ui/Card';
import { MetricCard } from '@/components/evidence/MetricCard';
import { ButtonLink } from '@/components/ui/Button';
import { Tabs } from '@/components/ui/Tabs';
import { EmptyState } from '@/components/feedback/States';
import { Badge } from '@/components/ui/Badge';
import { useP04, Header, num, inputClass } from './ui';
import { deviation } from '@/domain/monitoring/p04';
import { MonitorCharts } from './MonitorCharts';
import { MonitorEvidence } from './MonitorEvidence';
import { AlertSettings } from './AlertSettings';
import { ObservationImport } from './ObservationImport';
import { DiagnosisInbox } from './DiagnosisInbox';
import { Drawer } from './Drawer';
export default function MonitorPage() {
  const w = useP04();
  const [params, setParams] = useSearchParams();
  const period = params.get('period') ?? 'ALL';
  const rawTab = params.get('tab'),
    tab = rawTab === 'records' || rawTab === 'assets' ? rawTab : 'performance';
  const setPeriod = (period: string) =>
    setParams((p) => {
      p.set('period', period);
      return p;
    });
  const setTab = (tab: 'performance' | 'records' | 'assets') =>
    setParams((p) => {
      p.set('tab', tab);
      return p;
    });
  const all = currentObservations(w.c, w.o);
  const records = all.filter((r) => period === 'ALL' || r.id === period),
    last = records.at(-1);
  const selectedMonth = records.findIndex(
    (r) => r.id === params.get('observation'),
  );
  const month = selectedMonth < 0 ? null : selectedMonth;
  const setMonth = (index: number | null) =>
    setParams((p) => {
      if (index == null) p.delete('observation');
      else if (records[index]) p.set('observation', records[index].id);
      return p;
    });
  const detail = month == null ? null : records[month];
  const actual = records
    .filter((r) => r.actualKwh != null)
    .reduce((s, r) => s + r.actualKwh!, 0);
  if (w.project.id !== 'PROJ-C')
    return (
      <>
        <Header w={w} title="Energy Monitor" description="" />
        <EmptyState
          title="Installed system evidence required"
          body="PROJ-C is the separately seeded future of Project A. Open it explicitly to explore simulated monthly generation."
          action={
            <div className="flex flex-wrap gap-2">
              <ButtonLink to={w.base + '/adoption'}>
                Continue adoption
              </ButtonLink>
              <ButtonLink to="/app/projects/PROJ-C/monitor" variant="primary">
                Open simulated installed lifecycle
              </ButtonLink>
            </div>
          }
        />
      </>
    );
  return (
    <div className="space-y-5">
      <Header
        w={w}
        title="Energy Monitor"
        description=""
        actions={
          <label className="text-sm">
            Observation period
            <select
              className={inputClass + ' mt-1'}
              value={period}
              onChange={(e) => {
                setPeriod(e.target.value);
                setMonth(null);
              }}
            >
              <option value="ALL">March–June 2027</option>
              {all.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.periodStart.slice(0, 7)}
                </option>
              ))}
            </select>
          </label>
        }
      />
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-border bg-surface-sunken p-3 text-sm">
        <span>
          Last selected period: {last?.periodEnd ?? 'N/A'} ·{' '}
          {last?.coveragePct ?? 'N/A'}% coverage
        </span>
        <Badge tone="sim">Offline mock · no live device sync</Badge>
      </div>
      <div className="p04-metrics grid sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard
          label="Installed capacity"
          value={num(w.c.result?.capacityKwp.value)}
          unit="kWp DC"
          footnote="SNAP-C-001 · immutable"
        />
        <MetricCard
          label="Recorded generation"
          value={num(actual)}
          unit="kWh"
          footnote={
            records.filter((r) => r.actualKwh != null).length +
            ' / ' +
            records.length +
            ' months; partial total'
          }
        />
        <MetricCard
          label="Latest selected residual"
          value={
            last
              ? num(deviation(last.actualKwh, last.weatherAdjustedKwh), 2)
              : 'N/A'
          }
          unit="%"
          footnote="Compared with weather-adjusted expectation"
        />
        <MetricCard
          label="Latest selected coverage"
          value={last?.coveragePct ?? 'N/A'}
          unit="%"
          footnote={`At least ${w.o.alertSettings?.coverage ?? 90}% required for review trigger`}
        />
      </div>
      <Tabs
        label="Monitoring workspace"
        value={tab}
        onChange={setTab}
        tabs={[
          { value: 'performance', label: 'Performance' },
          { value: 'records', label: 'Observations' },
          { value: 'assets', label: 'Assets & assumptions' },
        ]}
      />
      <div hidden={tab !== 'performance'}>
        <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1.8fr)_minmax(300px,1fr)]">
          <MonitorCharts
            records={records}
            onSelect={setMonth}
            coverage={w.o.alertSettings?.coverage}
            threshold={w.o.alertSettings?.threshold}
          />
          <DiagnosisInbox w={w} records={all} />
        </div>
      </div>
      <div hidden={tab !== 'records'} className="space-y-5">
        <ObservationImport w={w} />
        <Card>
          <CardHeader
            title="Monthly observations"
            subtitle="Select a month for source, coverage and deviation details"
          />
          <CardBody>
            <div className="grid gap-2 sm:grid-cols-2">
              {records.map((r, i) => (
                <button
                  key={r.id}
                  onClick={() => setMonth(i)}
                  className="flex justify-between rounded-md border border-border p-3 text-left text-sm hover:bg-surface-sunken"
                >
                  <strong>{r.periodStart.slice(0, 7)}</strong>
                  <span>
                    {num(r.actualKwh)} kWh · {r.coveragePct}%
                  </span>
                </button>
              ))}
            </div>
          </CardBody>
        </Card>
      </div>
      <div hidden={tab !== 'assets'} className="space-y-5">
        <MonitorEvidence w={w} />
        <AlertSettings w={w} />
        <Card>
          <CardHeader title="Approved baseline" />
          <CardBody>
            <p className="text-sm">
              SNAP-C-001 · {w.c.commissioningDate} commissioned (simulated) ·{' '}
              {num(w.c.result?.annualGenerationKwh.value)} kWh/year forecast.
            </p>
            <p className="mt-3 text-xs text-muted">
              Annual forecast is modelled, not an annual actual total. New
              observations never overwrite the approved baseline.
            </p>
          </CardBody>
        </Card>
      </div>
      <Drawer
        open={!!detail}
        onClose={() => setMonth(null)}
        title={'Monthly evidence ' + (detail?.periodStart.slice(0, 7) ?? '')}
      >
        {detail && (
          <>
            <dl className="space-y-3 text-sm">
              {Object.entries({
                Observation: detail.id,
                'Original baseline': num(detail.baselineKwh) + ' kWh',
                'Adjusted expectation': num(detail.weatherAdjustedKwh) + ' kWh',
                Actual: num(detail.actualKwh) + ' kWh',
                Coverage: detail.coveragePct + '%',
                'Original deviation':
                  num(deviation(detail.actualKwh, detail.baselineKwh), 2) + '%',
                'Adjusted deviation':
                  num(
                    deviation(detail.actualKwh, detail.weatherAdjustedKwh),
                    2,
                  ) + '%',
              }).map(([k, v]) => (
                <div
                  key={k}
                  className="flex justify-between gap-4 border-b border-border pb-3"
                >
                  <dt>{k}</dt>
                  <dd>{v}</dd>
                </div>
              ))}
            </dl>
            <p className="text-sm text-muted">
              Canonical synthetic record, {detail.periodStart} to{' '}
              {detail.periodEnd}.{' '}
              {w.o.observationCorrections?.[detail.periodStart.slice(0, 7)]
                ? 'A synthetic correction overlay is active; original retained.'
                : ''}
            </p>
            <ButtonLink to={w.base + '/monitor/review/DIAG-' + detail.id}>
              Open diagnosis
            </ButtonLink>
          </>
        )}
      </Drawer>
    </div>
  );
}
