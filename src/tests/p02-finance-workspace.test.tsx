import { afterEach, expect, it } from "vitest";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { MemoryRouter, Outlet, Route, Routes } from "react-router-dom";
import FinanceHubPage from "@/features/finance/FinanceHubPage";
import { calculateFinance } from "@/domain/finance/calculations";
import { useP02Drafts, draftKey } from "@/stores/p02Drafts";
import { services, mockAdapter } from "@/services";
import { useProjects } from "@/stores/projects";
import { resetDemo } from "@/stores/reset";

afterEach(() => {
  cleanup();
  act(() => resetDemo());
});
async function mount(scenarioId: string) {
  mockAdapter.setLatency(0);
  useProjects.getState().selectScenario("PROJ-A", scenarioId);
  const project = (await services.listProjects({ role: "BUSINESS" })).find(
    (p) => p.id === "PROJ-A",
  )!;
  render(
    <MemoryRouter
      future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
    >
      <Routes>
        <Route element={<Outlet context={project} />}>
          <Route index element={<FinanceHubPage showHeader={false} />} />
        </Route>
      </Routes>
    </MemoryRouter>,
  );
  await screen.findByLabelText("PV capacity (kWp DC)");
}
it("explains baseline without switching it and exposes dynamically ranked alternatives", async () => {
  await mount("P-BASE");
  expect(
    screen.getByText("Current operations · no new installation"),
  ).toBeVisible();
  expect(screen.getByText(/No investment cashflow/)).toBeVisible();
  expect(useProjects.getState().scenarioSelections["PROJ-A"]).toBe("P-BASE");
  const recommendations = screen.getByRole("complementary", {
    name: "Recommended pathways",
  });
  await within(recommendations).findByText("Solar ATAP + Loan");
  expect(within(recommendations).getAllByRole("article")).toHaveLength(3);
  fireEvent.click(
    within(recommendations).getAllByRole("button", {
      name: "Explore pathway",
    })[0],
  );
  await screen.findByText("RM5,091.14");
  expect(useProjects.getState().scenarioSelections["PROJ-A"]).toBe("P-LOAN");
  expect(screen.queryByRole("table")).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("tab", { name: "Data" }));
  expect(screen.queryByRole("table")).not.toBeInTheDocument();
  fireEvent.click(
    screen.getByRole("button", { name: "View full financial table" }),
  );
  const table = screen.getByRole("table", {
    name: "Full lifecycle financial data",
  });
  expect(within(table).getAllByRole("row")).toHaveLength(27);
  expect(within(table).getByText("0 · Initial equity")).toBeVisible();
  fireEvent.click(screen.getByRole("tab", { name: "Evidence" }));
  expect(screen.getByText("Original CAPEX")).toBeVisible();
});
it("updates recommendations with actual affordability changes and keeps funding gaps visible", async () => {
  await mount("P-LOAN");
  fireEvent.click(screen.getByText("Capital & affordability"));
  fireEvent.change(screen.getByLabelText("Operating reserve (RM)"), {
    target: { value: "0" },
  });
  fireEvent.change(screen.getByLabelText("Available cash (RM)"), {
    target: { value: "50000" },
  });
  await waitFor(() =>
    expect(screen.getAllByText("RM70,000.00").length).toBeGreaterThan(0),
  );
  const recommendations = screen.getByRole("complementary", {
    name: "Recommended pathways",
  });
  await waitFor(() =>
    expect(
      within(recommendations).queryByRole("heading", {
        name: "Solar ATAP + Loan",
      }),
    ).not.toBeInTheDocument(),
  );
  fireEvent.click(screen.getByRole("button", { name: "View all pathways" }));
  await within(recommendations).findByRole("heading", {
    name: "Solar ATAP + Loan",
  });
  expect(
    within(recommendations).getAllByText("Budget blocked").length,
  ).toBeGreaterThan(0);
});
it("presents an edited baseline as an investment when PV is added", async () => {
  await mount("P-BASE");
  fireEvent.change(screen.getByLabelText("PV capacity (kWp DC)"), {
    target: { value: "150" },
  });
  fireEvent.click(screen.getByText("Change financing model"));
  fireEvent.click(screen.getByRole("button", { name: "Use loan model" }));
  await waitFor(() =>
    expect(screen.getAllByText("RM450,000.00").length).toBeGreaterThan(0),
  );
  expect(
    screen.queryByText("Current operations · no new installation"),
  ).not.toBeInTheDocument();
  expect(
    screen.getByText("From savings to net benefit · year one"),
  ).toBeVisible();
});

it("keeps the Data explorer on exact recomputed capacity and loan outputs", async () => {
  await mount("P-LOAN");
  fireEvent.change(screen.getByLabelText("PV capacity (kWp DC)"), {
    target: { value: "150" },
  });
  fireEvent.click(screen.getByText("Financing terms"));
  fireEvent.change(screen.getByLabelText("Loan interest (% nominal annual)"), {
    target: { value: "7" },
  });
  fireEvent.change(screen.getByLabelText("Loan term (months)"), {
    target: { value: "60" },
  });
  const input =
    useP02Drafts.getState().records[draftKey("PROJ-A", "P-LOAN")].input;
  const expected = calculateFinance(input.financeInput);
  const amount = `RM${expected.yearOneNetBenefitRm!.toLocaleString("en-MY", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  await waitFor(() =>
    expect(screen.getAllByText(amount).length).toBeGreaterThan(0),
  );
  fireEvent.click(screen.getByRole("tab", { name: "Data" }));
  expect(screen.getAllByText(amount).length).toBeGreaterThan(0);
  expect(screen.getByText("202,500.00 kWh")).toBeVisible();
  expect(screen.getByText("Loan term ends")).toBeVisible();
  fireEvent.click(
    screen.getByRole("button", { name: "Edit assumptions & pathways" }),
  );
  expect(screen.getByLabelText("PV capacity (kWp DC)")).toHaveValue(150);
});
