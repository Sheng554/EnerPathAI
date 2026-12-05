import { useSearchParams } from 'react-router-dom';
import { currentObservations } from '@/domain/monitoring/diagnosis';
import { MetricCard } from '@/components/evidence/MetricCard';
import { ButtonLink } from '@/components/ui/Button';
import { Tabs } from '@/components/ui/Tabs';
import { EmptyState } from '@/components/feedback/States';
import { useP04, Header, num, inputClass, date } from './ui';
import { deviation } from '@/domain/monitoring/p04';
import { MonitorCharts } from './MonitorCharts';
import { MonitorEvidence } from './MonitorEvidence';
import { AlertSettings } from './AlertSettings';
import { DiagnosisInbox } from './DiagnosisInbox';
import { EnergyRecords } from './EnergyRecords';
import { Drawer } from './Drawer';
import { adoptionLifecycle } from './adoptionLifecycle';

export default function MonitorPage() {
  const w = useP04();
  const [params, setParams] = useSearchParams();
  const period = params.get('period') ?? 'ALL';
  const rawTab = params.get('tab');
  const tab = rawTab === 'records' || rawTab === 'assets' ? rawTab : 'performance';
  const all = currentObservations(w.c, w.o);
  const records = all.filter((record) => period === 'ALL' || record.id === period);
  const last = records.at(-1);
  const detail = records.find((record) => record.id === params.get('observation'));
  const setMonth = (index: number | null) => setParams((previous) => {
    if (index == null) previous.delete('observation');
    else if (records[index]) previous.set('observation', records[index].id);
    return previous;
  });
  const actual = records.filter((record) => record.actualKwh != null).reduce((sum, record) => sum + record.actualKwh!, 0);
  const installed = adoptionLifecycle(w);
  const correction = detail && w.o.observationCorrections?.[detail.periodStart.slice(0, 7)];
  const original = detail && [...w.c.observations, ...(w.o.importedObservations ?? [])].find((record) => record.id === detail.id);
  if (!installed.commissioningDate) return <>
    <Header w={w} title="Energy Monitor" description="" />
    <EmptyState title="Installed system evidence required" body="Monitoring requires a commissioned system with generation records." action={<div className="flex flex-wrap gap-2"><ButtonLink to={`${w.base}/adoption`}>Continue adoption</ButtonLink><ButtonLink to="/app/projects/PROJ-C/monitor" variant="primary">Open installed system</ButtonLink></div>} />
  </>;
  return <div className="p04-monitor space-y-5">
    <Header w={w} title="Energy Monitor" description="" actions={
      <label className="text-xs text-muted">Observation period
        <select aria-label="Observation period" className={`${inputClass} mt-1`} value={period} onChange={(event) => setParams((previous) => { previous.set('period', event.target.value); previous.delete('observation'); return previous; })}>
          <option value="ALL">All available periods</option>{all.map((record) => <option key={record.id} value={record.id}>{record.periodStart.slice(0, 7)}</option>)}
        </select>
      </label>
    } />
    <Tabs label="Monitoring workspace" value={tab} onChange={(value) => setParams((previous) => { previous.set('tab', value); return previous; })} equalWidth className="p04-monitor-tabs rounded-t-md bg-surface [&>button]:py-3 [&>button[aria-selected=true]]:bg-accent-soft" tabs={[
      { value: 'performance', label: 'Overview' }, { value: 'records', label: 'Energy Records' }, { value: 'assets', label: 'System Details' },
    ]} />
    <div hidden={tab !== 'performance'} className="space-y-5">
      {!all.length && <EmptyState title="Ready for generation records" body="Commissioning is recorded. Connect an authorised generation source or supply approved monthly expectations and readings to begin performance monitoring." action={<ButtonLink size="sm" to={`${w.base}/adoption?snapshot=${w.snapshotId}`}>View commissioning record</ButtonLink>} />}
      <div hidden={!all.length} className="space-y-5">
      <div className="p04-metrics grid sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard label="Installed capacity" value={num(installed.capacityKwp)} unit="kWp DC" />
        <MetricCard label="Recorded generation" value={num(actual)} unit="kWh" footnote={`${records.filter((record) => record.actualKwh != null).length} / ${records.length} periods; partial total`} />
        <MetricCard label="Latest adjusted deviation" value={last ? num(deviation(last.actualKwh, last.weatherAdjustedKwh), 2) : 'N/A'} unit="%" />
        <MetricCard label="Latest data coverage" value={last?.coveragePct ?? 'N/A'} unit="%" footnote={`Minimum ${w.o.alertSettings?.coverage ?? 90}% for review trigger`} />
      </div>
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1.85fr)_minmax(0,1fr)]">
        <MonitorCharts records={records} onSelect={setMonth} coverage={w.o.alertSettings?.coverage} threshold={w.o.alertSettings?.threshold} />
        <DiagnosisInbox w={w} records={all} />
      </div>
    </div>
    </div>
    <div hidden={tab !== 'records'}><EnergyRecords w={w} records={records} onSelect={setMonth} /></div>
    <div hidden={tab !== 'assets'} className="space-y-4">
      <MonitorEvidence w={w} />
      <details className="rounded-xl border border-border bg-surface p-4">
        <summary className="cursor-pointer text-sm font-semibold">Monitoring settings</summary>
        <p className="my-3 text-xs text-muted">No live device connection. Review triggers use recorded monthly readings.</p>
        <AlertSettings w={w} />
      </details>
    </div>
    <Drawer open={!!detail} onClose={() => setMonth(null)} title={`Observation details ${detail?.periodStart.slice(0, 7) ?? ''}`}>
      {detail && <div className="space-y-4">
        <dl className="divide-y divide-border text-sm">{Object.entries({
          Period: `${detail.periodStart} – ${detail.periodEnd}`,
          'Original expectation': `${num(detail.baselineKwh)} kWh`,
          'Weather-adjusted expectation': `${num(detail.weatherAdjustedKwh)} kWh`,
          'Actual generation': detail.actualKwh == null ? 'Missing' : `${num(detail.actualKwh)} kWh`,
          Coverage: `${detail.coveragePct}%`,
          'Original deviation': `${num(deviation(detail.actualKwh, detail.baselineKwh), 2)}%`,
          'Adjusted deviation': `${num(deviation(detail.actualKwh, detail.weatherAdjustedKwh), 2)}%`,
        }).map(([label, value]) => <div key={label} className="flex justify-between gap-4 py-3"><dt className="text-muted">{label}</dt><dd className="text-right font-medium">{value}</dd></div>)}</dl>
        {detail.weatherEvidence && <details className="rounded-lg bg-surface-sunken p-3 text-sm"><summary className="cursor-pointer font-medium">Supporting weather evidence</summary><p className="mt-2 text-muted">{detail.weatherEvidence}</p></details>}
        <details className="rounded-lg bg-surface-sunken p-3 text-sm"><summary className="cursor-pointer font-medium">Correction history</summary>{correction ? <div className="mt-3 space-y-2"><p>Original reading: {num(original?.actualKwh)} kWh · {original?.coveragePct}% coverage</p><p>Corrected reading: {num(correction.generationKwh)} kWh · {correction.coveragePct}% coverage</p><p>{correction.reason}</p><time className="block text-xs text-muted">{date(correction.at)} MYT</time></div> : <p className="mt-2 text-muted">No corrections recorded. Original reading retained.</p>}</details>
        <ButtonLink size="sm" style={{ borderRadius: 8 }} to={`${w.base}/monitor/review/DIAG-${detail.id}`}>Open diagnosis</ButtonLink>
      </div>}
    </Drawer>
  </div>;
}
