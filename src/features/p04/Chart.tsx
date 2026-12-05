import { useState } from 'react';
import { Button } from '@/components/ui/Button';
export interface Series {
  label: string;
  values: (number | null)[];
  color: string;
  dash?: boolean;
}
/** Local extension of P01's SVG+table convention: signed axes, tooltips and true null gaps. */
export function Chart({
  title,
  unit,
  categories,
  series,
  kind = 'bar',
  caption,
  threshold,
  onSelect,
  compact = false,
}: {
  title: string;
  unit: string;
  categories: string[];
  series: Series[];
  kind?: 'bar' | 'line';
  caption: string;
  threshold?: number;
  onSelect?: (index: number) => void;
  compact?: boolean;
}) {
  const [table, setTable] = useState(false);
  const values = series.flatMap((s) =>
    s.values.filter((v): v is number => v !== null),
  );
  const min = Math.min(0, ...values, threshold ?? 0),
    max = Math.max(1, ...values, threshold ?? 0);
  const lo = min < 0 ? min * 1.12 : 0,
    hi = max * 1.12;
  const y = (v: number) => 24 + ((hi - v) / (hi - lo)) * 190;
  const step = 540 / Math.max(1, categories.length),
    x = (i: number) => 66 + step * (i + 0.5);
  const f = (v: number) =>
    new Intl.NumberFormat('en-MY', { maximumFractionDigits: 2 }).format(v);
  return (
    <figure className="min-w-0">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <figcaption className={compact ? 'text-sm font-semibold' : 'text-sm font-medium'}>
          {title} <span className="font-normal text-muted">({unit})</span>
        </figcaption>
        <Button
          size="sm"
          variant="ghost"
          onClick={() => setTable(!table)}
          aria-pressed={table}
          aria-label={table ? 'Show chart' : 'Show data table'}
        >
          {compact ? table ? 'Chart' : 'Table' : table ? 'Show chart' : 'Show data table'}
        </Button>
      </div>
      {table ? (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-border">
                <th className="p-2">Period / option</th>
                {series.map((s) => (
                  <th className="p-2 text-right" key={s.label}>
                    {s.label} ({unit})
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {categories.map((c, i) => (
                <tr key={c} className="border-b border-border">
                  <th className="p-2 font-normal">{c}</th>
                  {series.map((s) => (
                    <td key={s.label} className="p-2 text-right tabular-nums">
                      {s.values[i] == null ? 'N/A' : f(s.values[i]!)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <svg
          role="img"
          aria-label={`${title}, ${unit}. Data table available.`}
          viewBox="0 0 640 255"
          className="h-auto w-full"
        >
          {[lo, lo + (hi - lo) / 2, hi].map((v) => (
            <g key={v}>
              <line
                x1="66"
                x2="606"
                y1={y(v)}
                y2={y(v)}
                stroke="var(--color-border)"
              />
              <text
                x="57"
                y={y(v) + 4}
                textAnchor="end"
                fontSize="11"
                fill="var(--color-muted)"
              >
                {new Intl.NumberFormat('en-MY', { notation: 'compact' }).format(
                  v,
                )}
              </text>
            </g>
          ))}
          <line
            x1="66"
            x2="606"
            y1={y(0)}
            y2={y(0)}
            stroke="var(--color-subtle)"
          />
          {threshold != null && (
            <g>
              <line
                x1="66"
                x2="606"
                y1={y(threshold)}
                y2={y(threshold)}
                stroke="var(--color-warning)"
                strokeDasharray="4 4"
              />
              <text
                x="604"
                y={y(threshold) - 5}
                textAnchor="end"
                fontSize="10"
                fill="var(--color-warning)"
              >
                Review threshold {threshold}%
              </text>
            </g>
          )}
          {series.map((s, j) => (
            <g key={s.label}>
              {kind === 'line' && (
                <path
                  d={s.values
                    .map((v, i) =>
                      v == null
                        ? ''
                        : `${i === 0 || s.values[i - 1] == null ? 'M' : 'L'}${x(i)},${y(v)}`,
                    )
                    .join(' ')}
                  stroke={s.color}
                  fill="none"
                  strokeWidth="2.5"
                  strokeDasharray={s.dash ? '5 4' : undefined}
                />
              )}{' '}
              {s.values.map((v, i) =>
                v == null ? (
                  <text
                    key={i}
                    x={x(i)}
                    y="218"
                    textAnchor="middle"
                    fontSize="10"
                    fill="var(--color-muted)"
                  >
                    N/A
                  </text>
                ) : kind === 'line' ? (
                  <circle
                    key={i}
                    role={onSelect ? 'button' : undefined}
                    tabIndex={onSelect ? 0 : undefined}
                    aria-label={
                      onSelect
                        ? `Open ${categories[i]} ${s.label} details`
                        : undefined
                    }
                    onClick={() => onSelect?.(i)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        onSelect?.(i);
                      }
                    }}
                    cx={x(i)}
                    cy={y(v)}
                    r="4"
                    fill={s.color}
                  >
                    <title>
                      {categories[i]} · {s.label}: {f(v)} {unit}
                    </title>
                  </circle>
                ) : (
                  <rect
                    key={i}
                    x={x(i) - step * 0.3 + j * ((step * 0.6) / series.length)}
                    width={Math.min(60, (step * 0.6) / series.length - 3)}
                    y={Math.min(y(0), y(v))}
                    height={Math.max(1, Math.abs(y(v) - y(0)))}
                    rx="2"
                    fill={s.color}
                  >
                    <title>
                      {categories[i]} · {s.label}: {f(v)} {unit}
                    </title>
                  </rect>
                ),
              )}
            </g>
          ))}
          {categories.map((c, i) => (
            <text
              key={i}
              x={x(i)}
              y="242"
              fontSize={categories.length > 12 ? '8' : '11'}
              textAnchor="middle"
              fill="var(--color-muted)"
            >
              {c}
            </text>
          ))}
        </svg>
      )}
      <div className="mt-2 flex flex-wrap gap-4 text-xs text-muted">
        {series.map((s) => (
          <span className="inline-flex items-center gap-2" key={s.label}>
            <i
              className="h-2.5 w-2.5 rounded-sm"
              style={{ background: s.color }}
            />
            {s.label}
            {s.dash ? ' (dashed)' : ''}
          </span>
        ))}
      </div>
      <p className="mt-3 text-xs leading-relaxed text-muted">{caption}</p>
    </figure>
  );
}
