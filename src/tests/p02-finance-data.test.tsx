import { calculateFinance } from "@/domain/finance/calculations";
import { afterEach, expect, it, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { services, mockAdapter } from "@/services";
import { FinanceDataExplorer } from "@/features/finance/FinanceDataExplorer";
import {
  financeRecords,
  financeCsv,
  financeMilestones,
} from "@/features/finance/financeData";
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});
async function bundle() {
  mockAdapter.setLatency(0);
  return (
    await services.evaluateScenario({
      projectId: "PROJ-A",
      scenarioId: "P-LOAN",
      revision: 1,
      inputHash: "FIXTURE",
    })
  ).evaluation!;
}
const rm = (value: number) =>
  `RM${value.toLocaleString("en-MY", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
it("analyses the selected year, including initial equity and the real replacement expense", async () => {
  const b = await bundle();
  render(
    <FinanceDataExplorer
      finance={b.finance}
      input={b.scenarioInput.financeInput}
      projectId={b.projectId}
      scenarioId={b.scenarioId}
      revision={b.revision}
    />,
  );
  expect(screen.queryByRole("table")).not.toBeInTheDocument();
  const picker = screen.getByLabelText("Analysis year");
  expect(within(picker).getAllByRole("option")).toHaveLength(26);
  fireEvent.change(picker, { target: { value: "13" } });
  const bridge = screen.getByRole("region", {
    name: "Selected year cashflow breakdown",
  });
  expect(
    within(bridge).getByText(rm(b.finance.timeline[12].replacementRm!)),
  ).toBeVisible();
  expect(
    screen.getByText(rm(b.finance.timeline[12].cumulativeRm!)),
  ).toBeVisible();
  fireEvent.change(picker, { target: { value: "0" } });
  expect(screen.getByText("Initial equity outflow")).toBeVisible();
  expect(
    screen.getAllByText(rm(b.finance.annualCashflows[0]!)).length,
  ).toBeGreaterThan(0);
  expect(screen.getByText(/Energy operations begin in Year 1/)).toBeVisible();
});
it("keeps all years in a secondary grouped table and exports the evaluated records", async () => {
  const b = await bundle();
  render(
    <FinanceDataExplorer
      finance={b.finance}
      input={b.scenarioInput.financeInput}
      projectId={b.projectId}
      scenarioId={b.scenarioId}
      revision={b.revision}
    />,
  );
  fireEvent.click(
    screen.getByRole("button", { name: "View full financial table" }),
  );
  const table = screen.getByRole("table", {
    name: "Full lifecycle financial data",
  });
  expect(within(table).getAllByRole("row")).toHaveLength(27);
  expect(within(table).getAllByRole("columnheader").length).toBeLessThan(8);
  fireEvent.click(screen.getByRole("tab", { name: "Revenue & Costs" }));
  expect(
    within(table).getByRole("columnheader", { name: /Loan payments/ }),
  ).toBeVisible();
  expect(
    within(table).queryByRole("columnheader", { name: /Solar generation/ }),
  ).not.toBeInTheDocument();
  expect(financeRecords(b.finance)[13].replacementRm).toBe(
    b.finance.timeline[12].replacementRm,
  );
  const csv = financeCsv(b.finance).trim().split("\r\n");
  expect(csv).toHaveLength(27);
  expect(csv[1].split(",")[0]).toBe("0");
  expect(csv[1]).toContain(String(b.finance.annualCashflows[0]));
  expect(csv[26].split(",")[0]).toBe("25");
});
it("derives term milestones from edited assumptions without inventing completion beyond the horizon", async () => {
  const b = await bundle();
  const input = structuredClone(b.scenarioInput.financeInput);
  input.assumptions.loanMonths = 60;
  input.assumptions.atapTermYears = 7;
  let events = financeMilestones(calculateFinance(input), input);
  expect(events.find((e) => e.id === "loan")?.year).toBe(5);
  expect(events.find((e) => e.id === "atap")?.year).toBe(7);
  input.assumptions.loanMonths = 360;
  events = financeMilestones(calculateFinance(input), input);
  expect(events.some((e) => e.id === "loan")).toBe(false);
  expect(events.find((e) => e.id === "final")?.amount).toBe(
    calculateFinance(input).cumulativeCashflowRm,
  );
});

it("does not invent contract milestones for a no-investment baseline", async () => {
  mockAdapter.setLatency(0);
  const b = (
    await services.evaluateScenario({
      projectId: "PROJ-A",
      scenarioId: "P-BASE",
      revision: 1,
      inputHash: "FIXTURE",
    })
  ).evaluation!;
  expect(
    financeMilestones(b.finance, b.scenarioInput.financeInput).map(
      (event) => event.id,
    ),
  ).not.toContain("procurement");
  const input = structuredClone(b.scenarioInput.financeInput);
  input.financingModel = "PPA";
  expect(
    financeMilestones(calculateFinance(input), input).map((event) => event.id),
  ).not.toContain("ppa");
});
it("shows missing Year 0 equity as unknown rather than not applicable", async () => {
  const b = await bundle();
  const input = { ...b.scenarioInput.financeInput, systemCapexRm: null };
  render(
    <FinanceDataExplorer
      finance={calculateFinance(input)}
      input={input}
      projectId={b.projectId}
      scenarioId={b.scenarioId}
      revision={b.revision}
    />,
  );
  fireEvent.click(
    screen.getByRole("button", { name: "View full financial table" }),
  );
  fireEvent.click(screen.getByRole("tab", { name: "Cashflow" }));
  const row = screen
    .getByRole("button", { name: "Analyse Year 0" })
    .closest("tr")!;
  expect(within(row).getAllByText("Unknown")).toHaveLength(3);
});

it("exports an actual CSV blob with all evaluated years and the current scenario revision", async () => {
  const b = await bundle();
  const create = vi.fn((_object: Blob | MediaSource) => "blob:enerpath-csv");
  const originalURL = URL;
  vi.stubGlobal(
    "URL",
    class extends originalURL {
      static createObjectURL = create;
      static revokeObjectURL = vi.fn();
    },
  );
  const downloads: string[] = [];
  vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (
    this: HTMLAnchorElement,
  ) {
    downloads.push(this.download);
  });
  render(
    <FinanceDataExplorer
      finance={b.finance}
      input={b.scenarioInput.financeInput}
      projectId={b.projectId}
      scenarioId={b.scenarioId}
      revision={7}
    />,
  );
  fireEvent.click(screen.getByRole("button", { name: "Export CSV" }));
  expect(downloads).toEqual(["EnerPath-PROJ-A-P-LOAN-r7.csv"]);
  const blob = create.mock.calls[0][0] as Blob;
  expect(blob.type).toBe("text/csv;charset=utf-8");
  const text = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsText(blob);
  });
  expect(
    text
      .replace(/^\uFEFF/, "")
      .trim()
      .split("\r\n"),
  ).toHaveLength(27);
  expect(text).toContain(String(b.finance.timeline[0].debtServiceRm));
  expect(text).toContain(String(b.finance.timeline[24].cumulativeRm));
});
