import type {
  FinanceInput,
  FinanceResult,
  FinanceYear,
} from "@/domain/finance/calculations";

export type FinanceDataRow = Omit<
  FinanceYear,
  "procurementPremiumRm" | "conditionalProcurementKwh"
> & {
  procurementPremiumRm: number | null;
  conditionalProcurementKwh: number | null;
  initialEquityRm: number | null;
  annualCashflowRm: number | null;
};
/** Projection only. Every financial total is read from the evaluated result. */
export function financeRecords(finance: FinanceResult): FinanceDataRow[] {
  return [
    {
      year: 0,
      initialEquityRm: finance.upfrontRm,
      annualCashflowRm: finance.annualCashflows[0] ?? null,
      netBenefitRm: finance.annualCashflows[0] ?? null,
      cumulativeRm: finance.annualCashflows[0] ?? null,
      potentialGenerationKwh: null,
      deliveredGenerationKwh: null,
      selfUseKwh: null,
      exportKwh: null,
      curtailmentKwh: null,
      gridImportKwh: null,
      avoidedRm: null,
      exportCreditRm: null,
      baselineBillRm: null,
      modelBillRm: null,
      omRm: null,
      debtServiceRm: null,
      ppaPaymentRm: null,
      procurementPremiumRm: null,
      replacementRm: null,
      totalSiteCostRm: null,
      conditionalProcurementKwh: null,
    },
    ...finance.timeline.map((row) => ({
      ...row,
      initialEquityRm: null,
      annualCashflowRm: finance.annualCashflows[row.year] ?? null,
    })),
  ];
}
export const csvColumns: [keyof FinanceDataRow, string][] = [
  ["year", "Year"],
  ["initialEquityRm", "Initial equity (RM)"],
  ["potentialGenerationKwh", "Potential solar (kWh)"],
  ["deliveredGenerationKwh", "Delivered solar (kWh)"],
  ["selfUseKwh", "Self consumption (kWh)"],
  ["exportKwh", "Export (kWh)"],
  ["curtailmentKwh", "Curtailment (kWh)"],
  ["gridImportKwh", "Grid electricity (kWh)"],
  ["avoidedRm", "Avoided electricity expenditure (RM)"],
  ["exportCreditRm", "Export credit (RM)"],
  ["baselineBillRm", "Baseline electricity bill (RM)"],
  ["modelBillRm", "Model electricity bill (RM)"],
  ["omRm", "Operations and maintenance (RM)"],
  ["debtServiceRm", "Loan payments (RM)"],
  ["ppaPaymentRm", "PPA payments (RM)"],
  ["procurementPremiumRm", "Procurement premium (RM)"],
  ["replacementRm", "Replacement (RM)"],
  ["annualCashflowRm", "Annual cashflow (RM)"],
  ["cumulativeRm", "Cumulative cashflow (RM)"],
  ["totalSiteCostRm", "Total site cost (RM)"],
  ["conditionalProcurementKwh", "Conditional procurement (kWh)"],
];
export function financeCsv(finance: FinanceResult): string {
  return (
    [
      csvColumns.map(([, label]) => label).join(","),
      ...financeRecords(finance).map((row) =>
        csvColumns.map(([key]) => row[key] ?? "").join(","),
      ),
    ].join("\r\n") + "\r\n"
  );
}
export function downloadFinanceCsv(finance: FinanceResult, reference: string) {
  const url = URL.createObjectURL(
    new Blob(["\uFEFF", financeCsv(finance)], {
      type: "text/csv;charset=utf-8",
    }),
  );
  const a = document.createElement("a");
  a.href = url;
  a.download = `EnerPath-${reference.replace(/[^a-zA-Z0-9_-]/g, "-")}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 0);
}
export interface FinanceMilestone {
  id: string;
  year: number;
  label: string;
  amount?: number | null;
  note?: string;
}
export function financeMilestones(
  finance: FinanceResult,
  input: FinanceInput,
): FinanceMilestone[] {
  const finalYear = finance.timeline.at(-1)?.year ?? 0;
  const events: FinanceMilestone[] = [
    {
      id: "initial",
      year: 0,
      label: "Initial equity",
      amount: finance.annualCashflows[0],
    },
  ];
  const first = finance.timeline.find((row) => row.year === 1);
  if (first)
    events.push({
      id: "first",
      year: 1,
      label: "First-year net benefit",
      amount: first.netBenefitRm,
    });
  if (finance.paybackYears !== null && finance.paybackYears <= finalYear)
    events.push({
      id: "payback",
      year: finance.paybackYears,
      label: "Equity break-even",
      note: "Calculated equity recovery, not guaranteed returns.",
    });
  const loanEnd = input.assumptions.loanMonths / 12;
  if (
    (finance.financingModel === "LOAN" || finance.financingModel === "MIXED") &&
    finance.timeline.some(
      (row) => row.debtServiceRm !== null && row.debtServiceRm > 0,
    ) &&
    loanEnd <= finalYear
  )
    events.push({
      id: "loan",
      year: loanEnd,
      label: "Loan term ends",
      note: `${input.assumptions.loanMonths} modelled monthly payments.`,
    });
  const atapEnd = input.assumptions.atapTermYears ?? input.energy.atapTermYears;
  if (
    input.energy.exportArrangement === "ATAP" &&
    finance.timeline.some(
      (row) =>
        row.potentialGenerationKwh !== null && row.potentialGenerationKwh > 0,
    ) &&
    atapEnd != null &&
    atapEnd > 0 &&
    atapEnd <= finalYear
  )
    events.push({
      id: "atap",
      year: atapEnd,
      label: "ATAP modelled term ends",
      note: "Subsequent operation follows the modelled zero-export treatment.",
    });
  if (
    finance.financingModel === "PPA" &&
    finance.timeline.some(
      (row) =>
        row.deliveredGenerationKwh !== null && row.deliveredGenerationKwh > 0,
    ) &&
    input.assumptions.ppaTermYears > 0 &&
    input.assumptions.ppaTermYears <= finalYear
  )
    events.push({
      id: "ppa",
      year: input.assumptions.ppaTermYears,
      label: "PPA term ends",
      note: "No post-contract solar benefit or asset transfer is assumed.",
    });
  if (
    (finance.financingModel === "PROCUREMENT" ||
      finance.financingModel === "MIXED") &&
    finance.timeline.some((row) => row.conditionalProcurementKwh > 0) &&
    input.assumptions.procurementTermYears > 0 &&
    input.assumptions.procurementTermYears <= finalYear
  )
    events.push({
      id: "procurement",
      year: input.assumptions.procurementTermYears,
      label: input.assumptions.procurementRenews
        ? "Procurement renewal assumed"
        : "Procurement term ends",
      note: input.assumptions.procurementRenews
        ? "Continuation is a modelling assumption; future certificate rights are unconfirmed."
        : "Modelled procurement stops after this term.",
    });
  const replacement = finance.timeline.find(
    (row) =>
      row.year === input.assumptions.replacementYear && row.replacementRm !== 0,
  );
  if (replacement)
    events.push({
      id: "replacement",
      year: replacement.year,
      label: "Equipment replacement",
      amount: replacement.replacementRm,
    });
  if (finalYear > 0)
    events.push({
      id: "final",
      year: finalYear,
      label: "Final cumulative cashflow",
      amount: finance.cumulativeCashflowRm,
    });
  return events.sort((a, b) => a.year - b.year);
}
