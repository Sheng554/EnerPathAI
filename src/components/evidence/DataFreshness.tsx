import { Clock3 } from 'lucide-react';
import { useFormat } from '@/i18n';

/** DataFreshness (§5.2): observed date, fetched date, stale threshold, source mode. */
export function DataFreshness({
  observedAt,
  fetchedAt,
  staleAfterDays = 90,
  mode,
  today = new Date().toISOString().slice(0, 10),
}: {
  observedAt: string;
  fetchedAt?: string;
  staleAfterDays?: number;
  mode: 'FIXTURE' | 'MOCK' | 'LIVE';
  today?: string;
}) {
  const fmt = useFormat();
  const ageDays = Math.floor((Date.parse(today) - Date.parse(observedAt)) / 86_400_000);
  const stale = Number.isFinite(ageDays) && ageDays > staleAfterDays;
  return (
    <span className="inline-flex items-center gap-1.5 text-xs text-muted" title={`Fetched ${fetchedAt ?? observedAt}; stale after ${staleAfterDays} days`}>
      <Clock3 size={13} aria-hidden="true" />
      <span>
        {mode === 'FIXTURE' ? 'Fixture' : mode === 'MOCK' ? 'Mock' : 'Live'} · {fmt.date(observedAt)}
      </span>
      {stale && <span className="rounded bg-warning-soft px-1 text-warning">stale</span>}
    </span>
  );
}
