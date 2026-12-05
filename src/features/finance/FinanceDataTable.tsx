import { useState } from "react";
import { Tabs } from "@/components/ui/Tabs";
import { useFormat } from "@/i18n";
import { useP02Text } from "@/i18n/p02";
import type { FinanceDataRow } from "./financeData";

type Group = "energy" | "costs" | "cashflow";
const columns: Record<
  Group,
  { key: keyof FinanceDataRow; label: string; unit: string }[]
> = {
  energy: [
    { key: "deliveredGenerationKwh", label: "Solar generation", unit: "kWh" },
    { key: "selfUseKwh", label: "Self-consumption", unit: "kWh" },
    { key: "gridImportKwh", label: "Grid electricity", unit: "kWh" },
  ],
  costs: [
    { key: "avoidedRm", label: "Avoided electricity", unit: "RM" },
    { key: "exportCreditRm", label: "Export credit", unit: "RM" },
    { key: "omRm", label: "O&M", unit: "RM" },
    { key: "debtServiceRm", label: "Loan payments", unit: "RM" },
    { key: "ppaPaymentRm", label: "PPA payments", unit: "RM" },
    { key: "procurementPremiumRm", label: "Procurement premium", unit: "RM" },
    { key: "replacementRm", label: "Replacement", unit: "RM" },
  ],
  cashflow: [
    { key: "initialEquityRm", label: "Initial equity", unit: "RM" },
    { key: "baselineBillRm", label: "Baseline electricity bill", unit: "RM" },
    { key: "modelBillRm", label: "Model electricity bill", unit: "RM" },
    { key: "totalSiteCostRm", label: "Total site cost", unit: "RM" },
  ],
};
export function FinanceDataTable({
  rows,
  selectedYear,
  onInspect,
}: {
  rows: FinanceDataRow[];
  selectedYear: number;
  onInspect: (year: number) => void;
}) {
  const f = useFormat();
  const copy = useP02Text();
  const [group, setGroup] = useState<Group>("energy");
  return (
    <section
      aria-label="Detailed financial records"
      className="min-w-0 space-y-3"
    >
      <div className="flex flex-wrap items-end justify-between gap-3">
        <Tabs
          label="Financial table column groups"
          value={group}
          onChange={setGroup}
          tabs={[
            { value: "energy", label: copy("Energy") },
            { value: "costs", label: copy("Revenue & Costs") },
            { value: "cashflow", label: copy("Cashflow") },
          ]}
        />
        <p className="text-xs text-muted">
          {copy("All modelled years · select a year to analyse it")}
        </p>
      </div>
      <div
        role="region"
        aria-label="Scrollable lifecycle data"
        tabIndex={0}
        className="max-h-[520px] overflow-auto rounded-lg border border-border"
      >
        <table
          aria-label="Full lifecycle financial data"
          className="w-full min-w-[620px] border-separate border-spacing-0 text-right text-xs tabular-nums"
        >
          <thead className="sticky top-0 z-20 bg-surface-sunken text-muted">
            <tr>
              <th
                scope="col"
                className="sticky left-0 z-20 bg-surface-sunken px-3 py-3 text-left font-medium"
              >
                {copy("Year")}
              </th>
              {columns[group].map((col) => (
                <th
                  key={col.key}
                  scope="col"
                  className="min-w-24 px-3 py-3 font-medium"
                >
                  {copy(col.label)}
                  <span className="block text-subtle">{col.unit}</span>
                </th>
              ))}
              <th
                scope="col"
                className="min-w-32 bg-surface-sunken px-3 py-3 font-medium md:sticky md:right-32"
              >
                {copy("Annual cashflow")}
                <span className="block text-subtle">RM</span>
              </th>
              <th
                scope="col"
                className="min-w-32 bg-surface-sunken px-3 py-3 font-medium md:sticky md:right-0"
              >
                {copy("Cumulative cashflow")}
                <span className="block text-subtle">RM</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr
                key={row.year}
                aria-selected={row.year === selectedYear}
                className={
                  row.year === selectedYear ? "bg-accent-soft" : "bg-surface"
                }
              >
                <th
                  scope="row"
                  className="sticky left-0 z-10 border-t border-border bg-inherit px-3 py-2 text-left font-medium"
                >
                  <button
                    type="button"
                    className="text-accent-strong underline decoration-dotted underline-offset-4"
                    aria-label={`Analyse Year ${row.year}`}
                    onClick={() => onInspect(row.year)}
                  >
                    {row.year === 0 ? copy("0 · Initial equity") : row.year}
                  </button>
                </th>
                {columns[group].map((col) => (
                  <td
                    key={col.key}
                    className="border-t border-border px-3 py-2"
                  >
                    {row[col.key] === null
                      ? (row.year === 0 && col.key !== "initialEquityRm") ||
                        (row.year !== 0 && col.key === "initialEquityRm")
                        ? "—"
                        : copy("Unknown")
                      : f.number(row[col.key], 2)}
                  </td>
                ))}
                <td
                  className={`border-t border-border bg-inherit px-3 py-2 font-medium md:sticky md:right-32 ${(row.annualCashflowRm ?? 0) < 0 ? "text-danger" : ""}`}
                >
                  {row.annualCashflowRm === null
                    ? copy("Unknown")
                    : f.number(row.annualCashflowRm, 2)}
                </td>
                <td
                  className={`border-t border-border bg-inherit px-3 py-2 font-medium md:sticky md:right-0 ${(row.cumulativeRm ?? 0) < 0 ? "text-danger" : ""}`}
                >
                  {row.cumulativeRm === null
                    ? copy("Unknown")
                    : f.number(row.cumulativeRm, 2)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-xs text-muted">
        {copy(
          "Year 0 is the initial equity cashflow. A dash means not applicable; unknown financial inputs stay unknown. CSV includes all expense and energy fields, regardless of the selected column group.",
        )}
      </p>
    </section>
  );
}
