import { useState } from "react";
import { ArrowLeft, ArrowRight, Download, Table2 } from "lucide-react";
import type {
  FinanceInput,
  FinanceResult,
} from "@/domain/finance/calculations";
import { Button } from "@/components/ui/Button";
import { useFormat } from "@/i18n";
import { useP02Text } from "@/i18n/p02";
import {
  financeRecords,
  financeMilestones,
  downloadFinanceCsv,
} from "./financeData";
import { FinanceDataTable } from "./FinanceDataTable";
import { YearEnergy, YearWaterfall } from "./YearAnalysis";

export function FinanceDataExplorer({
  finance,
  input,
  projectId,
  scenarioId,
  revision,
  onReturn,
}: {
  finance: FinanceResult;
  input: FinanceInput;
  projectId: string;
  scenarioId: string;
  revision: number;
  onReturn?: () => void;
}) {
  const f = useFormat();
  const copy = useP02Text();
  const rows = financeRecords(finance);
  const finalYear = rows.at(-1)?.year ?? 0;
  const [year, setYear] = useState(Math.min(1, finalYear));
  const [table, setTable] = useState(false);
  const selected = rows.find((row) => row.year === year) ?? rows[0];
  const milestones = financeMilestones(finance, input);
  const money = (value: number | null) =>
    value === null ? copy("Unknown") : f.rm(value, 2);
  return (
    <div className="min-w-0 space-y-4">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold">
            {copy("Your finances, year by year")}
          </h2>
          <p className="mt-1 text-sm text-muted">
            {copy(
              table
                ? "Select a column group or a year to inspect. Export keeps every evaluated field."
                : "Choose a year to understand electricity supply, costs and the return to your business.",
            )}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {onReturn && (
            <Button size="sm" variant="secondary" onClick={onReturn}>
              {copy("Edit assumptions & pathways")}
            </Button>
          )}
          <Button
            size="sm"
            variant="secondary"
            icon={<Download size={14} />}
            onClick={() =>
              downloadFinanceCsv(
                finance,
                `${projectId}-${scenarioId}-r${revision}`,
              )
            }
          >
            {copy("Export CSV")}
          </Button>
        </div>
      </header>
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-md bg-surface-sunken p-3">
        <div className="flex items-center gap-2">
          <Button
            size="sm"
            variant="ghost"
            aria-label="Previous analysis year"
            disabled={selected.year === 0}
            onClick={() => setYear(selected.year - 1)}
            icon={<ArrowLeft size={15} />}
          />
          <label className="flex items-center gap-2 text-sm font-medium">
            {copy("Analysis year")}
            <select
              aria-label={copy("Analysis year")}
              value={selected.year}
              className="min-h-9 rounded-md border border-border bg-surface px-3 py-1.5 text-sm"
              onChange={(e) => setYear(Number(e.target.value))}
            >
              {rows.map((row) => (
                <option key={row.year} value={row.year}>
                  {copy("Year")} {row.year}
                </option>
              ))}
            </select>
          </label>
          <Button
            size="sm"
            variant="ghost"
            aria-label="Next analysis year"
            disabled={selected.year === finalYear}
            onClick={() => setYear(selected.year + 1)}
            icon={<ArrowRight size={15} />}
          />
        </div>
        <Button
          size="sm"
          variant="secondary"
          icon={table ? <ArrowLeft size={14} /> : <Table2 size={14} />}
          onClick={() => setTable((value) => !value)}
        >
          {copy(
            table ? "Back to visual analysis" : "View full financial table",
          )}
        </Button>
      </div>
      {table ? (
        <FinanceDataTable
          rows={rows}
          selectedYear={selected.year}
          onInspect={(year) => {
            setYear(year);
            setTable(false);
          }}
        />
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="border-l-2 border-accent-strong py-1 pl-3">
              <p className="text-xs text-muted">
                {copy(
                  selected.year === 0
                    ? "Initial equity outflow"
                    : "Annual net benefit",
                )}{" "}
                · {copy("Year")} {selected.year}
              </p>
              <p
                className={`mt-1 text-xl font-semibold tabular-nums ${(selected.annualCashflowRm ?? 0) < 0 ? "text-danger" : "text-ink"}`}
              >
                {money(selected.annualCashflowRm)}
              </p>
            </div>
            <div className="border-l-2 border-border-strong py-1 pl-3">
              <p className="text-xs text-muted">
                {copy("Cumulative cashflow")} · {copy("Year")} {selected.year}
              </p>
              <p
                className={`mt-1 text-xl font-semibold tabular-nums ${(selected.cumulativeRm ?? 0) < 0 ? "text-danger" : "text-ink"}`}
              >
                {money(selected.cumulativeRm)}
              </p>
            </div>
          </div>
          <div className="grid min-w-0 items-start gap-4 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
            <YearEnergy row={selected} />
            <YearWaterfall
              row={selected}
              finance={finance}
              hypothetical={input.includeHypotheticalCredits}
            />
          </div>
        </>
      )}
      <section
        aria-label="Lifecycle milestones"
        className="border-t border-border pt-4"
      >
        <h3 className="text-sm font-semibold">
          {copy("Lifecycle milestones")}
        </h3>
        <p className="mt-1 text-xs text-muted">
          {copy(
            "Modelled events, not promised outcomes. Select an event to inspect its year.",
          )}
        </p>
        <ol className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          {milestones.map((event) => (
            <li key={event.id}>
              <button
                type="button"
                className={`h-full w-full border-l-2 px-3 py-2 text-left ${Math.ceil(event.year) === selected.year ? "border-accent-strong bg-accent-soft" : "border-border hover:bg-surface-sunken"}`}
                onClick={() => {
                  setYear(Math.min(finalYear, Math.ceil(event.year)));
                  setTable(false);
                }}
              >
                <span className="text-xs text-muted">
                  {copy("Year")}{" "}
                  {f.number(event.year, Number.isInteger(event.year) ? 0 : 2)}
                </span>
                <span className="mt-1 block text-sm font-medium">
                  {copy(event.label)}
                </span>
                {event.amount !== undefined && (
                  <span className="mt-1 block text-sm tabular-nums">
                    {money(event.amount)}
                  </span>
                )}
                {event.note && (
                  <span className="mt-1 block text-xs leading-relaxed text-muted">
                    {copy(event.note)}
                  </span>
                )}
              </button>
            </li>
          ))}
        </ol>
        {finance.paybackYears === null && (
          <p className="mt-3 text-xs text-muted">
            {copy("Equity break-even unavailable")}:{" "}
            {finance.paybackNotAvailableReason}
          </p>
        )}
        {(finance.financingModel === "LOAN" ||
          finance.financingModel === "MIXED") &&
          input.assumptions.loanMonths / 12 > finalYear && (
            <p className="mt-2 text-xs text-muted">
              {copy(
                "The configured loan term continues beyond this forecast horizon.",
              )}
            </p>
          )}
      </section>
      <p className="text-xs text-muted">
        {copy("Evaluated planning scenario")} · {projectId} / {scenarioId} ·{" "}
        {copy("Revision")} {revision}.{" "}
        {copy(
          "Year 0 is equity only; subsequent values come from the current evaluated timeline.",
        )}
      </p>
    </div>
  );
}
