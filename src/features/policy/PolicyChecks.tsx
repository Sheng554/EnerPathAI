import { useState } from "react";
import { CheckCircle2, CircleAlert, CircleHelp, CircleX } from "lucide-react";
import type {
  PolicyRuleTrace,
  PolicyRuleStatus,
} from "@/domain/policy/evaluation";
import { Badge } from "@/components/ui/Badge";
import { useP02Text } from "@/i18n/p02";

const labels: Record<string, string> = {
  "SOURCE-COVERAGE": "Current source verification",
  PROPERTY: "Property rights and consent",
  "PROPERTY-TERM": "Lease and contract term",
  "PROGRAM-REVIEW": "Programme applicability review",
  EXISTING: "Consumer and project type",
  AC: "Inverter capacity",
  NETWORK: "Utility connection study",
  "EXISTING-SCHEME": "Existing solar arrangement",
  TYPE: "Installation type",
  TERM: "Programme duration",
  ZERO: "Zero-export operation",
  ACCOUNT: "Utility account route",
  RIGHTS: "Subscription and certificate rights",
};
export function ruleLabel(id: string) {
  return (
    labels[id] ??
    labels[id.replace(/^[^-]+-/, "")] ??
    id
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
/** Parse only the engine's explicit labelled comparison, never derive a policy limit from project inputs. */
export function capacityComparison(rule: PolicyRuleTrace) {
  if (rule.ruleId !== "ATAP-AC") return null;
  const actual = rule.actual.match(/^(\d+(?:\.\d+)?) kWac$/);
  const limit = rule.expected.match(/^<= (\d+(?:\.\d+)?) kWac$/);
  if (!actual || !limit || Number(limit[1]) <= 0) return null;
  return { actual: Number(actual[1]), limit: Number(limit[1]) };
}
export function CapacitySummary({ rules }: { rules: PolicyRuleTrace[] }) {
  const copy = useP02Text();
  const rule = rules.find((rule) => capacityComparison(rule) !== null);
  const comparison = rule && capacityComparison(rule);
  if (!comparison) return null;
  return (
    <div
      role="img"
      aria-label={`Numerical capacity comparison: ${comparison.actual} kWac proposed; ${comparison.limit} kWac applicable limit`}
      className="rounded-md bg-surface-sunken p-3"
    >
      <div className="flex flex-wrap justify-between gap-2 text-sm">
        <span>
          {comparison.actual} kWac {copy("proposed")}
        </span>
        <strong>
          {comparison.limit} kWac {copy("applicable limit")}
        </strong>
      </div>
      <div className="relative mt-2 h-2.5 rounded bg-border">
        <div
          className={`h-full rounded ${rule?.status === "FAIL" ? "bg-danger" : "bg-accent-strong"}`}
          style={{
            width: `${(comparison.actual / Math.max(comparison.actual, comparison.limit)) * 100}%`,
          }}
        />
        <span
          className="absolute -top-1 h-4 border-l-2 border-ink"
          style={{
            left: `${Math.min(99, (comparison.limit / Math.max(comparison.actual, comparison.limit)) * 100)}%`,
          }}
        />
      </div>
      <p className="mt-2 text-xs text-muted">
        {copy(
          "Numerical screen only; this does not establish utility approval.",
        )}
      </p>
    </div>
  );
}

function RuleRow({ rule }: { rule: PolicyRuleTrace }) {
  const copy = useP02Text();
  const comparison = capacityComparison(rule);
  const Icon =
    rule.status === "PASS"
      ? CheckCircle2
      : rule.status === "FAIL"
        ? CircleX
        : rule.status === "UNKNOWN"
          ? CircleHelp
          : CircleAlert;
  return (
    <details className="py-2">
      <summary className="cursor-pointer text-sm">
        <span className="inline-flex items-center gap-2 font-medium">
          <Icon
            size={15}
            className={
              rule.status === "PASS"
                ? "text-success"
                : rule.status === "FAIL"
                  ? "text-danger"
                  : "text-muted"
            }
          />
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
            {copy(
              rule.status === "PASS"
                ? "Passed"
                : rule.status === "FAIL"
                  ? "Failed"
                  : rule.status === "UNKNOWN"
                    ? "Missing evidence"
                    : "Action required",
            )}
          </Badge>
        </span>
      </summary>
      {comparison && (
        <div
          role="img"
          aria-label={`Inverter capacity ${comparison.actual} kWac; applicable limit ${comparison.limit} kWac`}
          className="my-3 rounded-md bg-surface-sunken p-3"
        >
          <div className="flex flex-wrap justify-between gap-2 text-xs">
            <span>
              {comparison.actual} kWac {copy("proposed")}
            </span>
            <strong>
              {comparison.limit} kWac {copy("applicable limit")}
            </strong>
          </div>
          <div className="relative mt-2 h-3 rounded bg-border">
            <div
              className={`h-full rounded ${rule.status === "FAIL" ? "bg-danger" : "bg-accent-strong"}`}
              style={{
                width: `${(comparison.actual / Math.max(comparison.actual, comparison.limit)) * 100}%`,
              }}
            />
            <span
              className="absolute -top-1 h-5 border-l-2 border-ink"
              style={{
                left: `${Math.min(99, (comparison.limit / Math.max(comparison.actual, comparison.limit)) * 100)}%`,
              }}
            />
          </div>
          <p className="mt-2 text-xs text-muted">{rule.explanation}</p>
        </div>
      )}
      <p className="mt-2 text-sm text-muted">{rule.explanation}</p>
      <dl className="mt-3 grid gap-3 rounded-md bg-surface-sunken p-3 text-sm sm:grid-cols-2">
        <div>
          <dt className="text-xs text-muted">{copy("Actual")}</dt>
          <dd className="mt-1 break-words">{rule.actual}</dd>
        </div>
        <div>
          <dt className="text-xs text-muted">{copy("Expected")}</dt>
          <dd className="mt-1">{rule.expected}</dd>
        </div>
        <div className="sm:col-span-2">
          <dt className="text-xs text-muted">{copy("Required evidence")}</dt>
          <dd className="mt-1">
            {rule.requiredEvidence.join("; ") ||
              "No additional evidence listed for this check."}
          </dd>
        </div>
      </dl>
      <p className="mt-2 break-words text-xs text-muted">
        {rule.ruleId} · {rule.versionId} · {rule.authority}
      </p>
      {!!rule.evidenceIds.length && (
        <p className="mt-1 break-words text-xs text-muted">
          Evidence references: {rule.evidenceIds.join(", ")}
        </p>
      )}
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
  );
}
export function PolicyChecks({ rules }: { rules: PolicyRuleTrace[] }) {
  const copy = useP02Text();
  const [filter, setFilter] = useState<PolicyRuleStatus | "ALL">("ALL");
  return (
    <section aria-label="Programme rule checks" className="space-y-3">
      <div
        role="group"
        aria-label="Filter checks"
        className="flex flex-wrap gap-1"
      >
        {[{ status: "ALL" as const, label: "All checks" }, ...groups].map(
          (g) => (
            <button
              type="button"
              key={g.status}
              aria-pressed={filter === g.status}
              onClick={() => setFilter(g.status)}
              className={`rounded-md border px-2 py-1.5 text-xs ${filter === g.status ? "border-accent-strong bg-accent-soft" : "border-border text-muted"}`}
            >
              {copy(g.label)} ·{" "}
              {g.status === "ALL"
                ? rules.length
                : rules.filter((r) => r.status === g.status).length}
            </button>
          ),
        )}
      </div>
      {groups
        .filter((g) => filter === "ALL" || filter === g.status)
        .map((g) => {
          const matches = rules.filter((r) => r.status === g.status);
          if (!matches.length) return null;
          return g.status === "PASS" && filter === "ALL" ? (
            <details key={g.status} className="border-t border-border pt-3">
              <summary className="cursor-pointer text-sm font-medium text-success">
                {copy("Passed checks")} · {matches.length}
              </summary>
              <div className="mt-2 divide-y divide-border">
                {matches.map((r) => (
                  <RuleRow key={`${r.versionId}-${r.ruleId}`} rule={r} />
                ))}
              </div>
            </details>
          ) : (
            <div key={g.status}>
              <h3 className="text-xs font-medium text-muted">
                {copy(g.label)}
              </h3>
              <div className="divide-y divide-border">
                {matches.map((r) => (
                  <RuleRow key={`${r.versionId}-${r.ruleId}`} rule={r} />
                ))}
              </div>
            </div>
          );
        })}
      {!rules.some((r) => filter === "ALL" || r.status === filter) && (
        <p className="text-sm text-muted">No checks in this group.</p>
      )}
    </section>
  );
}
