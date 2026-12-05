/** P03 bottom timeline: daily energy flow (FR-055), lifecycle 0–25 (FR-056), planned stages (FR-057). */
import { useEffect, useMemo, useState } from 'react';
import { Pause, Play } from 'lucide-react';
import { useFormat } from '@/i18n';
import { Tabs } from '@/components/ui/Tabs';
import { cn } from '@/components/ui/cn';
import type { FinanceSensitivityLabel } from '@/domain/finance/calculations';
import { useStudio } from './studioStore';
import { assetStatus, dailyProfile, DEFAULT_STAGES, INTERVALS, lifecycleMarkers, orderStages, profileTotals, type Stage } from './timeline';

type Mode = 'daily' | 'lifecycle' | 'stages';

export default function StudioTimeline({ future, onStagePv }: { future: boolean; onStagePv: (showsPv: boolean | null) => void }) {
  const [mode, setMode] = useState<Mode>('daily');
  useEffect(() => { if (mode !== 'stages') onStagePv(null); }, [mode, onStagePv]);
  return (
    <section aria-label="Timeline" className="shrink-0 rounded-[var(--radius-card)] border border-border bg-surface p-3">
      <Tabs label="Timeline" value={mode} onChange={setMode} tabs={[
        { value: 'daily', label: 'Daily energy flow' },
        { value: 'lifecycle', label: 'Lifecycle 0–25 yrs' },
        { value: 'stages', label: future ? 'Development stages' : 'Planned stages' },
      ]} />
      <div className="pt-3">
        {mode === 'daily' && <Daily />}
        {mode === 'lifecycle' && <Lifecycle />}
        {mode === 'stages' && <Stages future={future} onStagePv={onStagePv} />}
      </div>
    </section>
  );
}

function useBundle() {
  const ev = useStudio((s) => s.evaluation);
  const revision = useStudio((s) => s.revision);
  const current = ev.revision === revision && (ev.status === 'computed' || ev.status === 'fixture');
  return { bundle: current ? ev.bundle : undefined, ev, revision, current };
}

function NoData({ current, revision }: { current: boolean; revision: number }) {
  return <p className="text-[13px] text-muted">{current ? 'No detailed evaluation is available for this draft.' : `Recalculating revision ${revision}…`}</p>;
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function Daily() {
  const f = useFormat();
  const { bundle, current, revision } = useBundle();
  const [month, setMonth] = useState(2);
  const [t, setT] = useState(24);
  const [playing, setPlaying] = useState(false);
  useEffect(() => {
    if (!playing) return;
    const id = setInterval(() => setT((x) => (x + 1) % INTERVALS), 350);
    return () => clearInterval(id);
  }, [playing]);
  const m = bundle?.energy.months[month];
  const profile = useMemo(() => (m && bundle ? dailyProfile(m, bundle.energy.effectiveExportArrangement) : null), [m, bundle]);
  if (!bundle || !profile || !m) return <NoData current={current} revision={revision} />;
  const p = profile[t];
  const totals = profileTotals(profile);
  const max = Math.max(1, ...profile.map((x) => Math.max(x.solarKw, x.demandKw)));
  const W = 480, H = 120;
  const x = (i: number) => (i / (INTERVALS - 1)) * W;
  const y = (v: number) => H - (v / max) * (H - 8);
  const line = (k: 'solarKw' | 'demandKw') => profile.map((d, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(d[k]).toFixed(1)}`).join('');
  const surplusLabel = bundle.energy.effectiveExportArrangement === 'NO_EXPORT' ? 'Curtailed' : 'Export';
  return (
    <div className="grid gap-3 lg:grid-cols-[1fr_260px]">
      <div className="space-y-2">
        <div className="flex flex-wrap items-center gap-2 text-[12px]">
          <button type="button" onClick={() => setPlaying((v) => !v)} aria-label={playing ? 'Pause' : 'Play'} className="grid h-8 w-8 place-items-center rounded-md border border-border hover:bg-surface-sunken">
            {playing ? <Pause size={14} /> : <Play size={14} />}
          </button>
          <label className="flex items-center gap-1 text-muted">Month
            <select value={month} onChange={(e) => setMonth(Number(e.target.value))} className="h-8 rounded-md border border-border bg-surface px-1 text-ink">
              {MONTHS.map((n, i) => <option key={n} value={i}>{n}</option>)}
            </select>
          </label>
          <label className="flex min-w-[180px] flex-1 items-center gap-2 text-muted">
            <span className="w-11 font-medium text-ink">{p.time}</span>
            <input type="range" min={0} max={INTERVALS - 1} value={t} onChange={(e) => setT(Number(e.target.value))} aria-label="Time of day" aria-valuetext={p.time} className="flex-1" />
          </label>
        </div>
        <svg viewBox={`0 0 ${W} ${H + 14}`} role="img" aria-label={`Average ${MONTHS[month]} day: solar and site demand in kW`} className="h-[134px] w-full">
          <path d={line('demandKw')} fill="none" stroke="#475467" strokeWidth={1.5} />
          <path d={`${line('solarKw')}L${W},${H}L0,${H}Z`} fill="#f5b100" fillOpacity={0.25} stroke="#c98a12" strokeWidth={1.5} />
          <line x1={x(t)} x2={x(t)} y1={0} y2={H} stroke="#1b6fd8" strokeDasharray="3 2" />
          {[0, 12, 24, 36, 47].map((i) => <text key={i} x={x(i)} y={H + 12} fontSize={9} fill="#667085" textAnchor={i === 0 ? 'start' : i === 47 ? 'end' : 'middle'}>{profile[i].time}</text>)}
        </svg>
        <p className="text-[11px] text-subtle">
          Simulated average-day profile, not live or metered data. Illustrative solar and single-shift load shapes are scaled to this month's modelled totals
          ({f.number(m.potentialGenerationKwh, 0)} kWh solar, {f.number(m.demandKwh, 0)} kWh demand{bundle.energy.loadProfileAssumed ? '; load profile assumed' : ''}). No battery is modelled.
        </p>
      </div>
      <div className="space-y-2" aria-live="polite">
        <div className="grid grid-cols-2 gap-1.5 text-[12px]">
          <Flow label="Solar output" kw={p.solarKw} tone="solar" />
          <Flow label="Site demand" kw={p.demandKw} />
          <Flow label="Self-used" kw={p.selfUseKw} tone="good" />
          <Flow label="Grid import" kw={p.gridImportKw} tone={p.gridImportKw > 0 ? 'grid' : undefined} />
          <Flow label={surplusLabel} kw={p.exportKw + p.curtailKw} tone={p.curtailKw > 0 ? 'warn' : undefined} />
        </div>
        <FlowDiagram solar={p.solarKw} grid={p.gridImportKw} surplus={p.exportKw + p.curtailKw} curtailed={p.curtailKw > 0} />
        <p className="text-[11px] text-muted">Day total: {f.number(totals.solarKwh, 0)} kWh solar · {f.number(totals.importKwh, 0)} kWh import · {f.number(totals.exportKwh + totals.curtailKwh, 0)} kWh {surplusLabel.toLowerCase()}</p>
      </div>
    </div>
  );
}

function Flow({ label, kw, tone }: { label: string; kw: number; tone?: 'solar' | 'good' | 'grid' | 'warn' }) {
  const f = useFormat();
  return (
    <div className={cn('rounded-md border px-2 py-1.5', tone === 'solar' ? 'border-[#f6dd98] bg-warning-soft' : tone === 'good' ? 'border-[#bbf0cc] bg-success-soft' : tone === 'warn' ? 'border-[#f8c4c4] bg-danger-soft' : 'border-border')}>
      <div className="text-[11px] text-muted">{label}</div>
      <div className="font-semibold text-ink">{f.number(kw, 1)} kW</div>
    </div>
  );
}

/** Schematic flow: arrow thickness follows power. */
function FlowDiagram({ solar, grid, surplus, curtailed }: { solar: number; grid: number; surplus: number; curtailed: boolean }) {
  const w = (kw: number) => (kw <= 0.05 ? 0 : Math.min(8, 1.5 + kw / 40));
  return (
    <svg viewBox="0 0 260 70" role="img" aria-label="Energy flow schematic" className="h-[70px] w-full text-[9px]">
      <text x={10} y={14} fill="#c98a12">Solar</text>
      <text x={110} y={40} fill="#101828">Factory</text>
      <text x={210} y={14} fill="#475467">Grid</text>
      {w(solar) > 0 && <line x1={30} y1={20} x2={105} y2={35} stroke="#c98a12" strokeWidth={w(solar)} />}
      {w(grid) > 0 && <line x1={215} y1={20} x2={150} y2={35} stroke="#475467" strokeWidth={w(grid)} />}
      {w(surplus) > 0 && <line x1={30} y1={24} x2={205} y2={18} stroke={curtailed ? '#e5484d' : '#2fbf71'} strokeWidth={w(surplus)} strokeDasharray={curtailed ? '4 3' : undefined} />}
      {w(surplus) > 0 && <text x={95} y={64} fill={curtailed ? '#b42318' : '#067647'}>{curtailed ? 'Surplus curtailed (no export)' : 'Surplus exported'}</text>}
    </svg>
  );
}

const CASES: { value: FinanceSensitivityLabel; label: string }[] = [
  { value: 'CONSERVATIVE', label: 'Conservative' },
  { value: 'EXPECTED', label: 'Base' },
  { value: 'OPTIMISTIC', label: 'Optimistic' },
];

function Lifecycle() {
  const f = useFormat();
  const { bundle, current, revision } = useBundle();
  const [year, setYear] = useState(1);
  const [kase, setKase] = useState<FinanceSensitivityLabel>('EXPECTED');
  if (!bundle) return <NoData current={current} revision={revision} />;
  const a = bundle.scenarioInput.financeInput.assumptions;
  const sens = bundle.sensitivities.find((c) => c.label === kase);
  const fin = kase === 'EXPECTED' || !sens ? bundle.finance : sens.result;
  const hasPv = (bundle.result.capacityKwp.value ?? 0) > 0;
  const markers = lifecycleMarkers(fin.financingModel, a, fin, hasPv);
  const horizon = a.horizonYears;
  const y = Math.min(year, horizon);
  const row = fin.timeline.find((r) => r.year === y);
  const cumulative = y === 0 ? -(fin.upfrontRm ?? 0) : row?.cumulativeRm ?? null;
  const here = markers.filter((m) => m.year === y);
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2 text-[12px]">
        <div role="radiogroup" aria-label="Scenario case" className="flex gap-1">
          {CASES.map((c) => (
            <button key={c.value} type="button" role="radio" aria-checked={kase === c.value} disabled={c.value !== 'EXPECTED' && !bundle.sensitivities.some((s) => s.label === c.value)}
              onClick={() => setKase(c.value)} className={cn('rounded-md border px-2 py-1 disabled:opacity-40', kase === c.value ? 'border-ink bg-ink text-white' : 'border-border text-muted')}>{c.label}</button>
          ))}
        </div>
        <label className="flex min-w-[220px] flex-1 items-center gap-2 text-muted">
          <span className="w-14 font-medium text-ink">Year {y}</span>
          <input type="range" min={0} max={horizon} value={y} onChange={(e) => setYear(Number(e.target.value))} aria-label="Lifecycle year" className="flex-1" />
        </label>
      </div>
      <div className="relative h-5" aria-hidden="true">
        {markers.map((m) => (
          <span key={`${m.kind}-${m.year}`} title={`Year ${m.year}: ${m.label}`} className={cn('absolute top-1 h-3 w-1 -translate-x-1/2 rounded', m.kind === 'replacement' ? 'bg-danger' : m.kind === 'payback' ? 'bg-success' : m.kind === 'loan' || m.kind === 'contract' ? 'bg-info' : 'bg-subtle')} style={{ left: `${(m.year / horizon) * 100}%` }} />
        ))}
      </div>
      <div className="grid gap-1.5 text-[12px] sm:grid-cols-4">
        <Stat label={`Generation, year ${y}`} value={y === 0 ? '— (installation year)' : f.kwh(row?.deliveredGenerationKwh ?? null)} />
        <Stat label={`Net benefit, year ${y}`} value={y === 0 ? f.rm(-(fin.upfrontRm ?? 0), 0) : f.rm(row?.netBenefitRm ?? null, 0)} />
        <Stat label={`Cumulative to year ${y}`} value={f.rm(cumulative, 0)} tone={cumulative === null ? undefined : cumulative >= 0 ? 'good' : 'bad'} />
        <Stat label="Debt service this year" value={y === 0 ? '—' : f.rm(row?.debtServiceRm ?? null, 0)} />
      </div>
      <p className="text-[12px] text-ink">{assetStatus(y, hasPv, markers, a.annualDegradationFraction)}{here.length ? ` Milestone: ${here.map((m) => m.label).join('; ')}.` : ''}</p>
      <ul className="flex flex-wrap gap-x-3 gap-y-0.5 text-[11px] text-muted">
        {markers.map((m) => <li key={`${m.kind}-${m.year}-l`}><button type="button" className="hover:underline" onClick={() => setYear(m.year)}>Y{m.year} · {m.label}</button></li>)}
      </ul>
      <p className="text-[11px] text-subtle">{kase === 'EXPECTED' ? 'Base case.' : sens?.explanation} Cases change documented weather/yield assumptions; they are scenarios, not statistical intervals. Equity cash-flow basis; figures are indicative.</p>
    </div>
  );
}

function Stat({ label, value, tone }: { label: string; value: string; tone?: 'good' | 'bad' }) {
  return (
    <div className="rounded-md border border-border px-2 py-1.5">
      <div className="text-[11px] text-muted">{label}</div>
      <div className={cn('font-semibold', tone === 'good' ? 'text-success' : tone === 'bad' ? 'text-danger' : 'text-ink')}>{value}</div>
    </div>
  );
}

function Stages({ future, onStagePv }: { future: boolean; onStagePv: (showsPv: boolean | null) => void }) {
  const [stages, setStages] = useState<Stage[]>(() => DEFAULT_STAGES(future));
  const [at, setAt] = useState(0);
  const { stages: ordered, issue } = orderStages(stages);
  const cur = ordered[Math.min(at, ordered.length - 1)];
  useEffect(() => { onStagePv(cur.showsPv); }, [cur.showsPv, onStagePv]);
  return (
    <div className="space-y-2 text-[12px]">
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" disabled={at === 0} onClick={() => setAt((v) => v - 1)} className="rounded-md border border-border px-2 py-1 disabled:opacity-40">Previous</button>
        <button type="button" disabled={at >= ordered.length - 1} onClick={() => setAt((v) => v + 1)} className="rounded-md border border-border px-2 py-1 disabled:opacity-40">Next stage</button>
        <span className="text-ink" aria-live="polite">Stage {at + 1} of {ordered.length}: <strong>{cur.label}</strong>{cur.date ? ` · ${cur.date}` : ''} · projected</span>
      </div>
      <ol className="grid gap-1.5 sm:grid-cols-4">
        {ordered.map((s, i) => (
          <li key={s.id} className={cn('rounded-md border p-2', i === at ? 'border-accent bg-accent-soft' : 'border-border')}>
            <button type="button" onClick={() => setAt(i)} className="block text-left font-medium text-ink">{i + 1}. {s.label}</button>
            <label className="mt-1 block text-[11px] text-muted">Planned date
              <input type="date" value={s.date} onChange={(e) => setStages((all) => all.map((x) => (x.id === s.id ? { ...x, date: e.target.value } : x)))} className="mt-0.5 h-7 w-full rounded border border-border bg-surface px-1 text-ink" />
            </label>
          </li>
        ))}
      </ol>
      {issue && <p className="text-warning">{issue}</p>}
      <p className="text-[11px] text-subtle">Projected stages from the dates you enter; the viewport shows the proposed PV only from the installation stage. Not a construction schedule or approval timeline.</p>
    </div>
  );
}
