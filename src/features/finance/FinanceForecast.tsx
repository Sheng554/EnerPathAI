import { useP02Text } from "@/i18n/p02";
import { useEffect, useRef, useState } from "react";
import { useFormat } from "@/i18n";

/** Presentation only: no model calculations, interpolation, or substitution for missing values. */
export function FinanceForecast({
  values,
  mode,
}: {
  values: (number | null)[];
  mode: "annual" | "cumulative";
}) {
  const copy = useP02Text();
  const f = useFormat();
  const [year, setYear] = useState(0);
  const plotRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(640);
  const exactYear = Math.min(year, Math.max(0, values.length - 1));
  const known = values.filter(
    (v): v is number => v !== null && Number.isFinite(v),
  );
  const hasPlot =
    known.length > 0 &&
    !(known.length === values.length && known.every((v) => v === 0));
  useEffect(() => {
    if (!hasPlot || !plotRef.current || typeof ResizeObserver === "undefined")
      return;
    const observer = new ResizeObserver((entries) => {
      const measured = entries[0]?.contentRect.width;
      if (measured) setWidth(Math.max(260, measured));
    });
    observer.observe(plotRef.current);
    return () => observer.disconnect();
  }, [hasPlot]);
  if (known.length === values.length && known.every((v) => v === 0))
    return (
      <div className="flex min-h-48 flex-col justify-center rounded-md bg-surface-sunken p-5">
        <p className="text-sm font-semibold">
          {copy("No investment cashflow to plot")}
        </p>
        <p className="mt-2 text-sm text-muted">
          All modelled investment cashflows are zero. Explore another pathway or
          inspect the assumptions to compare costs and benefits.
        </p>
      </div>
    );
  if (!known.length)
    return (
      <p className="rounded-md bg-surface-sunken p-5 text-sm text-muted">
        Forecast unavailable. Cashflows are unknown until the missing inputs are
        supplied.
      </p>
    );
  const min = Math.min(0, ...known),
    max = Math.max(0, ...known);
  const range = max - min || 1;
  const y = (v: number) => 194 - ((v - min) / range) * 166;
  const x = (i: number) =>
    65 + (i / Math.max(1, values.length - 1)) * (width - 100);
  const ticks = [
    ...new Set([
      0,
      ...values.map((_, i) => i).filter((i) => i > 0 && i % 5 === 0),
      values.length - 1,
    ]),
  ];
  const money = (v: number) =>
    `${v < 0 ? "−" : ""}${new Intl.NumberFormat("en-MY", { notation: "compact", maximumFractionDigits: 1 }).format(Math.abs(v))}`;
  const segments: string[] = [];
  let segment = "";
  values.forEach((v, i) => {
    if (v === null || !Number.isFinite(v)) {
      if (segment) segments.push(segment);
      segment = "";
    } else segment += `${segment ? " L" : "M"}${x(i)},${y(v)}`;
  });
  if (segment) segments.push(segment);
  return (
    <div ref={plotRef} className="min-w-0 space-y-2">
      <svg
        viewBox={`0 0 ${width} 234`}
        role="img"
        aria-label={`${mode === "annual" ? "Annual" : "Cumulative"} cashflow in RM; negative values below zero`}
        className="w-full"
      >
        {[max, 0, min]
          .filter((v, i, a) => a.indexOf(v) === i)
          .map((v) => (
            <g key={v}>
              <line
                x1="65"
                x2={width - 30}
                y1={y(v)}
                y2={y(v)}
                stroke="var(--color-border)"
                strokeDasharray={v === 0 ? undefined : "3 4"}
              />
              <text
                x="57"
                y={y(v) + 4}
                textAnchor="end"
                fontSize="11"
                fill="var(--color-muted)"
              >
                {money(v)}
              </text>
            </g>
          ))}
        {mode === "cumulative"
          ? segments.map((d, i) => (
              <path
                key={i}
                d={d}
                fill="none"
                stroke="var(--color-accent-strong)"
                strokeWidth="2.5"
              />
            ))
          : values.map((v, i) =>
              v === null || !Number.isFinite(v) ? null : (
                <rect
                  key={i}
                  x={
                    x(i) -
                    Math.min(10, ((width - 100) / values.length) * 0.6) / 2
                  }
                  y={Math.min(y(v), y(0))}
                  width={Math.min(10, ((width - 100) / values.length) * 0.6)}
                  height={Math.max(1, Math.abs(y(v) - y(0)))}
                  fill={
                    v < 0 ? "var(--color-danger)" : "var(--color-accent-strong)"
                  }
                >
                  <title>
                    Year {i}: {f.rm(v, 2)}
                  </title>
                </rect>
              ),
            )}
        {ticks.map((i) => (
          <text
            key={i}
            x={x(i)}
            y="218"
            textAnchor="middle"
            fontSize="11"
            fill="var(--color-muted)"
          >
            {i}
          </text>
        ))}
        <text
          x={width / 2}
          y="233"
          textAnchor="middle"
          fontSize="11"
          fill="var(--color-muted)"
        >
          {copy("Forecast year")}
        </text>
        {mode === "cumulative" &&
          values.map((v, i) =>
            v === null || !Number.isFinite(v) ? null : (
              <circle
                key={i}
                data-year={i}
                cx={x(i)}
                cy={y(v)}
                r={2.5}
                fill="var(--color-accent-strong)"
              >
                <title>
                  Year {i}: {f.rm(v, 2)}
                </title>
              </circle>
            ),
          )}
      </svg>
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-md bg-surface-sunken p-3 text-sm">
        <label className="flex items-center gap-2">
          {copy("Inspect forecast year")}
          <select
            aria-label={copy("Inspect forecast year")}
            className="rounded border border-border bg-surface px-2 py-1"
            value={exactYear}
            onChange={(e) => setYear(Number(e.target.value))}
          >
            {values.map((_, i) => (
              <option key={i} value={i}>
                {i}
              </option>
            ))}
          </select>
        </label>
        <output className="font-semibold tabular-nums">
          {values[exactYear] === null ? "Unknown" : f.rm(values[exactYear], 2)}
        </output>
      </div>
      {known.length !== values.length && (
        <p className="text-xs text-muted">
          Missing values remain unknown; gaps are not connected.
        </p>
      )}
    </div>
  );
}
