import { useState } from "react";
import { ArrowRight, CircleAlert, CircleHelp, ListChecks } from "lucide-react";
import type { ScenarioEvaluationBundle } from "@/services/contracts/ServiceAdapter";
import type { P02Blocker } from "@/domain/blockers/engine";
import { ROLE_LABELS } from "@/stores/session";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardBody, CardHeader } from "@/components/ui/Card";
import { useP02Text } from "@/i18n/p02";

export function prioritisedActions(blockers: P02Blocker[]) {
  const priority = { BLOCKING: 0, REVIEW: 1, INFO: 2 };
  return blockers
    .filter((b) => b.status !== "RESOLVED")
    .slice()
    .sort((a, b) => priority[a.severity] - priority[b.severity]);
}
export function PolicyDecisionSummary({
  bundle,
  pending,
  selectedCount,
  onChooseExport,
}: {
  bundle?: ScenarioEvaluationBundle;
  pending: boolean;
  selectedCount: number;
  onChooseExport: (family: "ATAP-2026" | "SELCO-2026") => void;
}) {
  const copy = useP02Text();
  if (pending || !bundle)
    return (
      <div
        role="status"
        className="rounded-lg border border-border bg-surface p-4 text-sm text-muted"
      >
        Updating the conclusion and next actions…
      </div>
    );
  const conflict = bundle.compatibility.conflicts[0];
  const next = prioritisedActions(bundle.blockers)[0];
  const title =
    selectedCount === 0
      ? "Choose a programme to check this project"
      : conflict
        ? "Resolve the programme combination before proceeding"
        : bundle.result.screening === "INELIGIBLE"
          ? "The current plan needs a change before it can proceed"
          : bundle.result.screening === "ELIGIBLE"
            ? "The plan passes preliminary screening"
            : "Keep exploring — some evidence and conditions are still open";
  const conclusion =
    selectedCount === 0
      ? "No programme is being evaluated. Select a checkbox in the programme list."
      : conflict
        ? "Individual programme checks cannot make an incompatible combination ready to commit."
        : bundle.result.screening === "INSUFFICIENT_EVIDENCE"
          ? "The missing evidence prevents a reliable eligibility conclusion. Unknown does not mean eligible."
          : bundle.result.screening === "CONDITIONAL"
            ? "This is a planning option. Resolve the conditions below before treating it as a committed project."
            : bundle.result.screening === "INELIGIBLE"
              ? "At least one current condition fails screening. Review the failed check and compare a supported alternative."
              : "Passing screening does not replace utility, authority or financing approvals.";
  return (
    <section
      aria-label="Policy decision summary"
      className={`rounded-lg border bg-surface p-4 ${conflict ? "border-danger/40" : "border-border"}`}
    >
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <div>
          <h2 className="text-base font-semibold text-ink">{copy(title)}</h2>
          <p className="mt-1 text-sm leading-relaxed text-muted">
            {copy(conclusion)}
          </p>
        </div>
        <div className="rounded-md bg-surface-sunken p-3">
          <p className="flex items-center gap-2 text-xs font-medium text-muted">
            <ArrowRight size={14} />
            {copy("Most important next step")}
          </p>
          <p className="mt-1 text-sm font-medium">
            {conflict
              ? copy("Choose one compatible export arrangement below.")
              : (next?.nextActions[0] ??
                (selectedCount === 0
                  ? copy("Select a programme to start.")
                  : copy(
                      "Confirm remaining approvals and evidence before committing.",
                    )))}
          </p>
          {next && !conflict && (
            <p className="mt-1 text-xs text-muted">
              {ROLE_LABELS[next.ownerRole]}
            </p>
          )}
        </div>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-border pt-3 text-xs">
        <span>
          {copy("Programme checks")}: {selectedCount} {copy("selected")}
        </span>
        <span>
          {copy("Combined compatibility")}:{" "}
          {bundle.compatibility.status === "INELIGIBLE"
            ? copy("Conflict to resolve")
            : bundle.compatibility.status === "ELIGIBLE"
              ? copy("No recorded conflict")
              : copy("Review required")}
        </span>
        <Badge tone={bundle.result.readyToCommit ? "success" : "warning"}>
          {copy(
            bundle.result.readyToCommit
              ? "Prerequisites recorded"
              : "Not ready to commit",
          )}
        </Badge>
      </div>
      {bundle.compatibility.conflicts.map((c) => {
        const exportConflict =
          c.policyIds.includes("ATAP-2026") &&
          c.policyIds.includes("SELCO-2026");
        return (
          <div
            key={c.explanation}
            className="mt-3 rounded-md bg-danger-soft p-3"
          >
            <h3 className="flex items-center gap-2 text-sm font-semibold text-danger">
              <CircleAlert size={16} />
              {copy(
                exportConflict
                  ? "Choose one solar export arrangement"
                  : "These programmes conflict",
              )}
            </h3>
            <p className="mt-1 text-sm text-ink">
              {exportConflict
                ? copy(
                    "ATAP uses export settlement; SELCO requires zero export. They are alternatives for this scenario, not a combined operating arrangement.",
                  )
                : c.explanation}
            </p>
            {exportConflict ? (
              <div className="mt-3 flex flex-wrap gap-2">
                <Button size="sm" onClick={() => onChooseExport("ATAP-2026")}>
                  {copy("Keep ATAP")}
                </Button>
                <Button size="sm" onClick={() => onChooseExport("SELCO-2026")}>
                  {copy("Keep SELCO")}
                </Button>
              </div>
            ) : (
              <p className="mt-2 text-sm">
                {copy(
                  "Compare the programmes as separate scenarios or request a reviewed compatibility decision.",
                )}
              </p>
            )}
          </div>
        );
      })}
      {!!bundle.compatibility.unknowns.length && (
        <details className="mt-3 text-sm text-muted">
          <summary className="cursor-pointer">
            {copy("Compatibility evidence still needed")} ·{" "}
            {bundle.compatibility.unknowns.length}
          </summary>
          <ul className="mt-2 list-disc space-y-1 pl-4">
            {bundle.compatibility.unknowns.map((text) => (
              <li key={text}>{text}</li>
            ))}
          </ul>
        </details>
      )}
    </section>
  );
}
const why: Record<string, string> = {
  Affordability:
    "The upfront investment must leave enough cash to protect operations and stay within the approved budget.",
  "Financing approval":
    "Illustrative repayments are not confirmed funding. A lender must review and agree the terms.",
  "Property rights and consent":
    "The business needs documented rights to install and operate assets at this site.",
  "Lease and contract term":
    "The installation and energy contract must be supported by the remaining site rights.",
  "Policy compatibility":
    "A conflicting or unreviewed programme combination cannot be treated as a committed pathway.",
  "Policy source review":
    "Current source terms and applicability must be checked before relying on the screening.",
  "Technical and grid study":
    "Connection and engineering conditions need professional verification before installation.",
  "Layout geometry":
    "The proposed installation must fit within supported roof bounds and avoid obstacles.",
  "GET quota and certificate rights":
    "A renewable procurement claim needs an available subscription and the right certificates.",
};
export function PolicyActionChecklist({
  blockers,
}: {
  blockers: P02Blocker[];
}) {
  const copy = useP02Text();
  const [all, setAll] = useState(false);
  const actions = prioritisedActions(blockers);
  return (
    <Card>
      <CardHeader
        title={copy("Your next steps")}
        subtitle={`${actions.length} ${copy("open actions · resolve the first priorities before committing")}`}
      />
      <CardBody className="space-y-3">
        {!actions.length && (
          <p className="text-sm text-muted">
            {copy(
              "No derived blockers. This does not record official approval.",
            )}
          </p>
        )}
        <ol
          aria-label="Priority action checklist"
          className="divide-y divide-border"
        >
          {(all ? actions : actions.slice(0, 3)).map((b, i) => (
            <li key={b.id} className="py-3 first:pt-0">
              <div className="flex items-start gap-2">
                <span className="mt-0.5 shrink-0 text-muted" aria-hidden="true">
                  {b.severity === "BLOCKING" ? (
                    <CircleAlert size={16} />
                  ) : (
                    <CircleHelp size={16} />
                  )}
                </span>
                <div className="min-w-0">
                  <p className="text-xs text-muted">
                    {i + 1} ·{" "}
                    {copy(
                      b.severity === "BLOCKING"
                        ? "Resolve first"
                        : "Review next",
                    )}
                  </p>
                  <h3 className="mt-1 text-sm font-semibold">
                    {b.nextActions[0] ?? b.category}
                  </h3>
                  <p className="mt-1 text-sm leading-relaxed text-muted">
                    {copy(why[b.category] ?? b.reason)}
                  </p>
                  <p className="mt-2 text-xs font-medium text-ink">
                    {ROLE_LABELS[b.ownerRole]}
                  </p>
                  <details className="mt-2 text-xs text-muted">
                    <summary className="cursor-pointer">
                      {copy("Evidence & reference")}
                    </summary>
                    <p className="mt-2">{b.reason}</p>
                    <p className="mt-2">
                      {b.requiredEvidence.join("; ") ||
                        "Evidence not specified in this result."}
                    </p>
                    {b.nextActions.slice(1).map((action) => (
                      <p className="mt-2" key={action}>
                        {action}
                      </p>
                    ))}
                    {!!b.supportedAlternatives.length && (
                      <p className="mt-2">
                        {b.supportedAlternatives.join(" ")}
                      </p>
                    )}
                    <p className="mt-2 break-words">
                      {b.id} · {b.category} · {b.status}
                    </p>
                  </details>
                </div>
              </div>
            </li>
          ))}
        </ol>
        {actions.length > 3 && (
          <Button
            size="sm"
            variant="secondary"
            icon={<ListChecks size={14} />}
            onClick={() => setAll((value) => !value)}
          >
            {all
              ? copy("Show priority actions")
              : `${copy("View all actions")} (${actions.length})`}
          </Button>
        )}
      </CardBody>
    </Card>
  );
}
