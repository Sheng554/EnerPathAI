import type { ReactNode } from 'react';
import { SimulationBanner } from '@/components/evidence/SimulationBanner';
import { Badge } from '@/components/ui/Badge';
import { BARRIERS, type Barrier } from '@/domain/regional';

export const BARRIER_LABEL: Record<Barrier, string> = {
  FINANCE: 'Financing gap',
  LANDLORD: 'Landlord consent',
  POLICY: 'Policy / eligibility',
  TECHNICAL: 'Technical / site',
};

export const ZONES = [
  { value: 'ALL', label: 'All IRDA demo zones' },
  { value: 'ZONE-KULAI', label: 'Kulai (i-Park zone)' },
  { value: 'ZONE-SEDENAK', label: 'Sedenak zone' },
];
export const SEGMENTS = [
  { value: 'ALL', label: 'All industry groups' },
  { value: 'GENERAL', label: 'General manufacturing' },
  { value: 'SMALL_TEST', label: 'Small group (suppression test)' },
];

export function SyntheticBanner({ children }: { children?: ReactNode }) {
  return (
    <SimulationBanner kind="demo" className="mb-4">
      <strong>Synthetic aggregate data.</strong> All regional counts are fictional demo values. Groups under 5 organisations are suppressed; no company, bill or exact location is available here.
      {children && <> {children}</>}
    </SimulationBanner>
  );
}

export const fmt = (n: number | null | undefined, unit = '') => (n === null || n === undefined ? '—' : `${n.toLocaleString('en-MY')}${unit}`);

export function SuppressedBadge() {
  return <Badge tone="warning">Suppressed (&lt;5)</Badge>;
}

/** Simple accessible horizontal bar list; value text always shown. */
export function BarList({ rows, max, label }: { rows: { key: string; label: string; value: number | null; denom?: number | null }[]; max: number; label: string }) {
  return (
    <ul aria-label={label} className="space-y-2.5">
      {rows.map((r) => (
        <li key={r.key} className="grid grid-cols-[minmax(0,9rem)_1fr_auto] items-center gap-3 text-[13px] sm:grid-cols-[minmax(0,11rem)_1fr_auto]">
          <span className="truncate text-muted" title={r.label}>{r.label}</span>
          <span className="h-2.5 overflow-hidden rounded-full bg-surface-sunken" aria-hidden="true">
            <span className="block h-full rounded-full bg-accent" style={{ width: r.value === null || max === 0 ? '0%' : `${Math.round((r.value / max) * 100)}%` }} />
          </span>
          <span className="tabular-nums font-medium text-ink">
            {r.value === null ? '—' : r.value}
            {r.denom ? <span className="font-normal text-subtle"> / {r.denom}</span> : null}
          </span>
        </li>
      ))}
    </ul>
  );
}

export { BARRIERS };

export function downloadText(name: string, text: string, type = 'text/csv') {
  try {
    const url = URL.createObjectURL(new Blob([text], { type }));
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    a.click();
    URL.revokeObjectURL(url);
  } catch {
    /* jsdom / unsupported — export text still visible in preview */
  }
}
