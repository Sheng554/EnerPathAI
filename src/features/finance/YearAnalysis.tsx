import { useFormat } from "@/i18n";
import { useP02Text } from "@/i18n/p02";
import type { FinanceDataRow } from "./financeData";
import type { FinanceResult } from "@/domain/finance/calculations";

export function YearEnergy({ row }: { row: FinanceDataRow }) {
  const f = useFormat();
  const copy = useP02Text();
  const items = [
    {
      label: "Solar generation",
      value: row.deliveredGenerationKwh,
      tone: "bg-accent-strong",
    },
    { label: "Used on site", value: row.selfUseKwh, tone: "bg-success/65" },
    {
      label: "Grid electricity",
      value: row.gridImportKwh,
      tone: "bg-muted/60",
    },
  ];
  const max = Math.max(1, ...items.map((item) => item.value ?? 0));
  return (
    <section
      aria-label="Selected year energy supply"
      className="rounded-lg border border-border p-4"
    >
      <h3 className="text-sm font-semibold">
        {copy("Where your electricity comes from")}
      </h3>
      {row.year === 0 ? (
        <p className="mt-4 text-sm text-muted">
          {copy(
            "Energy operations begin in Year 1. Year 0 records only the upfront investment.",
          )}
        </p>
      ) : (
        <div className="mt-4 space-y-4">
          {items.map((item) => (
            <div key={item.label}>
              <div className="flex flex-wrap justify-between gap-2 text-sm">
                <span className="text-muted">{copy(item.label)}</span>
                <strong className="tabular-nums">
                  {item.value === null
                    ? copy("Unknown")
                    : `${f.number(item.value, 2)} kWh`}
                </strong>
              </div>
              <div className="mt-2 h-3 overflow-hidden rounded bg-surface-sunken">
                {item.value !== null && (
                  <div
                    className={`h-full rounded ${item.tone}`}
                    style={{ width: `${(item.value / max) * 100}%` }}
                  />
                )}
              </div>
            </div>
          ))}
          <p className="text-xs leading-relaxed text-muted">
            {copy(
              "Self-consumption is part of solar generation. Grid electricity supplies the remaining site demand; these three bars are comparisons, not quantities to add together.",
            )}
          </p>
          {row.conditionalProcurementKwh !== null &&
            row.conditionalProcurementKwh > 0 && (
              <p className="rounded bg-surface-sunken p-2 text-xs text-muted">
                {f.number(row.conditionalProcurementKwh, 2)} kWh{" "}
                {copy(
                  "conditional contractual procurement. This does not reduce physical grid electricity.",
                )}
              </p>
            )}
        </div>
      )}
    </section>
  );
}
interface BridgeRow {
  label: string;
  amount: number | null;
  expense?: boolean;
}
/** Running positions draw a waterfall; the displayed net/cumulative totals always come from the engine. */
export function YearWaterfall({
  row,
  finance,
  hypothetical,
}: {
  row: FinanceDataRow;
  finance: FinanceResult;
  hypothetical: boolean;
}) {
  const copy = useP02Text();
  const f = useFormat();
  const rows: BridgeRow[] =
    row.year === 0
      ? [{ label: "Initial equity outflow", amount: row.annualCashflowRm }]
      : [
          { label: "Avoided electricity expenditure", amount: row.avoidedRm },
          {
            label: hypothetical
              ? "Hypothetical export credit"
              : "Export credit",
            amount: row.exportCreditRm,
          },
          {
            label: "Operations & maintenance",
            amount: row.omRm,
            expense: true,
          },
          ...(finance.financingModel === "LOAN" ||
          finance.financingModel === "MIXED"
            ? [
                {
                  label: "Loan payments",
                  amount: row.debtServiceRm,
                  expense: true,
                },
              ]
            : []),
          ...(finance.financingModel === "PPA"
            ? [
                {
                  label: "PPA payments",
                  amount: row.ppaPaymentRm,
                  expense: true,
                },
              ]
            : []),
          ...(finance.financingModel === "PROCUREMENT" ||
          finance.financingModel === "MIXED"
            ? [
                {
                  label: "Procurement costs",
                  amount: row.procurementPremiumRm,
                  expense: true,
                },
              ]
            : []),
          ...(row.replacementRm !== 0
            ? [
                {
                  label: "Equipment replacement",
                  amount: row.replacementRm,
                  expense: true,
                },
              ]
            : []),
        ];
  const complete = rows.every((item) => item.amount !== null);
  let cursor = 0;
  const positioned = rows.map((item) => {
    const start = cursor;
    if (item.amount !== null)
      cursor += item.expense ? -item.amount : item.amount;
    return { ...item, start, end: cursor };
  });
  const min = Math.min(
    0,
    ...positioned.flatMap((item) => [item.start, item.end]),
    row.annualCashflowRm ?? 0,
  );
  const max = Math.max(
    0,
    ...positioned.flatMap((item) => [item.start, item.end]),
    row.annualCashflowRm ?? 0,
  );
  const span = max - min || 1;
  const pct = (value: number) => ((value - min) / span) * 100;
  return (
    <section
      role="region"
      aria-label="Selected year cashflow breakdown"
      className="rounded-lg border border-border p-4"
    >
      <h3 className="text-sm font-semibold">
        {copy(
          row.year === 0
            ? "The upfront investment"
            : "How savings become net benefit",
        )}
      </h3>
      <p className="mt-1 text-xs text-muted">
        {copy("RM · benefits add to the balance; costs reduce it.")}
      </p>
      <div className="mt-4 space-y-3">
        {positioned.map((item) => (
          <div key={item.label}>
            <div className="flex flex-wrap justify-between gap-2 text-sm">
              <span className="text-muted">{copy(item.label)}</span>
              <strong className="tabular-nums">
                {item.amount === null ? copy("Unknown") : f.rm(item.amount, 2)}
                {item.expense && (
                  <span className="ml-1 text-xs font-normal text-muted">
                    {copy("cost")}
                  </span>
                )}
              </strong>
            </div>
            <div className="relative mt-1 h-3 rounded bg-surface-sunken">
              {complete && item.amount !== null && (
                <>
                  <span
                    className="absolute -top-0.5 h-4 border-l border-border-strong"
                    style={{ left: `${pct(0)}%` }}
                  />
                  <span
                    className={`absolute h-full rounded ${item.end < item.start ? "bg-danger/65" : "bg-accent-strong"}`}
                    style={{
                      left: `${pct(Math.min(item.start, item.end))}%`,
                      width: `${(Math.abs(item.end - item.start) / span) * 100}%`,
                    }}
                  />
                </>
              )}
            </div>
          </div>
        ))}
      </div>
      {!complete && (
        <p className="mt-3 text-xs text-muted">
          {copy(
            "Some values are unknown, so a complete waterfall cannot be drawn.",
          )}
        </p>
      )}
      <div className="mt-4 flex flex-wrap justify-between gap-2 border-t border-border pt-3 text-sm font-semibold">
        <span>
          {copy(row.year === 0 ? "Year 0 cashflow" : "Annual net benefit")}
        </span>
        <span
          className={
            (row.annualCashflowRm ?? 0) < 0 ? "text-danger" : "text-ink"
          }
        >
          {row.annualCashflowRm === null
            ? copy("Unknown")
            : f.rm(row.annualCashflowRm, 2)}
        </span>
      </div>
      {hypothetical && row.year > 0 && (
        <p className="mt-2 text-xs text-warning">
          {copy(
            "Includes hypothetical export credit. This is a sensitivity, not confirmed revenue.",
          )}
        </p>
      )}
    </section>
  );
}
