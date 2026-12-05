/**
 * ChartWithTable (§5.2): accessible SVG bar/line chart with a data-table
 * toggle and units. Lightweight — no chart library needed for P01 views.
 */
import { useState } from 'react';
import { BarChart3, Table2 } from 'lucide-react';
import { SegmentedControl } from '../ui/Field';

export interface Series {
  key: string;
  label: string;
  color: string;
  values: (number | null)[];
  kind?: 'bar' | 'line';
}

export function ChartWithTable({
  title,
  categories,
  series,
  unit,
  format = (v) => v.toLocaleString('en-MY'),
  height = 200,
  caption,
}: {
  title: string;
  categories: string[];
  series: Series[];
  unit: string;
  format?: (v: number) => string;
  height?: number;
  caption?: string;
}) {
  const [view, setView] = useState<'chart' | 'table'>('chart');
  const all = series.flatMap((s) => s.values.filter((v): v is number => v !== null));
  const max = Math.max(1, ...all) * 1.1;
  const min = Math.min(0, ...all) * 1.1;
  const W = 640;
  const H = height;
  const pad = { l: 48, r: 8, t: 10, b: 24 };
  const iw = W - pad.l - pad.r;
  const ih = H - pad.t - pad.b;
  const bars = series.filter((s) => s.kind !== 'line');
  const lines = series.filter((s) => s.kind === 'line');
  const groupW = iw / Math.max(1, categories.length);
  const barW = Math.min(22, (groupW * 0.7) / Math.max(1, bars.length));
  const y = (v: number) => pad.t + ih - ((v - min) / (max - min)) * ih;
  const zero = y(0);
  const ticks = [...new Set([0, ...[0, 0.25, 0.5, 0.75, 1].map(f => min + (max - min) * f)])].sort((a, b) => a - b);

  return (
    <figure className="w-full">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <figcaption className="text-[13px] font-medium text-ink">
          {title} <span className="font-normal text-muted">({unit})</span>
        </figcaption>
        <SegmentedControl
          size="sm"
          label={`${title} view`}
          value={view}
          onChange={setView}
          options={[
            { value: 'chart', label: 'Chart', icon: <BarChart3 size={12} /> },
            { value: 'table', label: 'Table', icon: <Table2 size={12} /> },
          ]}
        />
      </div>
      {view === 'chart' ? (
        <>
          <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label={`${title} chart. Switch to table view for values.`}>
            {ticks.map((tv) => (
              <g key={tv}>
                <line x1={pad.l} x2={W - pad.r} y1={y(tv)} y2={y(tv)} stroke="#e3e7df" />
                <text x={pad.l - 6} y={y(tv) + 3} textAnchor="end" fontSize="10" fill="#87938b">
                  {Intl.NumberFormat('en-MY', { notation: 'compact' }).format(tv)}
                </text>
              </g>
            ))}
            {categories.map((c, i) => (
              <g key={c}>
                {bars.map((s, j) => {
                  const v = s.values[i];
                  const x = pad.l + i * groupW + (groupW - barW * bars.length) / 2 + j * barW;
                  return v === null ? (
                    <text key={s.key} x={x + barW / 2} y={pad.t + ih - 4} textAnchor="middle" fontSize="9" fill="#b91c1c">
                      ?
                    </text>
                  ) : (
                    <rect key={s.key} x={x} y={Math.min(y(v), zero)} width={Math.max(0, barW - 2)} height={Math.abs(zero - y(v))} rx={3} fill={s.color}>
                      <title>{`${c} · ${s.label}: ${format(v)} ${unit}`}</title>
                    </rect>
                  );
                })}
                <text x={pad.l + i * groupW + groupW / 2} y={H - 8} textAnchor="middle" fontSize="10" fill="#5a675e">
                  {c}
                </text>
              </g>
            ))}
            {lines.map((s) => {
              const pts = s.values
                .map((v, i) => (v === null ? null : `${pad.l + i * groupW + groupW / 2},${y(v)}`))
                .filter(Boolean)
                .join(' ');
              return <polyline key={s.key} points={pts} fill="none" stroke={s.color} strokeWidth={2} strokeDasharray="5 4" />;
            })}
          </svg>
          <div className="mt-1 flex flex-wrap gap-3 text-xs text-muted">
            {series.map((s) => (
              <span key={s.key} className="inline-flex items-center gap-1.5">
                <span className="inline-block h-2.5 w-2.5 rounded-sm" style={{ background: s.color }} aria-hidden="true" />
                {s.label}
              </span>
            ))}
          </div>
        </>
      ) : (
        <div className="max-h-72 overflow-auto rounded-lg border border-border">
          <table className="w-full text-left text-xs">
            <thead className="sticky top-0 bg-surface-sunken text-muted">
              <tr>
                <th className="px-3 py-2 font-medium">Period</th>
                {series.map((s) => (
                  <th key={s.key} className="px-3 py-2 text-right font-medium">
                    {s.label} ({unit})
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {categories.map((c, i) => (
                <tr key={c} className="border-t border-border">
                  <td className="px-3 py-1.5">{c}</td>
                  {series.map((s) => (
                    <td key={s.key} className="px-3 py-1.5 text-right tabular-nums">
                      {s.values[i] === null ? <span className="text-danger">Unknown</span> : format(s.values[i] as number)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {caption && <p className="mt-2 text-xs text-muted">{caption}</p>}
    </figure>
  );
}
