import type { ReactNode } from 'react';
import { Info } from 'lucide-react';
import { EvidenceBadge, type EvidenceInfo } from './EvidenceBadge';

/** MetricCard (§5.2): value, unit, period, source status, delta, formula tooltip. */
export function MetricCard({
  label,
  value,
  unit,
  period,
  evidence,
  formula,
  delta,
  icon,
  footnote,
}: {
  label: string;
  value: ReactNode;
  unit?: string;
  period?: string;
  evidence?: EvidenceInfo;
  formula?: string;
  delta?: ReactNode;
  icon?: ReactNode;
  footnote?: ReactNode;
}) {
  return (
    <div className="flex flex-col rounded-[var(--radius-card)] border border-border bg-surface p-4 shadow-[var(--shadow-card)]">
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2 text-[13px] text-muted">
          {icon && <span className="text-accent-strong">{icon}</span>}
          {label}
          {formula && (
            <span title={formula} className="cursor-help text-subtle" aria-label={`Formula: ${formula}`}>
              <Info size={13} />
            </span>
          )}
        </div>
        {evidence && <EvidenceBadge evidence={evidence} />}
      </div>
      <div className="mt-2 flex items-baseline gap-1.5">
        <span className="text-2xl font-semibold tracking-tight text-ink">{value}</span>
        {unit && <span className="text-sm text-muted">{unit}</span>}
      </div>
      <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-subtle">
        {period && <span>{period}</span>}
        {delta}
      </div>
      {footnote && <div className="mt-2 border-t border-border pt-2 text-xs text-muted">{footnote}</div>}
    </div>
  );
}
