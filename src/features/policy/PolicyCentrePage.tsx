import {
  PolicyDecisionSummary,
  PolicyActionChecklist,
} from "./PolicyDecisions";
import { programmeGuide, programmeConclusion } from "./programmeGuides";
import { useP02Text } from "@/i18n/p02";
import { subscribe } from "@/stores/events";
import { useSession } from "@/stores/session";
import { CircleHelp } from "lucide-react";
import { CapacitySummary, PolicyChecks } from "./PolicyChecks";
import { PolicyImpactNotice } from "@/features/policy/PolicyImpactNotice";
import { useEffect, useMemo, useState } from "react";
import { useOutletContext } from "react-router-dom";
import type { ProjectSummary } from "@/contracts/domain";
import type { ScenarioDraftInput } from "@/services/contracts/ServiceAdapter";
import { services } from "@/services";
import { useAsync } from "@/hooks/useAsync";
import { useP02ScenarioDraft } from "@/hooks/useP02ScenarioDraft";
import { useProjects } from "@/stores/projects";
import { useAssessment } from "@/stores/assessment";
import { useFormat, useT } from "@/i18n";
import { Badge } from "@/components/ui/Badge";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Card, CardBody, CardHeader, PageHeader } from "@/components/ui/Card";
import { SelectInput, TextInput } from "@/components/ui/Field";
import { SimulationBanner } from "@/components/evidence/SimulationBanner";
import {
  EmptyState,
  ErrorState,
  LoadingBlock,
} from "@/components/feedback/States";

export default function PolicyCentrePage() {
  const copy = useP02Text();
  const project = useOutletContext<ProjectSummary>();
  const f = useFormat();
  const t = useT();
  const selectedScenarioId = useProjects(
    (state) =>
      state.scenarioSelections[project.id] ?? project.selectedScenarioId,
  );
  const assessmentDraft = useAssessment((state) => state.drafts[project.id]);
  const versions = useAsync(
    (_signal) => services.listPolicyVersions(),
    [],
    true,
  );
  const role = useSession((state) => state.role);
  const [focusedId, setFocusedId] = useState<string>();
  const [query, setQuery] = useState("");
  const [program, setProgram] = useState("ALL");
  const [networkCapValue, setNetworkCapValue] = useState("");
  const [networkCapError, setNetworkCapError] = useState("");
  const [override, setOverride] = useState<ScenarioDraftInput>();
  const [revisionBump, setRevisionBump] = useState(0);
  const scenario = useP02ScenarioDraft(
    project.id,
    selectedScenarioId,
    assessmentDraft,
    override,
    revisionBump,
  );
  useEffect(() => {
    setOverride(undefined);
    setFocusedId(undefined);
    setRevisionBump(0);
    setNetworkCapValue("");
    setNetworkCapError("");
  }, [project.id, selectedScenarioId]);
  useEffect(
    () =>
      subscribe((event) => {
        if (event.type === "DEMO_RESET") {
          setOverride(undefined);
          setNetworkCapValue("");
          setNetworkCapError("");
          setFocusedId(undefined);
          setRevisionBump(0);
        }
      }),
    [],
  );
  const bundle = scenario.evaluation.response?.evaluation;
  const originalInput = scenario.scenarioInput;
  const selectedIds =
    override?.policyVersionIds ?? originalInput?.policyVersionIds ?? [];
  const filtered = useMemo(() => {
    if (versions.status !== "success") return [];
    const text = query.trim().toLowerCase();
    return versions.data.filter(
      (version) =>
        (program === "ALL" || version.programme === program) &&
        (!text ||
          [
            version.id,
            version.programme,
            version.authority,
            version.jurisdiction,
            ...version.ruleSummaries,
          ]
            .join(" ")
            .toLowerCase()
            .includes(text)),
    );
  }, [
    versions.status,
    versions.status === "success" ? versions.data : null,
    query,
    program,
  ]);

  function editPolicySelection(ids: string[]) {
    if (!originalInput) return;
    const next = structuredClone(override ?? originalInput);
    next.policyVersionIds = ids;
    const schemes = ids.map((id) =>
      versions.status === "success"
        ? (versions.data.find((version) => version.id === id)?.ruleSetId ?? id)
        : id,
    );
    next.financeInput.energy.exportArrangement = schemes.includes("SELCO-2026")
      ? "SELCO"
      : schemes.includes("ATAP-2026")
        ? "ATAP"
        : "NO_EXPORT";
    setOverride(next);
    setRevisionBump((value) => value + 1);
  }

  function simulateConsent() {
    if (!originalInput) return;
    const next = structuredClone(override ?? originalInput);
    next.policyInput.consent = "GRANTED";
    next.policyInput.propertyRightsVerified = true;
    setOverride(next);
    setRevisionBump((value) => value + 1);
  }

  function simulateNetworkCap() {
    if (!originalInput) return;
    const value =
      networkCapValue.trim() === "" ? null : Number(networkCapValue);
    if (value !== null && (!Number.isFinite(value) || value < 0)) {
      setNetworkCapError(
        "Enter a finite non-negative network capacity, or leave it blank for unknown.",
      );
      return;
    }
    setNetworkCapError("");
    const next = structuredClone(override ?? originalInput);
    next.policyInput.networkCapKwac = value;
    setOverride(next);
    setRevisionBump((revision) => revision + 1);
  }

  if (
    versions.status === "loading" ||
    versions.status === "idle" ||
    scenario.base.status === "loading" ||
    scenario.base.status === "idle"
  )
    return <LoadingBlock rows={6} />;
  if (versions.status === "error")
    return <ErrorState error={versions.error} onRetry={versions.reload} />;
  if (scenario.base.status === "error")
    return (
      <ErrorState error={scenario.base.error} onRetry={scenario.base.reload} />
    );
  if (!originalInput)
    return (
      <EmptyState
        title="Policy screening unavailable"
        body="The service adapter has no scenario input for this project."
      />
    );

  const focused =
    versions.data.find((version) => version.id === focusedId) ??
    versions.data.find((version) => selectedIds.includes(version.id)) ??
    versions.data[0];
  const pending = scenario.evaluation.status === "loading" || !bundle;
  const focusedResult =
    !pending && selectedIds.includes(focused?.id)
      ? bundle?.policyResults.find((result) => result.policyId === focused.id)
      : undefined;
  const reset = () => {
    setOverride(undefined);
    setNetworkCapValue("");
    setNetworkCapError("");
    setRevisionBump((value) => value + 1);
  };

  return (
    <div className="min-w-0 space-y-4 pb-16">
      <PageHeader
        eyebrow={`${project.name} · ${selectedScenarioId}`}
        title={t("nav.policy")}
        description="See what applies, what is missing and what to do next. Preliminary screening is not official approval."
        actions={
          <ButtonLink to={`/app/projects/${project.id}/finance`}>
            Finance Hub
          </ButtonLink>
        }
      />
      <PolicyImpactNotice
        updates={scenario.policyUpdates}
        onReevaluate={() => {
          setOverride(undefined);
          scenario.applyPolicyUpdates();
        }}
      />
      {override && (
        <SimulationBanner kind="warning">
          What-if exploration · Real evidence, assessment answers and approval
          records are unchanged.
        </SimulationBanner>
      )}
      {scenario.evaluation.status === "error" && (
        <ErrorState
          error={scenario.evaluation.error}
          onRetry={() => setRevisionBump((value) => value + 1)}
        />
      )}
      <PolicyDecisionSummary
        bundle={bundle}
        pending={pending}
        selectedCount={selectedIds.length}
        onChooseExport={(family) => {
          const other = family === "ATAP-2026" ? "SELCO-2026" : "ATAP-2026";
          editPolicySelection(
            selectedIds.filter(
              (id) =>
                (versions.data.find((v) => v.id === id)?.ruleSetId ?? id) !==
                other,
            ),
          );
        }}
      />
      <div className="flex flex-wrap items-center gap-2 rounded-lg border border-border bg-surface p-3">
        <span className="text-xs text-muted">{copy("Evaluating:")}</span>
        {selectedIds.map((id) => (
          <button
            type="button"
            key={id}
            onClick={() => setFocusedId(id)}
            className="rounded-md bg-accent-soft px-2 py-1 text-xs font-medium text-ink"
            aria-label={`View selected ${versions.data.find((v) => v.id === id)?.programme ?? id}`}
          >
            {versions.data.find((v) => v.id === id)?.programme ?? id}
          </button>
        ))}
        {!selectedIds.length && (
          <span className="text-sm text-muted">No programme selected</span>
        )}
        <div className="ml-auto flex flex-wrap gap-2">
          <Button
            size="sm"
            onClick={() => setRevisionBump((value) => value + 1)}
          >
            {copy("Reevaluate selected policies")}
          </Button>
          <Button
            size="sm"
            variant="secondary"
            disabled={!override}
            onClick={reset}
          >
            {t("p02.resetExploration")}
          </Button>
          {role === "POLICY_ADMIN" && (
            <ButtonLink size="sm" to="/admin/policies" variant="secondary">
              {copy("Policy administration")}
            </ButtonLink>
          )}
        </div>
      </div>
      <div className="grid min-w-0 gap-4 lg:grid-cols-[minmax(230px,0.7fr)_minmax(0,1.3fr)] min-[1440px]:grid-cols-[minmax(240px,0.7fr)_minmax(0,1.3fr)_minmax(260px,0.85fr)]">
        <Card data-tour="policy-register" className="min-w-0 self-start">
          <CardHeader
            title={copy("Programmes")}
            subtitle={`${filtered.length} of ${versions.data.length} records`}
          />
          <CardBody className="space-y-3">
            <TextInput
              label={copy("Search policies")}
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Programme or authority"
            />
            <SelectInput
              label={copy("Programme filter")}
              value={program}
              onChange={(event) => setProgram(event.target.value)}
              options={[
                { value: "ALL", label: copy("All programmes") },
                ...[...new Set(versions.data.map((v) => v.programme))].map(
                  (value) => ({ value, label: copy(value) }),
                ),
              ]}
            />
            <div className="divide-y divide-border">
              {filtered.map((version) => (
                <div
                  key={version.id}
                  className={`flex items-start gap-2 rounded-md p-2 ${focused?.id === version.id ? "bg-accent-soft" : ""}`}
                >
                  <input
                    type="checkbox"
                    aria-label={`Evaluate ${version.programme}`}
                    className="mt-1 h-4 w-4 shrink-0 accent-[var(--color-accent-strong)]"
                    checked={selectedIds.includes(version.id)}
                    onChange={(event) =>
                      editPolicySelection(
                        event.target.checked
                          ? [...selectedIds, version.id]
                          : selectedIds.filter((id) => id !== version.id),
                      )
                    }
                  />
                  <button
                    type="button"
                    aria-label={`View ${version.programme}`}
                    aria-pressed={focused?.id === version.id}
                    onClick={() => setFocusedId(version.id)}
                    className="min-w-0 flex-1 text-left"
                  >
                    <span className="flex items-start justify-between gap-2 text-sm font-medium text-ink">
                      <span>{version.programme}</span>
                      <span
                        role="img"
                        aria-label={
                          version.verificationState === "SOURCE_CHECKED_PARTIAL"
                            ? "Partial source verification"
                            : "Source review needed"
                        }
                        title={
                          version.verificationState === "SOURCE_CHECKED_PARTIAL"
                            ? "Partial source verification — separate from eligibility"
                            : "Source review needed"
                        }
                        className="mt-0.5 shrink-0 text-muted"
                      >
                        <CircleHelp size={14} />
                      </span>
                    </span>
                    <span className="block break-words text-xs text-muted">
                      {version.id}
                    </span>
                  </button>
                </div>
              ))}
              {!filtered.length && (
                <p className="py-4 text-sm text-muted">
                  No policy records match the current filters.
                </p>
              )}
            </div>
          </CardBody>
        </Card>
        <section aria-label="Policy details" className="min-w-0 space-y-4">
          {focused && (
            <Card>
              <CardHeader
                title={focused.programme}
                actions={
                  <Badge
                    tone={
                      focusedResult?.screening === "INELIGIBLE"
                        ? "danger"
                        : focusedResult?.screening === "ELIGIBLE"
                          ? "success"
                          : "neutral"
                    }
                  >
                    {pending
                      ? "Recalculating…"
                      : focusedResult
                        ? focusedResult.screening
                            .replaceAll("_", " ")
                            .toLowerCase()
                        : "Not evaluated"}
                  </Badge>
                }
              />
              <CardBody className="space-y-4">
                <div className="grid gap-3 text-sm">
                  <div>
                    <h3 className="text-xs font-medium text-muted">
                      {copy("What it is")}
                    </h3>
                    <p className="mt-1 leading-relaxed">
                      {programmeGuide(focused).what}
                    </p>
                  </div>
                  <div>
                    <h3 className="text-xs font-medium text-muted">
                      {copy("Business benefit")}
                    </h3>
                    <p className="mt-1 leading-relaxed text-muted">
                      {programmeGuide(focused).benefit}
                    </p>
                  </div>
                  <div className="rounded-md bg-surface-sunken p-3">
                    <h3 className="text-sm font-semibold">
                      {copy("Does it fit this project?")}
                    </h3>
                    <p className="mt-1 text-sm">
                      {pending
                        ? "Updating the programme conclusion…"
                        : programmeConclusion(focusedResult)}
                    </p>
                    {focusedResult && (
                      <p className="mt-2 text-xs text-muted">
                        {
                          [...focusedResult.ruleTrace].sort(
                            (a, b) =>
                              ({
                                FAIL: 0,
                                UNKNOWN: 1,
                                CONDITIONAL: 2,
                                PASS: 3,
                              })[a.status] -
                              { FAIL: 0, UNKNOWN: 1, CONDITIONAL: 2, PASS: 3 }[
                                b.status
                              ],
                          )[0]?.explanation
                        }
                      </p>
                    )}
                  </div>
                  <div>
                    <h3 className="text-xs font-medium text-muted">
                      {copy("Prepare next")}
                    </h3>
                    <p className="mt-1 text-sm text-muted">
                      {focusedResult?.requiredEvidence[0] ??
                        programmeGuide(focused).prepare}
                    </p>
                    <details className="mt-1 text-xs text-muted">
                      <summary className="cursor-pointer">
                        {copy("Preparation checklist")}
                      </summary>
                      <p className="mt-2">{programmeGuide(focused).prepare}</p>
                      {focusedResult?.requiredEvidence.slice(1).map((item) => (
                        <p className="mt-1" key={item}>
                          {item}
                        </p>
                      ))}
                    </details>
                  </div>
                </div>
                {focusedResult && (
                  <div className="space-y-3">
                    <CapacitySummary rules={focusedResult.ruleTrace} />
                    <PolicyChecks
                      key={focused.id}
                      rules={focusedResult.ruleTrace}
                    />
                  </div>
                )}
                <details className="rounded-md border border-border p-3">
                  <summary className="cursor-pointer text-sm font-medium">
                    {copy("Source and policy details")}
                  </summary>
                  <dl className="mt-3 space-y-2 text-sm">
                    <dt className="text-muted">{copy("Policy version")}</dt>
                    <dd>{focused.id}</dd>
                    <dt className="text-muted">{copy("Authority")}</dt>
                    <dd>{focused.authority}</dd>
                    <dt className="text-muted">
                      {copy("Jurisdiction / effective date")}
                    </dt>
                    <dd>
                      {focused.jurisdiction ?? "Jurisdiction unknown"} ·{" "}
                      {focused.effectiveFrom ?? "Effective date unknown"}
                    </dd>
                    <dt className="text-muted">
                      {copy("Source verification (separate from eligibility)")}
                    </dt>
                    <dd>
                      {focused.verificationState
                        .replaceAll("_", " ")
                        .toLowerCase()}
                    </dd>
                  </dl>
                  <ul className="mt-3 list-disc space-y-1 pl-4 text-sm text-muted">
                    {focused.ruleSummaries.map((rule) => (
                      <li key={rule}>{rule}</li>
                    ))}
                  </ul>
                  {focused.sourceUrl ? (
                    <a
                      href={focused.sourceUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-3 inline-block text-sm text-accent-strong underline"
                    >
                      {copy("Open source record")}
                    </a>
                  ) : (
                    <p className="mt-3 text-sm text-muted">
                      {copy("Source URL unavailable")}
                    </p>
                  )}
                </details>
              </CardBody>
            </Card>
          )}
          <details className="rounded-lg border border-border bg-surface p-4">
            <summary className="cursor-pointer text-sm font-semibold">
              {copy("What-if exploration · simulated evidence")}
            </summary>
            <div className="mt-4 space-y-3">
              <p className="text-sm text-muted">
                Explore consent and network capacity without changing actual
                facts. Lease dates, utility study and financing remain
                independent prerequisites.
              </p>
              <Button onClick={simulateConsent}>
                {copy("Simulate consent and property evidence")}
              </Button>
              <TextInput
                label={copy("Hypothetical network cap (kWac)")}
                type="number"
                min={0}
                step={1}
                value={networkCapValue}
                onChange={(event) => setNetworkCapValue(event.target.value)}
                hint="Blank means unknown."
                error={networkCapError || null}
              />
              <Button variant="secondary" onClick={simulateNetworkCap}>
                {copy("Apply hypothetical network cap")}
              </Button>
              <Button variant="secondary" disabled={!override} onClick={reset}>
                {copy("Reset exploration")}
              </Button>
            </div>
          </details>
        </section>
        <aside
          aria-label="Next actions"
          className="min-w-0 space-y-4 lg:col-span-2 min-[1440px]:col-span-1"
        >
          {pending ? (
            <p role="status" className="text-sm text-muted">
              Updating next actions…
            </p>
          ) : (
            bundle && (
              <PolicyActionChecklist
                key={`${project.id}-${selectedScenarioId}`}
                blockers={bundle.blockers}
              />
            )
          )}
          {bundle && !pending && (
            <details className="rounded-lg border border-border bg-surface p-4">
              <summary className="cursor-pointer text-sm font-medium">
                {copy("Spatial evidence & emissions")}
              </summary>
              <div className="mt-3 space-y-2 text-sm text-muted">
                {bundle.blockers
                  .filter((b) => /geometry|spatial/i.test(b.category))
                  .map((b) => (
                    <p key={b.id}>
                      {b.id}: {b.reason}
                    </p>
                  ))}
                <p>
                  Physical avoided emissions:{" "}
                  {f.number(bundle.emissions.avoidedLocationBasedTco2e, 2)}{" "}
                  tCO₂e/year · grid factor{" "}
                  {f.number(bundle.emissions.gridFactorKgPerKwh, 2)} kg/kWh.
                </p>
                <p>
                  GET certificate claims do not reduce physical grid imports or
                  location-based emissions. Tariff and programme details remain
                  conditional until source review.
                </p>
              </div>
            </details>
          )}
        </aside>
      </div>
    </div>
  );
}
