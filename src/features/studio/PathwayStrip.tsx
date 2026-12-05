/**
 * Top recommendations as a full-width strip of visual cards above the viewport,
 * so no side panel can cover them. Each card shows the pathway's canonical
 * (unedited) fixture result so the ranking reads consistently; the active
 * draft is outlined and its edited figures live in the KPI row.
 */
import { Check, Factory, ShoppingBag, SunMedium } from 'lucide-react';
import type { ScenarioResult } from '@/contracts/domain';
import { useAsync } from '@/hooks/useAsync';
import { useFormat } from '@/i18n';
import { services } from '@/services';
import { GOLDEN_INPUT_HASH } from '@/services/contracts/ServiceAdapter';
import { cn } from '@/components/ui/cn';
import { Ring, type VizTone } from './viz';
import type { StudioPathway } from './studioStore';

export type CanonicalResults = Record<string, ScenarioResult | null>;

/** Canonical fixture results for the baseline and each pathway (read-only, not the shared draft store). */
export function useCanonicalResults(projectId: string, ids: string[]) {
  const key = ids.join(',');
  return useAsync(async () => {
    const out: CanonicalResults = {};
    await Promise.all(['P-BASE', ...ids].map(async (id) => {
      const r = await services.evaluateScenario({ projectId, scenarioId: id, revision: 0, inputHash: GOLDEN_INPUT_HASH }).catch(() => null);
      out[id] = r?.result ?? null;
    }));
    return out;
  }, [projectId, key]);
}

const SCREEN: Record<string, { tone: VizTone; label: string; cls: string }> = {
  ELIGIBLE: { tone: 'green', label: 'Eligible (screening)', cls: 'bg-success-soft text-success' },
  CONDITIONAL: { tone: 'amber', label: 'Conditional', cls: 'bg-warning-soft text-warning' },
  INSUFFICIENT_EVIDENCE: { tone: 'slate', label: 'Needs evidence', cls: 'bg-surface-sunken text-muted' },
  INELIGIBLE: { tone: 'red', label: 'Ineligible', cls: 'bg-danger-soft text-danger' },
};

const RANK_LABEL = ['Best overall fit', 'Lowest upfront', 'Renewable route'];

export function PathwayStrip({ pathways, labels, activeId, onSelect, results, loading }: {
  pathways: StudioPathway[];
  labels: Record<string, { label: string; reason?: string }>;
  activeId: string | null;
  onSelect: (p: StudioPathway | null) => void;
  results: CanonicalResults | null;
  loading: boolean;
}) {
  const f = useFormat();
  const base = results?.['P-BASE'] ?? null;
  return (
    <section aria-label="Recommended pathways" className="shrink-0">
      <div className="mb-1.5 flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-[11px] font-semibold uppercase tracking-[0.08em] text-subtle">Top recommendations</h2>
        <p className="text-[11px] text-subtle">Canonical results per pathway · select one to design it below</p>
      </div>
      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
        <button type="button" aria-pressed={!activeId} onClick={() => onSelect(null)}
          className={cn('group flex flex-col gap-2 rounded-xl border bg-surface p-3 text-left transition-shadow hover:shadow-card', !activeId ? 'border-ink ring-1 ring-ink' : 'border-border')}>
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-ink"><Factory size={15} />Original baseline</span>
            {!activeId && <ActiveChip text="Viewing" />}
          </div>
          <p className="text-[12px] leading-snug text-muted">Existing factory, grid supply only. Not ranked; the reference for every delta.</p>
          <dl className="mt-auto grid grid-cols-1 gap-0.5 text-[11px]">
            <Metric k="Grid import" v={base ? f.kwh(base.gridImportKwh.value) : '…'} />
            <Metric k="Renewable share" v={base ? f.pct(base.renewableSharePct.value, 0) : '…'} />
            <Metric k="Upfront" v="RM0" />
          </dl>
        </button>
        {pathways.map((p, i) => {
          const r = results?.[p.id] ?? null;
          const active = activeId === p.id;
          const scr = SCREEN[r?.screening ?? ''] ?? SCREEN.INSUFFICIENT_EVIDENCE;
          const share = r ? (r.contractualClaimPct?.value ? r.contractualClaimPct.value : r.renewableSharePct.value) : null;
          const contractual = !!r?.contractualClaimPct?.value && !(r.renewableSharePct.value);
          const Icon = p.kind === 'PROCUREMENT' ? ShoppingBag : SunMedium;
          return (
            <button key={p.id} type="button" aria-pressed={active} onClick={() => onSelect(p)}
              className={cn('group flex flex-col gap-2 rounded-xl border bg-surface p-3 text-left transition-shadow hover:shadow-card', active ? 'border-accent-strong ring-1 ring-accent-strong' : 'border-border')}>
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="grid h-5 w-5 place-items-center rounded-full bg-ink text-[11px] font-bold text-white">{i + 1}</span>
                    <span className="text-[11px] font-semibold uppercase tracking-wide text-subtle">{RANK_LABEL[i] ?? `Rank ${i + 1}`}</span>
                  </div>
                  <div className="mt-1 inline-flex items-center gap-1.5 text-[13px] font-semibold text-ink"><Icon size={15} />{p.id}</div>
                </div>
                {active ? <ActiveChip /> : <span className={cn('shrink-0 rounded-full px-2 py-0.5 text-[11px] font-medium', scr.cls)}>{scr.label}</span>}
              </div>
              <p className="line-clamp-2 text-[12px] leading-snug text-muted">{labels[p.id]?.label ?? p.label}</p>
              <div className="mt-auto flex items-center gap-3">
                <Ring pct={loading ? null : share} size={58} tone={contractual ? 'violet' : 'green'} label={contractual ? 'Contractual renewable claim' : 'On-site renewable share'} sub={contractual ? 'contract' : 'on-site'} />
                <dl className="grid flex-1 grid-cols-1 gap-0.5 text-[11px]">
                  <Metric k={p.kind === 'PROCUREMENT' ? 'Capacity' : 'PV size'} v={r ? (r.capacityKwp.value ? `${f.number(r.capacityKwp.value, 0)} kWp` : 'No panels') : '…'} />
                  <Metric k="Upfront" v={r ? f.rm(r.upfrontRm.value, 0) : '…'} />
                  <Metric k="Net / yr" v={r ? f.rm(r.annualNetRm.value, 0) : '…'} />
                  <Metric k="Payback" v={r ? (r.paybackYears.value === null ? 'N/A' : `${f.number(r.paybackYears.value, 1)} yrs`) : '…'} />
                </dl>
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
}

function ActiveChip({ text = 'Designing' }: { text?: string }) {
  return <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-ink px-2 py-0.5 text-[11px] font-medium text-white"><Check size={11} />{text}</span>;
}

function Metric({ k, v }: { k: string; v: string }) {
  return (
    <div className="flex justify-between gap-2">
      <dt className="text-muted">{k}</dt>
      <dd className="font-semibold text-ink">{v}</dd>
    </div>
  );
}
