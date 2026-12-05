"""Audit supplied demo fixture arithmetic without changing the frozen sources.

Run from any directory with Python 3.10+; uses only the standard library.
Checks internal consistency, not the validity of external policies or sources.
"""

from collections import Counter
from hashlib import sha256
import json
from math import isclose, isfinite
from pathlib import Path
import re


ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "docs/canonical-data"
JSON_PATH = DATA / "EnerPath_AI_Canonical_Mock_Data.json"
MD_PATH = DATA / "EnerPath_AI_Canonical_Mock_Data.md"


def main():
    d = json.loads(JSON_PATH.read_text(encoding="utf-8"))
    a = d["assumptions"]
    counts = Counter()
    failures = []

    def check(group, condition, detail):
        counts[group] += 1
        if not condition:
            failures.append({"group": group, "detail": detail})

    def close(group, actual, expected, detail):
        check(group, actual is not None and isfinite(actual)
              and isclose(actual, expected, abs_tol=0.01, rel_tol=0), detail)

    digest = sha256(JSON_PATH.read_bytes()).hexdigest()
    declared = re.search(r"SHA-256 of JSON companion: `([a-f0-9]{64})`",
                         MD_PATH.read_text(encoding="utf-8"))[1]
    check("source", digest == declared, "JSON checksum declared by Markdown")
    check("source", d["fixtureVersion"] == "ENERPATH-FIXTURE-1.0.0", "Version")
    close("energy", sum(a["monthlySpecificYield"]), a["annualSpecificYield"], "Yield sum")
    close("bills", sum(b["importKwh"] for b in d["bills"]), 1200000, "Annual imports")
    close("bills", sum(b["totalRm"] for b in d["bills"]), 600000, "Annual bill")
    close("bills", sum(b["maximumDemandKw"] for b in d["bills"])/12, 300, "Mean MD")
    close("bills", d["bills"][-1]["maximumDemandKw"], 310, "November MD")

    inputs = {s["scenarioId"]: s for s in d["scenarioInputs"]}
    results = {s["scenarioId"]: s for s in d["scenarioResults"]}
    finances = {s["id"]: s for s in d["financialResults"]}
    check("identity", len(inputs) == len(results) == len(finances) == 15, "Unique scenario IDs")
    check("identity", set(inputs) == set(results) == set(finances)
          == set(d["monthlyByScenario"]), "Scenario ID alignment")
    for ref in d["top3"]:
        check("identity", ref["id"] in results, "Top3 reference " + ref["id"])

    def energy(capacity, demand, weather, year, zero_export):
        totals = Counter()
        for y in a["monthlySpecificYield"]:
            scale = demand / 1200000
            load = [20000*scale, 200*y*0.35*scale, 20000*scale,
                    (60000-200*y*0.35)*scale]
            potential = capacity*y*weather*(1-a["degradationFraction"])**(year-1)
            pv = [potential*0.25, potential*0.5, potential*0.25, 0]
            used = sum(min(l, g) for l, g in zip(load, pv))
            surplus = potential-used
            totals.update({"potentialGenerationKwh": potential, "selfUseKwh": used,
                           "exportKwh": 0 if zero_export else surplus,
                           "curtailmentKwh": surplus if zero_export else 0,
                           "generationKwh": used if zero_export else potential,
                           "gridImportKwh": sum(load)-used})
        return totals

    for sid, f in finances.items():
        r = results[sid]
        inp = inputs[sid]
        demand = 1800000 if sid == "P-FUTURE" else 1200000
        check("identity", r["projectId"] == inp["projectId"], sid + " project")
        check("identity", r["revision"] == inp["revision"], sid + " revision")
        close("finance", f["npvRm"], sum(cf/(1+a["discountRate"])**t
              for t, cf in enumerate(f["annualCashflows"])), sid + " NPV")
        if f["irRPercent"] is not None:
            rate = f["irRPercent"]/100
            close("finance", sum(cf/(1+rate)**t for t, cf
                  in enumerate(f["annualCashflows"])), 0, sid + " IRR residual")
        for key in ["upfrontRm", "monthlyDebtRm", "annualNetRm", "npvRm"]:
            close("cross_view", r[key]["value"], f[key], sid + " " + key)
        check("cross_view", r["annualCashflows"] == f["annualCashflows"], sid + " cashflows")
        check("finance", len(f["timeline"]) == 25 and len(f["annualCashflows"]) == 26,
              sid + " horizon")
        monthly = d["monthlyByScenario"][sid]
        check("energy", len(monthly) == 12, sid + " monthly horizon")
        for key in ["potentialGenerationKwh", "generationKwh", "selfUseKwh",
                    "exportKwh", "curtailmentKwh", "gridImportKwh", "exportCreditRm"]:
            close("cross_view", sum(m[key] for m in monthly), f["timeline"][0][key],
                  sid + " monthly/annual " + key)
        cumulative = f["annualCashflows"][0]
        for row in f["timeline"]:
            year = row["year"]
            capacity = 0 if f["financingModel"] == "PPA" and year > a["ppaYears"] else f["capacityKwp"]
            zero_export = f["scheme"] == "SELCO" or year > a["atapYears"]
            expected = energy(capacity, demand, f["weatherFactor"], year, zero_export)
            for key, value in expected.items():
                close("energy", row[key], value, f"{sid} year {year} {key}")
            net = (row["avoidedRm"] + row["exportCreditRm"] - row["omRm"]
                   - row["debtServiceRm"] - row["ppaPaymentRm"]
                   - row["procurementPremiumRm"] - row["replacementRm"])
            close("finance", row["netBenefitRm"], net, f"{sid} year {year} net")
            close("finance", f["annualCashflows"][year], net, f"{sid} year {year} cashflow")
            cumulative += net
            close("finance", row["cumulativeRm"], cumulative, f"{sid} year {year} cumulative")
            close("finance", row["avoidedRm"], row["selfUseKwh"]*a["avoidableRateRmPerKwh"],
                  f"{sid} year {year} avoided")
            if not f["creditScenario"] or year > a["atapYears"]:
                close("finance", row["exportCreditRm"], 0, f"{sid} year {year} no credit")

    for o in d["monitoring"]:
        for field, denominator in [("baselineDeviationPct", "baselineKwh"),
                                   ("adjustedDeviationPct", "weatherAdjustedKwh")]:
            if o["actualKwh"] is None or not o[denominator]:
                check("monitoring", o[field] is None, o["id"] + " missing deviation")
            else:
                close("monitoring", o[field], (o["actualKwh"]-o[denominator])/o[denominator]*100,
                      o["id"] + " " + field)
    observations = {o["id"] for o in d["observationRecords"]}
    snapshots = {s["id"] for s in d["scenarioSnapshots"]}
    for event in d["diagnosisEvents"]:
        check("identity", event["baselineSnapshotId"] in snapshots
              and set(event["observationIds"]) <= observations, event["id"] + " references")

    cohort = d["regionalEngineOnlySyntheticCohort"]
    stages = ["ASSESSED", "FEASIBLE", "RFQ", "FINANCED", "SIGNED", "IMPLEMENTED"]
    fields = ["assessed", "feasible", "rfq", "financingArranged", "signed", "implemented"]

    def aggregate(rows, out):
        close("regional", out["groupCount"], len(rows), out["zoneId"] + " count")
        for idx, field in enumerate(fields):
            close("regional", out[field], sum(stages.index(r["stage"]) >= idx for r in rows), field)
        close("regional", out["potentialCapacityKwp"], sum(r["capacityKwp"] for r in rows), "Candidate capacity")
        close("regional", out["verifiedCapacityKwp"], sum(r["capacityKwp"] for r in rows
              if r["stage"] == "IMPLEMENTED"), "Demo installed capacity")
        for barrier, count in out["barrierCounts"].items():
            close("regional", count, sum(barrier in r["barriers"] for r in rows), barrier)

    for out in d["regionalAggregates"]:
        if out["suppressed"]:
            check("regional", all(out[k] is None for k in ["groupCount", *fields,
                  "potentialCapacityKwp", "verifiedCapacityKwp"])
                  and all(v is None for v in out["barrierCounts"].values()), "Small-cell suppression")
        else:
            aggregate([r for r in cohort if out["zoneId"] == "ALL" or r["zoneId"] == out["zoneId"]], out)
    revocation = d["regionalConsentRevocation"]
    aggregate([r for r in cohort if r["id"] != revocation["engineOnlyRevokedId"]], revocation["aggregateAfter"])
    for case in d["interventionCases"]:
        budget = case["fundRm"]
        touched, new, capacity = set(), set(), 0
        remaining = Counter({k: 0 for k in ["FINANCE", "LANDLORD", "POLICY", "TECHNICAL"]})
        for row in sorted(cohort, key=lambda r: r["id"]):
            before = set(row["barriers"])
            after = before.copy()
            if "FINANCE" in after and budget >= 25000:
                budget -= 25000
                after.remove("FINANCE")
            if case["landlordMediation"]:
                after.discard("LANDLORD")
            if case["policyAdvisory"]:
                after.discard("POLICY")
            if before != after:
                touched.add(row["id"])
            if before and not after:
                new.add(row["id"])
                capacity += row["capacityKwp"]
            remaining.update(after)
        for key, expected in {"allocatedFundingRm": case["fundRm"]-budget,
                              "uniqueBusinessesTouched": len(touched), "newlyFeasible": len(new),
                              "additionalFeasibleCapacityKwp": capacity,
                              "newFeasibleTotal": sum(not r["barriers"] for r in cohort)+len(new)}.items():
            close("interventions", case[key], expected, str(case["fundRm"]) + " " + key)
        check("interventions", dict(remaining) == case["remainingBarrierCounts"], "Remaining barriers")

    report = {"fixtureVersion": d["fixtureVersion"], "jsonSha256": digest,
              "markdownSha256": sha256(MD_PATH.read_bytes()).hexdigest(),
              "checks": dict(sorted(counts.items())), "totalChecks": sum(counts.values()),
              "failures": failures,
              "scope": "Internal arithmetic and selected reference consistency; not external-source verification, full schema validation, or frontend tests."}
    print(json.dumps(report, indent=2))
    return 1 if failures else 0


if __name__ == "__main__":
    raise SystemExit(main())
