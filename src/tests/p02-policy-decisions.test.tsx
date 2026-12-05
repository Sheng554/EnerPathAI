import { expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { mockAdapter, services } from "@/services";
import {
  PolicyDecisionSummary,
  PolicyActionChecklist,
} from "@/features/policy/PolicyDecisions";
import { programmeGuide } from "@/features/policy/programmeGuides";
import { CapacitySummary, PolicyChecks } from "@/features/policy/PolicyChecks";

async function evaluated(conflict = false) {
  mockAdapter.setLatency(0);
  const input = (await services.getScenarioDraft("PROJ-A", "P-LOAN"))!;
  if (conflict) input.policyVersionIds = ["ATAP-2026", "SELCO-2026"];
  return (
    await services.evaluateScenario({
      projectId: "PROJ-A",
      scenarioId: "P-LOAN",
      revision: 2,
      inputHash: "UX-TEST",
      scenarioInput: input,
    })
  ).evaluation!;
}
it("explains export conflicts and offers real local selection resolutions", async () => {
  const bundle = await evaluated(true);
  const choose = vi.fn();
  render(
    <PolicyDecisionSummary
      bundle={bundle}
      pending={false}
      selectedCount={2}
      onChooseExport={choose}
    />,
  );
  expect(
    screen.getByRole("heading", {
      name: "Choose one solar export arrangement",
    }),
  ).toBeVisible();
  expect(screen.getByText(/ATAP uses export settlement/)).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: "Keep ATAP" }));
  expect(choose).toHaveBeenCalledWith("ATAP-2026");
  expect(screen.getByText("Not ready to commit")).toBeVisible();
});
it("provides plain-language guides for every canonical programme without asserting eligibility", async () => {
  mockAdapter.setLatency(0);
  for (const record of await services.listPolicyVersions()) {
    const guide = programmeGuide(record);
    expect(guide.what.length).toBeGreaterThan(20);
    expect(guide.benefit.length).toBeGreaterThan(20);
    expect(guide.prepare.length).toBeGreaterThan(20);
  }
});
it("shows prioritised actions with human owners and keeps reference IDs secondary", async () => {
  const bundle = await evaluated();
  render(<PolicyActionChecklist blockers={bundle.blockers} />);
  expect(
    screen.getByRole("list", { name: "Priority action checklist" }),
  ).toBeVisible();
  expect(screen.getAllByRole("listitem")).toHaveLength(
    Math.min(3, bundle.blockers.length),
  );
  expect(screen.getByText(/Finance Partner/)).toBeVisible();
  for (const blocker of bundle.blockers) {
    const ref = screen.queryByText(blocker.id);
    if (ref) expect(ref).not.toBeVisible();
  }
});
it("collapses passed rules and draws only supported capacity comparisons", async () => {
  const bundle = await evaluated();
  render(<PolicyChecks rules={bundle.policy.ruleTrace} />);
  const passed = screen.getByText(/Passed checks/).closest("details")!;
  expect(passed).not.toHaveAttribute("open");
  fireEvent.click(screen.getByText(/Passed checks/));
  fireEvent.click(screen.getByText("Inverter capacity"));
  expect(
    screen.getByRole("img", { name: /Inverter capacity .* applicable limit/ }),
  ).toBeVisible();
});

it("does not draw a capacity limit when the authoritative comparison is unknown", async () => {
  const b = await evaluated();
  const rule = b.policy.ruleTrace.find((rule) => rule.ruleId === "ATAP-AC")!;
  const view = render(
    <CapacitySummary
      rules={[{ ...rule, expected: "Applicable capacity limit unknown" }]}
    />,
  );
  expect(screen.queryByRole("img")).not.toBeInTheDocument();
  view.rerender(<CapacitySummary rules={[rule]} />);
  expect(
    screen.getByRole("img", { name: /Numerical capacity comparison/ }),
  ).toHaveAccessibleName(expect.stringContaining(rule.actual));
});
