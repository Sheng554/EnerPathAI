import { useP02Text } from "@/i18n/p02";
import type {
  FinanceInput,
  FinanceResult,
} from "@/domain/finance/calculations";
import { useFormat } from "@/i18n";

export function FinanceBreakdown({
  finance,
  input,
}: {
  finance: FinanceResult;
  input: FinanceInput;
}) {
  const copy = useP02Text();
  const f = useFormat();
  const year = finance.timeline[0];
  const bridge = [
    { label: "Avoided electricity expenditure", value: year?.avoidedRm },
    {
      label: input.includeHypotheticalCredits
        ? "Hypothetical export credit"
        : "Export credit",
      value: year?.exportCreditRm,
    },
    { label: "Operations & maintenance", value: year?.omRm, expense: true },
    { label: "Loan payments", value: year?.debtServiceRm, expense: true },
    { label: "PPA payments", value: year?.ppaPaymentRm, expense: true },
    { label: "GET premium", value: year?.procurementPremiumRm, expense: true },
    { label: "Replacement", value: year?.replacementRm, expense: true },
  ];
  const max = Math.max(1, ...bridge.map((row) => Math.abs(row.value ?? 0)));
  return (
    <div className="space-y-4 border-t border-border pt-4">
      <section aria-label="Year-one benefit breakdown" className="space-y-2">
        <h3 className="text-sm font-semibold">
          {copy("From savings to net benefit · year one")}
        </h3>
        {bridge
          .filter((row) => row.value !== 0)
          .map((row) => (
            <div
              key={row.label}
              className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-3 gap-y-1 text-xs"
            >
              <span className="text-muted">{copy(row.label)}</span>
              <strong className="tabular-nums">
                {row.value == null
                  ? "Unknown"
                  : `${row.expense ? "−" : "+"}${f.rm(row.value, 2)}`}
              </strong>
              <div className="col-span-2 h-1.5 overflow-hidden rounded bg-surface-sunken">
                {row.value != null && (
                  <div
                    className={`h-full rounded ${row.expense ? "bg-danger/70" : "bg-accent-strong"}`}
                    style={{ width: `${(Math.abs(row.value) / max) * 100}%` }}
                  />
                )}
              </div>
            </div>
          ))}
        <div className="flex flex-wrap justify-between gap-2 border-t border-border pt-2 text-sm font-semibold">
          <span>{copy("Net benefit after costs")}</span>
          <span>{f.rm(finance.yearOneNetBenefitRm, 2)}</span>
        </div>
      </section>
      <details className="border-t border-border pt-3">
        <summary className="cursor-pointer text-sm font-semibold">
          {copy("Can I afford the upfront investment?")}
        </summary>
        <div className="mt-3 space-y-2 text-sm">
          {[
            ["Available cash", input.financingCashRm],
            ["Protected operating reserve", input.operatingReserveRm],
            ["Deployable capital", finance.deployableCapitalRm],
            ["Required upfront investment", finance.upfrontRm],
            ["Funding gap", finance.fundingGapRm],
          ].map(([label, value]) => (
            <div
              key={String(label)}
              className="flex flex-wrap justify-between gap-2"
            >
              <span className="text-muted">{copy(String(label))}</span>
              <strong>{f.rm(value as number | null, 2)}</strong>
            </div>
          ))}
          <p
            className={`rounded-md p-2 text-sm ${finance.budgetFeasible === false ? "bg-danger/5 text-danger" : "bg-surface-sunken text-muted"}`}
          >
            {finance.budgetFeasible === null
              ? "Affordability unknown. Supply capital and budget evidence."
              : finance.budgetFeasible
                ? "Within reserve-adjusted capital and approved equity budget."
                : "Budget shortfall. Consider a smaller system, PPA or revising the approved budget; protect operating reserves."}
          </p>
          {finance.loanPrincipalRm !== null &&
            finance.loanPrincipalRm > 0 &&
            finance.systemCapexRm !== null &&
            finance.systemCapexRm > 0 && (
              <div className="space-y-2 pt-2">
                <p className="text-xs text-muted">
                  Financing structure · CAPEX {f.rm(finance.systemCapexRm, 2)}
                </p>
                <div
                  className="flex h-3 overflow-hidden rounded"
                  aria-label="Equity and loan financing"
                >
                  <div
                    className="bg-accent-strong"
                    style={{
                      width: `${((finance.upfrontRm ?? 0) / finance.systemCapexRm) * 100}%`,
                    }}
                  />
                  <div className="flex-1 bg-ink/40" />
                </div>
                <p className="text-xs">
                  Equity {f.rm(finance.upfrontRm, 2)} · Loan{" "}
                  {f.rm(finance.loanPrincipalRm, 2)}
                </p>
              </div>
            )}
        </div>
      </details>
      {finance.financingModel === "PROCUREMENT" && (
        <p className="text-xs text-muted">
          GET is a procurement cost for conditional contractual renewable
          claims. It does not generate on-site electricity or reduce physical
          grid imports.
        </p>
      )}
    </div>
  );
}
