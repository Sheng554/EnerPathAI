import { useP02Text } from "@/i18n/p02";
import { PolicyImpactNotice } from "@/features/policy/PolicyImpactNotice";
import {
  useEffect,
  useRef,
  useState,
  type ReactNode,
  type ComponentProps,
} from "react";
import { useOutletContext } from "react-router-dom";
import type { ProjectSummary } from "@/contracts/domain";
import type {
  FinanceInput,
  FinancingModel,
} from "@/domain/finance/calculations";
import type { ScenarioDraftInput } from "@/services/contracts/ServiceAdapter";
import { services } from "@/services";
import { useAsync } from "@/hooks/useAsync";
import { useP02ScenarioDraft } from "@/hooks/useP02ScenarioDraft";
import { clearScenarioDraft, saveScenarioDraft } from "@/stores/p02Drafts";
import { useProjects } from "@/stores/projects";
import { useAssessment } from "@/stores/assessment";
import { useFormat, useT } from "@/i18n";
import { Badge } from "@/components/ui/Badge";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Card, CardBody, CardHeader, PageHeader } from "@/components/ui/Card";
import {
  SelectInput,
  TextInput as SharedTextInput,
} from "@/components/ui/Field";
import { FinanceForecast } from "./FinanceForecast";
import { FinanceBreakdown } from "./FinanceBreakdown";
import { pathwayName } from "./presentation";
import { Tabs } from "@/components/ui/Tabs";
import { SimulationBanner } from "@/components/evidence/SimulationBanner";
import {
  EmptyState,
  ErrorState,
  LoadingBlock,
} from "@/components/feedback/States";

const numberValue = (value: string, current: number): number => {
  if (value.trim() === "") return current;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : current;
};

export default function FinanceHubPage({
  showHeader = true,
}: {
  showHeader?: boolean;
}) {
  const copy = useP02Text();
  const project = useOutletContext<ProjectSummary>();
  const f = useFormat();
  const t = useT();
  const selectedScenarioId = useProjects(
    (state) =>
      state.scenarioSelections[project.id] ?? project.selectedScenarioId,
  );
  const selectScenario = useProjects((state) => state.selectScenario);
  const assessmentDraft = useAssessment((state) => state.drafts[project.id]);
  const [view, setView] = useState<
    "outlook" | "sensitivity" | "data" | "evidence"
  >("outlook");
  const [chartMode, setChartMode] = useState<"cumulative" | "annual">(
    "cumulative",
  );
  const [allPathways, setAllPathways] = useState(false);
  const [revisionBump, setRevisionBump] = useState(0);
  const scenario = useP02ScenarioDraft(
    project.id,
    selectedScenarioId,
    assessmentDraft,
    undefined,
    revisionBump,
  );
  const pathways = useAsync(
    (_signal) =>
      services.enumeratePathways(
        project.id,
        scenario.scenarioInput?.objective,
        scenario.scenarioInput
          ? { scenarioId: selectedScenarioId, input: scenario.scenarioInput }
          : undefined,
      ),
    [project.id, selectedScenarioId, scenario.request?.inputHash],
    !!project.id,
  );
  const futureCases = useAsync(
    (_signal) => services.getFutureDemandCases(project.id),
    [project.id],
    project.mode === "FUTURE",
  );
  const currentBundle = scenario.evaluation.response?.evaluation;
  const lastBundle = useRef(currentBundle);
  if (currentBundle) lastBundle.current = currentBundle;
  const bundle =
    currentBundle ??
    (lastBundle.current?.projectId === project.id &&
    lastBundle.current?.scenarioId === selectedScenarioId
      ? lastBundle.current
      : undefined);
  const calculating =
    scenario.evaluation.status === "loading" ||
    scenario.evaluation.status === "idle";
  const original = useAsync(
    () =>
      services.evaluateScenario({
        projectId: project.id,
        scenarioId: selectedScenarioId,
        revision: 1,
        inputHash: "FIXTURE",
      }),
    [project.id, selectedScenarioId],
  );
  const originalEvaluation =
    original.status === "success" ? original.data.evaluation : undefined;

  function updateFinance(change: (input: FinanceInput) => void) {
    if (!scenario.scenarioInput) return;
    const next = structuredClone(scenario.scenarioInput);
    change(next.financeInput);
    saveScenarioDraft(project.id, selectedScenarioId, next);
  }

  function updateInput(change: (input: ScenarioDraftInput) => void) {
    if (!scenario.scenarioInput) return;
    const next = structuredClone(scenario.scenarioInput);
    change(next);
    saveScenarioDraft(project.id, selectedScenarioId, next);
  }

  const input = scenario.scenarioInput;
  if (scenario.base.status === "loading" || scenario.base.status === "idle")
    return <LoadingBlock rows={6} />;
  if (scenario.base.status === "error")
    return (
      <ErrorState error={scenario.base.error} onRetry={scenario.base.reload} />
    );
  if (!input)
    return (
      <EmptyState
        title="Finance model unavailable"
        body="The current service adapter has no typed scenario input for this project."
      />
    );
  if (!bundle && scenario.evaluation.status === "error")
    return (
      <ErrorState
        error={scenario.evaluation.error}
        onRetry={() => scenario.base.reload()}
      />
    );
  if (!bundle) return <LoadingBlock rows={6} />;

  const finance = bundle.finance;
  const annual = finance.annualCashflows;
  let cumulative = 0;
  const cumulativeEquity = annual.map((flow) => {
    cumulative = flow === null ? Number.NaN : cumulative + flow;
    return Number.isFinite(cumulative) ? cumulative : null;
  });

  // A baseline can be edited into an investment without changing its identity.
  const baseline =
    finance.systemCapexRm === 0 &&
    finance.upfrontRm === 0 &&
    annual.every((flow) => flow === 0);
  const firstYear = finance.timeline[0];
  const recommendedIds =
    pathways.status === "success"
      ? pathways.data.recommendations.map((item) => item.scenarioId)
      : [];
  const candidates =
    pathways.status === "success"
      ? allPathways
        ? pathways.data.candidates.filter((c) => c.kind !== "BASELINE")
        : recommendedIds
            .map((id) =>
              pathways.data.candidates.find((c) => c.scenarioId === id),
            )
            .filter((c): c is NonNullable<typeof c> => !!c)
      : [];

  return (
    <div className="min-w-0 space-y-4 pb-16">
      {showHeader && (
        <PageHeader
          eyebrow={`${project.name} · ${selectedScenarioId}`}
          title={t("nav.finance")}
          actions={
            <ButtonLink to={`/app/projects/${project.id}/policy`}>
              Policy Centre
            </ButtonLink>
          }
        />
      )}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-surface p-3">
        <div>
          <p className="text-xs text-muted">
            Currently modelling ·{" "}
            {scenario.edited
              ? "Editable draft"
              : bundle.historicalSnapshot
                ? "Saved snapshot · editable copy"
                : "Canonical scenario"}
          </p>
          <p className="mt-1 text-sm font-semibold">
            {copy(pathwayName(selectedScenarioId))}{" "}
            <span className="font-normal text-muted">
              · {input.financeInput.financingModel.toLowerCase()}
            </span>
          </p>
        </div>
        <Button
          size="sm"
          variant="secondary"
          onClick={() => {
            clearScenarioDraft(project.id, selectedScenarioId);
            setRevisionBump((value) => value + 1);
          }}
        >
          {t("p02.resetInputs")}
        </Button>
      </div>
      {calculating && (
        <p role="status" className="text-sm text-muted">
          Recalculating — displayed results are from the previous accepted
          revision. Inputs remain editable.
        </p>
      )}
      {scenario.evaluation.status === "error" && (
        <ErrorState
          error={scenario.evaluation.error}
          onRetry={() => setRevisionBump((value) => value + 1)}
        />
      )}
      <PolicyImpactNotice
        updates={scenario.policyUpdates}
        onReevaluate={scenario.applyPolicyUpdates}
      />
      {scenario.edited && (
        <SimulationBanner kind="warning">
          Edited planning draft · revision {scenario.request?.revision}. No bank
          offer or saved application is changed.
        </SimulationBanner>
      )}
      {baseline ? (
        <Card>
          <CardBody className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-semibold">
                {copy("Current operations · no new installation")}
              </h2>
              <p className="mt-1 text-sm text-muted">
                No investment is proposed. Investment returns are not
                applicable; compare a recommended pathway below.
              </p>
            </div>
            <div className="flex flex-wrap gap-6">
              <SummaryValue
                label={copy("Annual electricity demand")}
                value={`${f.number(input.financeInput.energy.annualDemandKwh, 0)} kWh`}
              />
              <SummaryValue
                label={copy("Year-one electricity expenditure")}
                value={f.rm(firstYear?.baselineBillRm, 2)}
              />
            </div>
          </CardBody>
        </Card>
      ) : (
        <div
          aria-label="Investment summary"
          aria-busy={calculating}
          className="grid grid-cols-2 gap-3 lg:grid-cols-3 min-[1440px]:grid-cols-6"
        >
          <Metric
            label={copy("Upfront investment")}
            value={f.rm(finance.upfrontRm, 2)}
            hint={
              <span>
                System CAPEX <strong>{f.rm(finance.systemCapexRm, 2)}</strong>
              </span>
            }
          />
          <Metric
            label={
              finance.financingModel === "PPA"
                ? "Year-one PPA payments"
                : finance.financingModel === "PROCUREMENT"
                  ? "Annual GET premium"
                  : "Monthly repayment"
            }
            value={f.rm(
              finance.financingModel === "PPA"
                ? firstYear?.ppaPaymentRm
                : finance.financingModel === "PROCUREMENT"
                  ? firstYear?.procurementPremiumRm
                  : finance.monthlyDebtRm,
              2,
            )}
          />
          <Metric
            label={copy("Net benefit · year one")}
            value={f.rm(finance.yearOneNetBenefitRm, 2)}
            tone={(finance.yearOneNetBenefitRm ?? 0) < 0 ? "danger" : "neutral"}
          />
          <Metric
            label={copy("Equity payback")}
            value={
              finance.paybackYears === null
                ? "Not applicable / unavailable"
                : `${f.number(finance.paybackYears, 2)} years`
            }
          />
          <Metric label={copy("25-year NPV")} value={f.rm(finance.npvRm, 2)} />
          <Metric
            label={copy("Funding gap")}
            value={
              finance.fundingGapRm === null
                ? "Unknown"
                : f.rm(finance.fundingGapRm, 2)
            }
            tone={(finance.fundingGapRm ?? 0) > 0 ? "danger" : "neutral"}
          />
        </div>
      )}
      <div className="grid min-w-0 gap-4 xl:grid-cols-[minmax(230px,0.62fr)_minmax(0,1.38fr)] min-[1440px]:grid-cols-[minmax(240px,0.65fr)_minmax(0,1.35fr)_minmax(270px,0.75fr)]">
        <Card className="min-w-0 self-start">
          <CardHeader
            title={copy("Scenario controls")}
            subtitle={copy("Changes update this planning draft")}
          />
          <CardBody className="space-y-4">
            <fieldset className="space-y-3">
              <legend className="mb-3 text-sm font-semibold">
                {copy("System configuration")}
              </legend>{" "}
              <TextInput
                label={copy("PV capacity (kWp DC)")}
                type="number"
                min={0}
                step={10}
                value={input.financeInput.energy.generation.capacityKwp ?? ""}
                onChange={(event) =>
                  updateInput((next) => {
                    const value = numberValue(
                      event.target.value,
                      next.financeInput.energy.generation.capacityKwp ?? 0,
                    );
                    const old =
                      next.financeInput.energy.generation.capacityKwp ?? 0;
                    const ratio =
                      old > 0
                        ? (next.financeInput.energy.inverterCapacityKwac ??
                            old * 0.9) / old
                        : 0.9;
                    next.financeInput.energy.generation.capacityKwp = value;
                    next.financeInput.energy.inverterCapacityKwac =
                      value * ratio;
                    next.policyInput.acCapacityKw = value * ratio;
                    next.financeInput.systemCapexRm = undefined;
                    next.layoutDraft = undefined;
                  })
                }
              />{" "}
              <TextInput
                label="Annual electricity demand (kWh)"
                type="number"
                min={0}
                step={10000}
                value={input.financeInput.energy.annualDemandKwh ?? ""}
                onChange={(event) =>
                  updateInput((next) => {
                    const value = numberValue(
                      event.target.value,
                      next.financeInput.energy.annualDemandKwh ?? 0,
                    );
                    const previous =
                      next.financeInput.energy.annualDemandKwh ?? 0;
                    next.financeInput.energy.annualDemandKwh = value;
                    next.financeInput.energy.monthlyDemandKwh =
                      previous > 0 && next.financeInput.energy.monthlyDemandKwh
                        ? next.financeInput.energy.monthlyDemandKwh.map(
                            (month) => (month * value) / previous,
                          )
                        : Array(12).fill(value / 12);
                  })
                }
              />{" "}
              <TextInput
                label={copy("Mean/declared demand (kW)")}
                type="number"
                min={0}
                step={10}
                value={input.policyInput.meanOrDeclaredDemandKw ?? ""}
                onChange={(event) =>
                  updateInput((next) => {
                    next.policyInput.meanOrDeclaredDemandKw = numberValue(
                      event.target.value,
                      next.policyInput.meanOrDeclaredDemandKw ?? 0,
                    );
                  })
                }
              />{" "}
              {project.mode === "FUTURE" &&
                futureCases.status === "success" && (
                  <SelectInput
                    label="Future development demand case"
                    value={String(
                      input.financeInput.energy.annualDemandKwh ?? "",
                    )}
                    onChange={(event) => {
                      const selected = futureCases.data.find(
                        (item) => String(item.demandKwh) === event.target.value,
                      );
                      if (!selected) return;
                      updateInput((next) => {
                        const old =
                          next.financeInput.energy.annualDemandKwh ?? 0;
                        next.financeInput.energy.annualDemandKwh =
                          selected.demandKwh;
                        next.financeInput.energy.monthlyDemandKwh =
                          old > 0 && next.financeInput.energy.monthlyDemandKwh
                            ? next.financeInput.energy.monthlyDemandKwh.map(
                                (month) => (month * selected.demandKwh) / old,
                              )
                            : Array(12).fill(selected.demandKwh / 12);
                        next.policyInput.meanOrDeclaredDemandKw =
                          selected.declaredMdKwAssumed;
                      });
                    }}
                    options={futureCases.data.map((item, index) => ({
                      value: String(item.demandKwh),
                      label: `${["Low", "Base", "High"][index] ?? "Demand"} · ${f.number(item.demandKwh, 0)} kWh/year · MD ${f.number(item.declaredMdKwAssumed, 0)} kW`,
                    }))}
                  />
                )}
            </fieldset>
            <details className="border-t border-border pt-3">
              <summary className="cursor-pointer text-sm font-semibold">
                {copy("Capital & affordability")}
              </summary>
              <div className="mt-3 space-y-3">
                {" "}
                <TextInput
                  label="Available cash (RM)"
                  type="number"
                  min={0}
                  step={10000}
                  value={input.financeInput.financingCashRm ?? ""}
                  onChange={(event) =>
                    updateFinance((draft) => {
                      draft.financingCashRm = numberValue(
                        event.target.value,
                        draft.financingCashRm ?? 0,
                      );
                    })
                  }
                />{" "}
                <TextInput
                  label="Operating reserve (RM)"
                  type="number"
                  min={0}
                  step={10000}
                  value={input.financeInput.operatingReserveRm ?? ""}
                  onChange={(event) =>
                    updateFinance((draft) => {
                      draft.operatingReserveRm = numberValue(
                        event.target.value,
                        draft.operatingReserveRm ?? 0,
                      );
                    })
                  }
                />{" "}
                <TextInput
                  label="Approved equity budget (RM)"
                  type="number"
                  min={0}
                  step={10000}
                  value={input.financeInput.approvedEquityBudgetRm ?? ""}
                  onChange={(event) =>
                    updateFinance((draft) => {
                      draft.approvedEquityBudgetRm = numberValue(
                        event.target.value,
                        draft.approvedEquityBudgetRm ?? 0,
                      );
                    })
                  }
                />{" "}
                <TextInput
                  label="CAPEX (RM/kWp)"
                  type="number"
                  min={0}
                  step={100}
                  value={input.financeInput.assumptions.capexRmPerKwp}
                  onChange={(event) =>
                    updateFinance((draft) => {
                      draft.assumptions.capexRmPerKwp = numberValue(
                        event.target.value,
                        draft.assumptions.capexRmPerKwp,
                      );
                      draft.systemCapexRm = undefined;
                    })
                  }
                />
              </div>
            </details>
            <details className="border-t border-border pt-3">
              <summary className="cursor-pointer text-sm font-semibold">
                {copy("Financing terms")}
              </summary>
              <div className="mt-3 space-y-3">
                {" "}
                <TextInput
                  label="Loan interest (% nominal annual)"
                  type="number"
                  min={0}
                  max={100}
                  step={0.1}
                  value={input.financeInput.assumptions.loanAnnualRate * 100}
                  onChange={(event) =>
                    updateFinance((draft) => {
                      draft.assumptions.loanAnnualRate =
                        numberValue(
                          event.target.value,
                          draft.assumptions.loanAnnualRate * 100,
                        ) / 100;
                    })
                  }
                />{" "}
                <TextInput
                  label="Loan fraction (%)"
                  type="number"
                  min={0}
                  max={100}
                  step={1}
                  value={input.financeInput.assumptions.loanFraction * 100}
                  onChange={(event) =>
                    updateFinance((draft) => {
                      draft.assumptions.loanFraction =
                        numberValue(
                          event.target.value,
                          draft.assumptions.loanFraction * 100,
                        ) / 100;
                    })
                  }
                />{" "}
                <TextInput
                  label="Loan term (months)"
                  type="number"
                  min={1}
                  step={12}
                  value={input.financeInput.assumptions.loanMonths}
                  onChange={(event) =>
                    updateFinance((draft) => {
                      draft.assumptions.loanMonths = Math.max(
                        1,
                        Math.round(
                          numberValue(
                            event.target.value,
                            draft.assumptions.loanMonths,
                          ),
                        ),
                      );
                    })
                  }
                />{" "}
                <TextInput
                  label={copy("PPA price (RM/kWh)")}
                  type="number"
                  min={0}
                  step={0.01}
                  value={input.financeInput.assumptions.ppaRateRmPerKwh}
                  onChange={(event) =>
                    updateFinance((draft) => {
                      draft.assumptions.ppaRateRmPerKwh = numberValue(
                        event.target.value,
                        draft.assumptions.ppaRateRmPerKwh,
                      );
                    })
                  }
                />{" "}
                <TextInput
                  label={copy("GET premium (RM/kWh)")}
                  type="number"
                  min={0}
                  step={0.01}
                  value={
                    input.financeInput.assumptions.procurementPremiumRmPerKwh
                  }
                  onChange={(event) =>
                    updateFinance((draft) => {
                      draft.assumptions.procurementPremiumRmPerKwh =
                        numberValue(
                          event.target.value,
                          draft.assumptions.procurementPremiumRmPerKwh,
                        );
                    })
                  }
                />
              </div>
            </details>
            <details className="border-t border-border pt-3">
              <summary className="cursor-pointer text-sm font-semibold">
                {copy("Advanced assumptions")}
              </summary>
              <div className="mt-3 space-y-3">
                {" "}
                <TextInput
                  label="Avoidable energy rate (RM/kWh)"
                  type="number"
                  min={0}
                  step={0.01}
                  value={
                    input.financeInput.assumptions.avoidableRateRmPerKwh ?? ""
                  }
                  onChange={(event) =>
                    updateFinance((draft) => {
                      draft.assumptions.avoidableRateRmPerKwh = numberValue(
                        event.target.value,
                        draft.assumptions.avoidableRateRmPerKwh ?? 0,
                      );
                    })
                  }
                />{" "}
                <SelectInput
                  label={copy("Solar resource case")}
                  value={String(
                    input.financeInput.energy.generation.weatherFactor ?? 1,
                  )}
                  onChange={(event) =>
                    updateFinance((draft) => {
                      draft.energy.generation.weatherFactor = Number(
                        event.target.value,
                      );
                    })
                  }
                  options={[
                    { value: "0.8", label: "Conservative (0.8×)" },
                    { value: "1", label: "Expected (1.0×)" },
                    { value: "1.1", label: "Optimistic (1.1×)" },
                  ]}
                />{" "}
                <TextInput
                  label={copy("Discount rate (%)")}
                  type="number"
                  min={0}
                  max={100}
                  step={0.1}
                  value={input.financeInput.assumptions.discountRate * 100}
                  onChange={(event) =>
                    updateFinance((draft) => {
                      draft.assumptions.discountRate =
                        numberValue(
                          event.target.value,
                          draft.assumptions.discountRate * 100,
                        ) / 100;
                    })
                  }
                />{" "}
                <TextInput
                  label={copy("Annual O&M fraction (%)")}
                  type="number"
                  min={0}
                  max={100}
                  step={0.1}
                  value={input.financeInput.assumptions.annualOmFraction * 100}
                  onChange={(event) =>
                    updateFinance((draft) => {
                      draft.assumptions.annualOmFraction =
                        numberValue(
                          event.target.value,
                          draft.assumptions.annualOmFraction * 100,
                        ) / 100;
                    })
                  }
                />{" "}
                <TextInput
                  label={copy("Replacement year")}
                  type="number"
                  min={1}
                  step={1}
                  value={input.financeInput.assumptions.replacementYear ?? ""}
                  onChange={(event) =>
                    updateFinance((draft) => {
                      draft.assumptions.replacementYear = Math.max(
                        1,
                        Math.round(
                          numberValue(
                            event.target.value,
                            draft.assumptions.replacementYear ?? 13,
                          ),
                        ),
                      );
                    })
                  }
                />{" "}
                <TextInput
                  label={copy("Replacement cost (RM/kWp)")}
                  type="number"
                  min={0}
                  step={50}
                  value={input.financeInput.assumptions.replacementRmPerKwp}
                  onChange={(event) =>
                    updateFinance((draft) => {
                      draft.assumptions.replacementRmPerKwp = numberValue(
                        event.target.value,
                        draft.assumptions.replacementRmPerKwp,
                      );
                    })
                  }
                />{" "}
                <label className="flex items-center gap-2 rounded-lg border border-border p-3 text-sm text-ink sm:col-span-2 lg:col-span-3">
                  <input
                    type="checkbox"
                    checked={input.financeInput.includeHypotheticalCredits}
                    onChange={(event) =>
                      updateFinance((draft) => {
                        draft.includeHypotheticalCredits = event.target.checked;
                      })
                    }
                  />
                  Include hypothetical ATAP export-credit sensitivity; base-case
                  export credit remains unverified.
                </label>
              </div>
            </details>
            <details className="border-t border-border pt-3">
              <summary className="cursor-pointer text-sm font-semibold">
                {copy("Change financing model")}
              </summary>
              <div className="mt-3 space-y-3">
                <p className="text-xs text-muted">
                  Changes this draft's terms; select a recommendation for a
                  complete alternative pathway.
                </p>{" "}
                <div className="flex flex-wrap gap-2">
                  <Button
                    variant="secondary"
                    onClick={() =>
                      updateInput((draft) => {
                        draft.financeInput.financingModel =
                          "CASH" as FinancingModel;
                      })
                    }
                  >
                    {copy("Use cash model")}
                  </Button>
                  <Button
                    variant="secondary"
                    onClick={() =>
                      updateInput((draft) => {
                        draft.financeInput.financingModel =
                          "LOAN" as FinancingModel;
                      })
                    }
                  >
                    {copy("Use loan model")}
                  </Button>
                  <Button
                    variant="secondary"
                    onClick={() =>
                      updateInput((draft) => {
                        draft.financeInput.financingModel =
                          "PPA" as FinancingModel;
                        draft.financeInput.energy.exportArrangement = "SELCO";
                        draft.policyVersionIds = ["SELCO-2026"];
                      })
                    }
                  >
                    {copy("Simulate PPA")}
                  </Button>
                </div>
              </div>
            </details>
          </CardBody>
        </Card>
        <section aria-label="Investment outlook" className="min-w-0 space-y-4">
          <Card className="min-w-0">
            <CardBody className="min-w-0 space-y-4">
              <Tabs
                label="Financial analysis"
                value={view}
                onChange={setView}
                equalWidth
                tabs={[
                  { value: "outlook", label: copy("Outlook") },
                  { value: "sensitivity", label: copy("Sensitivity") },
                  { value: "data", label: copy("Data") },
                  { value: "evidence", label: copy("Evidence") },
                ]}
              />
              {view === "outlook" && (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="text-sm font-semibold">
                      {copy("Investment cashflow · RM")}
                    </h2>
                    <Tabs
                      label="Forecast mode"
                      value={chartMode}
                      onChange={setChartMode}
                      tabs={[
                        { value: "cumulative", label: copy("Cumulative") },
                        { value: "annual", label: copy("Annual") },
                      ]}
                    />
                  </div>
                  <FinanceForecast
                    values={
                      chartMode === "cumulative" ? cumulativeEquity : annual
                    }
                    mode={chartMode}
                  />
                  {!baseline && (
                    <p className="text-xs text-muted">
                      {finance.paybackYears === null
                        ? finance.paybackNotAvailableReason
                        : `Equity break-even ≈ ${f.number(finance.paybackYears, 2)} years.`}{" "}
                      Year 0 is initial equity. Positive values are benefits;
                      negative values are costs.
                    </p>
                  )}
                  {!baseline && (
                    <div className="flex flex-wrap gap-2 text-xs text-muted">
                      {finance.loanPrincipalRm !== null &&
                        finance.loanPrincipalRm > 0 && (
                          <span className="rounded bg-surface-sunken px-2 py-1">
                            Loan term ·{" "}
                            {input.financeInput.assumptions.loanMonths} months
                          </span>
                        )}
                      {input.financeInput.energy.exportArrangement ===
                        "ATAP" && (
                        <span className="rounded bg-surface-sunken px-2 py-1">
                          ATAP term ·{" "}
                          {input.financeInput.assumptions.atapTermYears ?? 10}{" "}
                          years
                        </span>
                      )}
                      {finance.financingModel === "PPA" && (
                        <span className="rounded bg-surface-sunken px-2 py-1">
                          PPA term ·{" "}
                          {input.financeInput.assumptions.ppaTermYears} years
                        </span>
                      )}
                      {input.financeInput.assumptions.replacementYear && (
                        <span className="rounded bg-surface-sunken px-2 py-1">
                          Replacement · year{" "}
                          {input.financeInput.assumptions.replacementYear}
                        </span>
                      )}
                    </div>
                  )}
                  {!baseline && (
                    <FinanceBreakdown
                      finance={finance}
                      input={bundle.scenarioInput.financeInput}
                    />
                  )}
                </>
              )}
              {view === "sensitivity" && (
                <section className="space-y-3">
                  <h2 className="text-sm font-semibold">
                    {copy("Planning sensitivity")}
                  </h2>
                  <p className="text-sm text-muted">
                    Resource scenarios, not weather forecasts or probabilities.
                    Conservative results show the downside. Hypothetical export
                    credits are not confirmed income.
                  </p>
                  {bundle.sensitivities.map((item) => (
                    <div
                      key={item.label}
                      className="rounded-lg border border-border p-3"
                    >
                      <div className="flex items-center justify-between">
                        <strong className="text-sm capitalize">
                          {item.label.toLowerCase()}
                        </strong>
                        <span className="text-xs text-muted">
                          Resource {item.weatherFactor}×
                        </span>
                      </div>
                      <div className="mt-3 grid grid-cols-2 gap-3">
                        <SummaryValue
                          label={copy("Year-one net benefit")}
                          value={f.rm(item.result.yearOneNetBenefitRm, 2)}
                        />
                        <SummaryValue
                          label="NPV"
                          value={f.rm(item.result.npvRm, 2)}
                        />
                      </div>
                      <p className="mt-2 text-xs text-muted">
                        {item.explanation}
                      </p>
                    </div>
                  ))}
                </section>
              )}
              {view === "data" && (
                <section className="min-w-0 space-y-3">
                  <h2 className="text-sm font-semibold">
                    Full lifecycle financial data · RM unless labelled
                  </h2>
                  <p className="text-xs text-muted">
                    All years, including initial equity. Scroll within this
                    table for the full expense and energy breakdown.
                  </p>{" "}
                  <div
                    tabIndex={0}
                    role="region"
                    aria-label="Scrollable lifecycle data"
                    className="max-h-[520px] overflow-auto rounded-lg border border-border"
                  >
                    <table
                      aria-label="Full lifecycle financial data"
                      className="w-full min-w-[940px] text-right text-xs"
                    >
                      <thead className="sticky top-0 bg-surface-sunken text-muted">
                        <tr>
                          {[
                            "Year",
                            "Generation (kWh)",
                            "Self-use (kWh)",
                            "Grid import (kWh)",
                            "Avoided retail (RM)",
                            "Export credit (RM)",
                            "O&M (RM)",
                            "Debt (RM)",
                            "PPA (RM)",
                            "GET premium (RM)",
                            "Replacement (RM)",
                            "Net benefit (RM)",
                            "Cumulative cashflow (RM)",
                          ].map((heading) => (
                            <th key={heading} className="px-3 py-2 font-medium">
                              {heading}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border">
                        <tr className="bg-surface-sunken">
                          <th scope="row" className="px-3 py-2 font-medium">
                            0 · Initial equity
                          </th>
                          {Array.from({ length: 10 }, (_, index) => (
                            <td key={index} className="px-3 py-2 text-muted">
                              —
                            </td>
                          ))}
                          <td className="px-3 py-2">
                            {annual[0] === null
                              ? "Unknown"
                              : f.number(annual[0] ?? 0, 2)}
                          </td>
                          <td className="px-3 py-2">
                            {cumulativeEquity[0] === null
                              ? "Unknown"
                              : f.number(cumulativeEquity[0] ?? 0, 2)}
                          </td>
                        </tr>
                        {finance.timeline.map((year) => (
                          <tr key={year.year}>
                            <td className="px-3 py-2">{year.year}</td>
                            <td className="px-3 py-2">
                              {f.number(year.deliveredGenerationKwh, 0)}
                            </td>
                            <td className="px-3 py-2">
                              {f.number(year.selfUseKwh, 0)}
                            </td>
                            <td className="px-3 py-2">
                              {f.number(year.gridImportKwh, 0)}
                            </td>
                            <td className="px-3 py-2">
                              {f.number(year.avoidedRm, 2)}
                            </td>
                            <td className="px-3 py-2">
                              {f.number(year.exportCreditRm, 2)}
                            </td>
                            <td className="px-3 py-2">
                              {f.number(year.omRm, 2)}
                            </td>
                            <td className="px-3 py-2">
                              {f.number(year.debtServiceRm, 2)}
                            </td>
                            <td className="px-3 py-2">
                              {f.number(year.ppaPaymentRm, 2)}
                            </td>
                            <td className="px-3 py-2">
                              {f.number(year.procurementPremiumRm, 2)}
                            </td>
                            <td className="px-3 py-2">
                              {f.number(year.replacementRm, 2)}
                            </td>
                            <td className="px-3 py-2">
                              {f.number(year.netBenefitRm, 2)}
                            </td>
                            <td className="px-3 py-2">
                              {f.number(year.cumulativeRm, 2)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </section>
              )}
              {view === "evidence" && (
                <div className="space-y-4">
                  <div className="grid gap-3 sm:grid-cols-2">
                    {" "}
                    <SummaryValue
                      label={copy("25-year ROI")}
                      value={
                        finance.roi25Pct === null
                          ? "N/A · requires positive upfront equity and complete 25-year cashflows"
                          : `${f.number(finance.roi25Pct, 1)}%`
                      }
                    />
                    <SummaryValue
                      label={copy("Payback")}
                      value={
                        finance.paybackYears === null
                          ? `N/A · ${finance.paybackNotAvailableReason}`
                          : `${f.number(finance.paybackYears, 2)} years`
                      }
                    />
                    <SummaryValue
                      label="IRR"
                      value={
                        finance.irrPercent === null
                          ? `N/A · ${finance.irrNotAvailableReason}`
                          : `${f.number(finance.irrPercent, 2)}%`
                      }
                    />
                    <SummaryValue
                      label="Project-only DSCR proxy"
                      value={
                        finance.projectOnlyDscrProxy === null
                          ? "N/A"
                          : `${f.number(finance.projectOnlyDscrProxy, 2)}×`
                      }
                    />
                    <SummaryValue
                      label={copy("Affordability")}
                      value={
                        finance.budgetFeasible === null
                          ? "Unknown"
                          : finance.budgetFeasible
                            ? "Within deployable capital"
                            : "Budget shortfall"
                      }
                      tone={
                        finance.budgetFeasible === false ? "danger" : "neutral"
                      }
                    />
                    <SummaryValue
                      label={copy("Loan principal")}
                      value={f.rm(finance.loanPrincipalRm, 2)}
                    />
                    <SummaryValue
                      label={copy("Annual debt service")}
                      value={f.rm(finance.annualDebtServiceRm, 2)}
                    />
                    <SummaryValue
                      label={copy("Lifetime site cost")}
                      value={
                        finance.timeline.every(
                          (year) => year.totalSiteCostRm !== null,
                        )
                          ? f.rm(
                              finance.timeline.reduce(
                                (sum, year) =>
                                  sum + (year.totalSiteCostRm ?? 0),
                                0,
                              ) + (finance.upfrontRm ?? 0),
                              2,
                            )
                          : "Unknown"
                      }
                    />
                    <SummaryValue
                      label={copy("Export credit · year one")}
                      value={f.rm(finance.timeline[0]?.exportCreditRm, 2)}
                    />
                  </div>{" "}
                  <Card>
                    <CardHeader title={copy("Original versus current draft")} />
                    <CardBody className="space-y-2 text-sm">
                      {originalEvaluation ? (
                        <>
                          <Row
                            label={copy("Original CAPEX")}
                            value={f.rm(
                              originalEvaluation.finance.systemCapexRm,
                              2,
                            )}
                          />
                          <Row
                            label={copy("Current CAPEX")}
                            value={f.rm(finance.systemCapexRm, 2)}
                          />
                          <Row
                            label={copy("Original NPV")}
                            value={f.rm(originalEvaluation.finance.npvRm, 2)}
                          />
                          <Row
                            label={copy("Current NPV")}
                            value={f.rm(finance.npvRm, 2)}
                          />
                          <Row
                            label={copy("Revision")}
                            value={`${scenario.request?.revision ?? 1}`}
                          />
                        </>
                      ) : (
                        <p className="text-muted">
                          The canonical comparison is loading.
                        </p>
                      )}
                      {finance.projectOnlyDscrProxy !== null && (
                        <p className="border-t border-border pt-2 text-xs text-muted">
                          Project-only DSCR proxy uses modeled avoided energy
                          less modeled O&M and procurement premium over annual
                          debt service. It is not the company’s lender DSCR.
                        </p>
                      )}
                      {finance.limitations.map((limitation) => (
                        <p key={limitation} className="text-xs text-muted">
                          {limitation}
                        </p>
                      ))}
                    </CardBody>
                  </Card>
                  <Card>
                    <CardHeader title={t("p02.changes")} />
                    <CardBody className="space-y-2 text-xs text-muted">
                      <p>
                        Tariff basis: {bundle.tariff.tariffVersionId}. The
                        avoidable rate, non-avoidable charges and export
                        sensitivity are planning assumptions, not a current
                        utility quotation.
                      </p>
                      <p>
                        Input reference: {bundle.inputHash} · calculation{" "}
                        {bundle.calculationVersion} · assessment revision{" "}
                        {input.assessmentRevision ?? "canonical"}.
                      </p>
                      <ul className="list-disc space-y-1 pl-4">
                        {bundle.result.changeExplanation.map((text) => (
                          <li key={text}>{text}</li>
                        ))}
                      </ul>
                    </CardBody>
                  </Card>
                </div>
              )}
            </CardBody>
          </Card>
          <details
            data-p04-slot="funding-readiness"
            className="rounded-lg border border-border bg-surface p-4"
          >
            <summary className="cursor-pointer text-sm font-medium">
              {copy("Continue to financing execution")}
            </summary>
            <p className="mt-3 text-sm text-muted">
              This is an editable planning scenario. Financing execution uses
              its applicable saved scenario version. Draft changes do not update
              submitted or approved applications.
            </p>
            <ButtonLink
              className="mt-3"
              size="sm"
              variant="secondary"
              to={`/app/projects/${project.id}/finance?workspace=workflow&tab=overview`}
            >
              {copy("Open financing execution")}
            </ButtonLink>
          </details>
        </section>
        <aside
          aria-label={copy("Recommended pathways")}
          className="min-w-0 self-start xl:col-span-2 min-[1440px]:col-span-1"
        >
          <Card>
            <CardHeader
              title={allPathways ? "All pathways" : "Recommended pathways"}
              subtitle={copy("Exploratory options · not approval")}
            />
            <CardBody className="space-y-3">
              {pathways.status === "loading" || pathways.status === "idle" ? (
                <LoadingBlock rows={3} />
              ) : pathways.status === "error" ? (
                <ErrorState error={pathways.error} onRetry={pathways.reload} />
              ) : (
                <>
                  <div className="grid gap-3 xl:grid-cols-3 min-[1440px]:grid-cols-1">
                    {candidates.map((candidate) => (
                      <article
                        key={candidate.scenarioId}
                        className={`rounded-md border p-3 ${candidate.scenarioId === selectedScenarioId ? "border-accent-strong bg-accent-soft" : "border-border"}`}
                      >
                        <div className="mb-1 text-xs text-muted">
                          {recommendedIds.includes(candidate.scenarioId)
                            ? `Recommendation ${recommendedIds.indexOf(candidate.scenarioId) + 1}`
                            : candidate.kind.toLowerCase()}{" "}
                          {candidate.scenarioId === selectedScenarioId &&
                            "· Currently modelling"}
                        </div>
                        <h3 className="text-sm font-semibold">
                          {copy(pathwayName(candidate.scenarioId))}
                        </h3>
                        <div className="mt-2">
                          <Badge
                            tone={
                              candidate.budgetFeasible === false
                                ? "danger"
                                : candidate.readyToCommit
                                  ? "success"
                                  : "neutral"
                            }
                          >
                            {candidate.budgetFeasible === false
                              ? "Budget blocked"
                              : candidate.screening
                                  .toLowerCase()
                                  .replaceAll("_", " ")}
                          </Badge>
                        </div>
                        <p className="mt-2 text-xs text-muted">
                          {pathways.status === "success" &&
                            (() => {
                              const lane = pathways.data.recommendations.find(
                                (item) =>
                                  item.scenarioId === candidate.scenarioId,
                              )?.lane;
                              return lane === "LIFECYCLE_VALUE"
                                ? copy("Lifecycle value")
                                : lane === "LOW_UPFRONT"
                                  ? copy("Lower upfront commitment")
                                  : lane === "TARGET_ORIENTED_PROCUREMENT"
                                    ? copy(
                                        "No-installation renewable procurement",
                                      )
                                    : copy("Alternative / comparison only");
                            })()}
                        </p>
                        {!candidate.readyToCommit && (
                          <p className="mt-1 text-xs text-muted">
                            {copy("Prerequisite:")}{" "}
                            {pathways.status === "success"
                              ? (pathways.data.evaluations.find(
                                  (item) =>
                                    item.scenarioId === candidate.scenarioId,
                                )?.blockers[0]?.category ??
                                copy("Evidence review"))
                              : copy("Evidence review")}
                          </p>
                        )}
                        <div className="mt-3 space-y-1 text-xs">
                          <Row
                            label={copy("Upfront")}
                            value={f.rm(candidate.upfrontRm, 2)}
                          />
                          <Row
                            label={copy("Year-one net")}
                            value={f.rm(candidate.yearOneNetBenefitRm, 2)}
                          />
                          <Row label="NPV" value={f.rm(candidate.npvRm, 2)} />
                        </div>
                        <details className="mt-3 text-xs text-muted">
                          <summary className="cursor-pointer">
                            {copy("Why this option / conditions")}
                          </summary>
                          <p className="mt-2">
                            {pathways.status === "success" &&
                              (pathways.data.otherOptions.find(
                                (item) =>
                                  item.scenarioId === candidate.scenarioId,
                              )?.explanation ??
                                pathways.data.recommendations.find(
                                  (item) =>
                                    item.scenarioId === candidate.scenarioId,
                                )?.reason ??
                                "Comparison pathway; review evidence before committing.")}
                          </p>
                          <p className="mt-2">
                            {candidate.readyToCommit
                              ? "Screening prerequisites recorded; not official approval."
                              : "Evidence or prerequisites remain before commitment."}
                          </p>
                          <p className="mt-2">
                            Reference: {candidate.scenarioId}
                          </p>
                        </details>
                        <Button
                          size="sm"
                          className="mt-3"
                          disabled={
                            candidate.kind === "UNSUPPORTED" ||
                            candidate.scenarioId === selectedScenarioId
                          }
                          onClick={() =>
                            selectScenario(project.id, candidate.scenarioId)
                          }
                        >
                          {candidate.scenarioId === selectedScenarioId
                            ? copy("Active scenario")
                            : copy("Explore pathway")}
                        </Button>
                      </article>
                    ))}
                  </div>
                  {!candidates.length && (
                    <p className="text-sm text-muted">
                      No comparable recommendations under the current
                      constraints. View all pathways for blockers and
                      alternatives.
                    </p>
                  )}
                </>
              )}
              <Button
                size="sm"
                variant="secondary"
                onClick={() => setAllPathways((value) => !value)}
              >
                {allPathways
                  ? copy("Show recommendations")
                  : copy("View all pathways")}
              </Button>
            </CardBody>
          </Card>
        </aside>
      </div>
    </div>
  );
}

function Metric({
  label,
  value,
  hint,
  tone = "neutral",
}: {
  label: string;
  value: string;
  hint?: ReactNode;
  tone?: "neutral" | "danger";
}) {
  return (
    <div className="min-w-0 rounded-lg border border-border bg-surface px-3 py-2.5">
      <div className="text-xs text-muted">{label}</div>
      <div
        className={`mt-1 text-lg font-semibold tabular-nums ${tone === "danger" ? "text-danger" : "text-ink"}`}
      >
        {value}
      </div>
      {hint && <div className="mt-1 text-xs text-muted">{hint}</div>}
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-3">
      <span className="text-muted">{label}</span>
      <strong className="text-ink">{value}</strong>
    </div>
  );
}

/** Preserve partially typed numeric values and focus while asynchronous results change. */
function TextInput(props: ComponentProps<typeof SharedTextInput>) {
  const t = useT();
  const keys = {
    "PV capacity (kWp DC)": "p02.capacity",
    "Annual electricity demand (kWh)": "p02.demand",
    "Available cash (RM)": "p02.cash",
    "Operating reserve (RM)": "p02.reserve",
    "Approved equity budget (RM)": "p02.budget",
    "CAPEX (RM/kWp)": "p02.capex",
    "Loan interest (% nominal annual)": "p02.interest",
    "Loan fraction (%)": "p02.fraction",
    "Loan term (months)": "p02.tenure",
    "Avoidable energy rate (RM/kWh)": "p02.tariff",
  } as const;
  const label =
    typeof props.label === "string" && props.label in keys
      ? t(keys[props.label as keyof typeof keys])
      : props.label;
  const [text, setText] = useState(String(props.value ?? ""));
  const focused = useRef(false);
  useEffect(() => {
    if (!focused.current) setText(String(props.value ?? ""));
  }, [props.value]);
  return (
    <SharedTextInput
      {...props}
      label={label}
      value={text}
      onFocus={(event) => {
        focused.current = true;
        props.onFocus?.(event);
      }}
      onBlur={(event) => {
        focused.current = false;
        setText(String(props.value ?? ""));
        props.onBlur?.(event);
      }}
      onChange={(event) => {
        setText(event.target.value);
        if (event.target.value.trim() !== "") props.onChange?.(event);
      }}
    />
  );
}

function SummaryValue({
  label,
  value,
  tone = "neutral",
}: {
  label: string;
  value: string;
  tone?: "neutral" | "danger";
}) {
  return (
    <dl className="min-w-0 border-l-2 border-border pl-3">
      <dt className="text-xs text-muted">{label}</dt>
      <dd
        className={`mt-1 break-words text-sm font-semibold ${tone === "danger" ? "text-danger" : "text-ink"}`}
      >
        {value}
      </dd>
    </dl>
  );
}
