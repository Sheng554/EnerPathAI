import { expect, it } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { FinanceForecast } from "@/features/finance/FinanceForecast";
it("plots signed real values with sparse years and exposes every exact year on demand", () => {
  render(
    <FinanceForecast
      values={Array.from({ length: 26 }, (_, i) =>
        i === 0 ? -120000 : i * 10000,
      )}
      mode="annual"
    />,
  );
  expect(
    screen.getByRole("img", { name: /Annual cashflow/ }),
  ).toBeInTheDocument();
  expect(screen.getByText(/−120k/i)).toBeInTheDocument();
  expect(screen.queryByText("Year 24")).not.toBeInTheDocument();
  fireEvent.change(screen.getByLabelText("Inspect forecast year"), {
    target: { value: "24" },
  });
  expect(screen.getByRole("status")).toHaveTextContent("RM240,000.00");
});
it("explains zeros and keeps unknown gaps explicit", () => {
  const view = render(<FinanceForecast values={[0, 0, 0]} mode="cumulative" />);
  expect(screen.queryByRole("img")).not.toBeInTheDocument();
  expect(screen.getByText(/No investment cashflow/)).toBeVisible();
  view.rerender(<FinanceForecast values={[-10, null, 20]} mode="cumulative" />);
  expect(screen.getByText(/Missing values remain unknown/)).toBeVisible();
  fireEvent.change(screen.getByLabelText("Inspect forecast year"), {
    target: { value: "1" },
  });
  expect(screen.getByText("Unknown")).toBeVisible();
});
it("shows isolated known cumulative points without bridging unknown years", () => {
  render(<FinanceForecast values={[null, 100, null]} mode="cumulative" />);
  const chart = screen.getByRole("img");
  expect(chart.querySelectorAll("circle")).toHaveLength(1);
  expect(chart.querySelector("circle")).toHaveAttribute("data-year", "1");
});
