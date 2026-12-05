import { useP02Text } from "@/i18n/p02";
import { useState } from "react";
import type {
  PolicyRuleTrace,
  PolicyRuleStatus,
} from "@/domain/policy/evaluation";
import { Badge } from "@/components/ui/Badge";

const labels: Record<string, string> = {
  EXISTING: "Consumer & project type",
  AC: "Inverter capacity",
  NETWORK: "Utility connection study",
  "EXISTING-SCHEME": "Existing solar programme",
  CONSENT: "Property consent",
  PROPERTY: "Property rights",
  LEASE: "Lease & contract term",
  APPROVAL: "Official approval evidence",
  FINANCING: "Financing readiness",
  BUDGET: "Available investment budget",
  QUOTA: "Procurement quota",
  CERTIFICATE: "Certificate rights",
};
export function ruleLabel(id: string) {
  const suffix = id.replace(/^[^-]+-/, "");
  return (
    labels[suffix] ??
    suffix
      .toLowerCase()
      .replaceAll("-", " ")
      .replace(/^./, (c) => c.toUpperCase())
  );
}
const groups: { status: PolicyRuleStatus; label: string }[] = [
  { status: "FAIL", label: "Failed" },
  { status: "UNKNOWN", label: "Missing evidence" },
  { status: "CONDITIONAL", label: "Action required" },
  { status: "PASS", label: "Passed" },
];
export function PolicyChecks({ rules }: { rules: PolicyRuleTrace[] }) {
  const copy = useP02Text();
  const [filter, setFilter] = useState<PolicyRuleStatus | "ALL">("ALL");
  return (
    <section aria-label="Programme rule checks" className="space-y-3">
      <div
        className="flex flex-wrap gap-1"
        role="group"
        aria-label="Filter checks"
      >
        {[{ status: "ALL" as const, label: "All checks" }, ...groups].map(
          (group) => (
            <button
              type="button"
              key={group.status}
              aria-pressed={filter === group.status}
              onClick={() => setFilter(group.status)}
              className={`rounded-md border px-2 py-1.5 text-xs ${filter === group.status ? "border-accent-strong bg-accent-soft text-ink" : "border-border text-muted"}`}
            >
              {copy(group.label)} ·{" "}
              {group.status === "ALL"
                ? rules.length
                : rules.filter((r) => r.status === group.status).length}
            </button>
          ),
        )}
      </div>
      {groups
        .filter((group) => filter === "ALL" || group.status === filter)
        .map((group) => {
          const matches = rules.filter((rule) => rule.status === group.status);
          return (
            matches.length > 0 && (
              <div key={group.status}>
                <h3 className="mb-1 text-xs font-medium text-muted">
                  {copy(group.label)}
                </h3>
                <div className="divide-y divide-border">
                  {matches.map((rule) => (
                    <details
                      key={`${rule.versionId}-${rule.ruleId}`}
                      className="py-2"
                    >
                      <summary className="cursor-pointer text-sm">
                        <span className="font-medium">
                          {copy(ruleLabel(rule.ruleId))}
                        </span>
                        <span className="ml-2">
                          <Badge
                            tone={
                              rule.status === "PASS"
                                ? "success"
                                : rule.status === "FAIL"
                                  ? "danger"
                                  : rule.status === "UNKNOWN"
                                    ? "neutral"
                                    : "warning"
                            }
                          >
                            {rule.status.toLowerCase()}
                          </Badge>
                        </span>
                        <span className="mt-1 block text-xs leading-relaxed text-muted">
                          {rule.explanation}
                        </span>
                      </summary>
                      <dl className="mt-3 space-y-2 rounded-md bg-surface-sunken p-3 text-sm">
                        <div>
                          <dt className="text-muted">{copy("Actual")}</dt>
                          <dd>{rule.actual}</dd>
                        </div>
                        <div>
                          <dt className="text-muted">{copy("Expected")}</dt>
                          <dd>{rule.expected}</dd>
                        </div>
                        <div>
                          <dt className="text-muted">
                            {copy("Required evidence")}
                          </dt>
                          <dd>
                            {rule.requiredEvidence.join("; ") ||
                              "No additional evidence listed for this check"}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-muted">{copy("Trace")}</dt>
                          <dd className="break-words">
                            {rule.ruleId} · {rule.versionId}
                            <br />
                            {rule.authority}
                          </dd>
                        </div>
                      </dl>
                      {rule.sourceUrl && (
                        <a
                          href={rule.sourceUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="mt-2 inline-block text-sm text-accent-strong underline"
                        >
                          {copy("Rule source")}
                        </a>
                      )}
                    </details>
                  ))}
                </div>
              </div>
            )
          );
        })}
      {!rules.some((r) => filter === "ALL" || r.status === filter) && (
        <p className="text-sm text-muted">No checks in this group.</p>
      )}
    </section>
  );
}
