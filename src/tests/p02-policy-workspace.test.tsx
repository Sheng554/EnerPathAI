import { afterEach, expect, it } from "vitest";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  within,
  waitFor,
} from "@testing-library/react";
import { MemoryRouter, Outlet, Route, Routes } from "react-router-dom";
import PolicyCentrePage from "@/features/policy/PolicyCentrePage";
import { services, mockAdapter } from "@/services";
import { resetDemo } from "@/stores/reset";

afterEach(() => {
  cleanup();
  act(() => resetDemo());
});
it("inspects an unselected programme without changing evaluated programmes and discloses its sources", async () => {
  mockAdapter.setLatency(0);
  const project = (await services.listProjects({ role: "BUSINESS" })).find(
    (p) => p.id === "PROJ-A",
  )!;
  render(
    <MemoryRouter
      future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
    >
      <Routes>
        <Route element={<Outlet context={project} />}>
          <Route index element={<PolicyCentrePage />} />
        </Route>
      </Routes>
    </MemoryRouter>,
  );
  const view = await screen.findByRole("button", { name: "View SELCO" });
  const selection = screen.getByRole("checkbox", { name: "Evaluate SELCO" });
  expect(selection).not.toBeChecked();
  fireEvent.click(view);
  expect(selection).not.toBeChecked();
  expect(
    within(screen.getByRole("region", { name: "Policy details" })).getByText(
      "Not evaluated",
    ),
  ).toBeInTheDocument();
  fireEvent.click(screen.getByText("Source and policy details"));
  expect(screen.getByText(/Effective date unknown/)).toBeVisible();
  expect(
    screen.queryByRole("link", { name: "Policy administration" }),
  ).not.toBeInTheDocument();
  fireEvent.change(screen.getByLabelText("Search policies"), {
    target: { value: "no such policy" },
  });
  expect(screen.getByText(/No policy records match/)).toBeVisible();
  expect(
    screen.getByRole("button", { name: /View selected Solar ATAP/ }),
  ).toBeVisible();
});
import { useSession } from "@/stores/session";
import { useP02Drafts } from "@/stores/p02Drafts";
it("evaluates multiple programmes locally, expands checks and clears exploration on demo reset", async () => {
  mockAdapter.setLatency(0);
  const project = (await services.listProjects({ role: "BUSINESS" })).find(
    (p) => p.id === "PROJ-A",
  )!;
  render(
    <MemoryRouter
      future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
    >
      <Routes>
        <Route element={<Outlet context={project} />}>
          <Route index element={<PolicyCentrePage />} />
        </Route>
      </Routes>
    </MemoryRouter>,
  );
  const selection = await screen.findByRole("checkbox", {
    name: "Evaluate SELCO",
  });
  fireEvent.click(selection);
  expect(selection).toBeChecked();
  fireEvent.click(screen.getByRole("button", { name: "View SELCO" }));
  await screen.findByRole("region", { name: "Programme rule checks" });
  expect(screen.queryByText("Not evaluated")).not.toBeInTheDocument();
  expect(useP02Drafts.getState().records).toEqual({});
  act(() => resetDemo());
  expect(
    screen.getByRole("checkbox", { name: "Evaluate SELCO" }),
  ).not.toBeChecked();
  expect(
    screen.queryByText(/What-if exploration · Real evidence/),
  ).not.toBeInTheDocument();
  await screen.findByRole("region", { name: "Programme rule checks" });
});
it("localises the primary policy workspace labels into BM", async () => {
  mockAdapter.setLatency(0);
  useSession.getState().setLang("ms");
  const project = (await services.listProjects({ role: "BUSINESS" })).find(
    (p) => p.id === "PROJ-A",
  )!;
  render(
    <MemoryRouter
      future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
    >
      <Routes>
        <Route element={<Outlet context={project} />}>
          <Route index element={<PolicyCentrePage />} />
        </Route>
      </Routes>
    </MemoryRouter>,
  );
  await screen.findByLabelText("Cari dasar");
  expect(screen.getByText("Program")).toBeVisible();
  expect(
    screen.getByRole("button", { name: "Nilai semula dasar dipilih" }),
  ).toBeVisible();
  act(() => useSession.getState().setLang("en"));
});

it("resolves an ATAP/SELCO conflict through the local programme selection without saving simulated facts", async () => {
  mockAdapter.setLatency(0);
  const project = (await services.listProjects({ role: "BUSINESS" })).find(
    (p) => p.id === "PROJ-A",
  )!;
  render(
    <MemoryRouter
      future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
    >
      <Routes>
        <Route element={<Outlet context={project} />}>
          <Route index element={<PolicyCentrePage />} />
        </Route>
      </Routes>
    </MemoryRouter>,
  );
  fireEvent.click(
    await screen.findByRole("checkbox", { name: "Evaluate SELCO" }),
  );
  fireEvent.click(await screen.findByRole("button", { name: "Keep ATAP" }));
  expect(
    screen.getByRole("checkbox", { name: "Evaluate SELCO" }),
  ).not.toBeChecked();
  expect(
    screen.getByRole("checkbox", { name: "Evaluate Solar ATAP" }),
  ).toBeChecked();
  await waitFor(() =>
    expect(
      screen.queryByRole("heading", {
        name: "Choose one solar export arrangement",
      }),
    ).not.toBeInTheDocument(),
  );
  expect(useP02Drafts.getState().records).toEqual({});
});
