# P02 Implementation Handoff

**Branch:** `feat/member-b-decision-policy-finance`  
**Scope:** FR-021–046 from Energy Decision Engine, Policy & Financial Intelligence  
**Fixture:** `ENERPATH-FIXTURE-1.0.0` — SHA-256 `f7898c154ed22cf49d0d1e837e83aee601b0eafb82c94fff8b38cc7f7f2ab391`

The branch is based on `e74c310`. During implementation, `origin/main` advanced to `61208e6` with P03 Studio/enterprise changes. This P02 delivery remains isolated and was not merged or rebased onto the newer mainline; reconcile both packages before a combined release.

## Delivered

- Deterministic solar generation, monthly/four-block load matching, SELCO/ATAP settlement, tariff assumptions and physical emissions calculations.
- Lifecycle finance calculations for cash, loan, PPA and procurement pathways, reserve-adjusted affordability, 25-year cashflows, NPV, payback, guarded IRR/ROI and recomputed resource sensitivities.
- Source-aware policy screening and compatibility, structured version diffs, required-test/reviewer gates, demo-only publish and rollback history.
- Roof layout validation, capability-aware spatial findings, five-axis feasibility dimensions, diverse pathway ranking, baseline comparison and derived blockers.
- A typed shared service adapter and revisioned evaluation store. Assessment review, Policy Centre and Finance Hub consume the same evaluation bundle; edits create new draft revisions, stale requests are discarded, and counterfactual inputs stay separate from assessment facts.
- Policy Admin screens for draft review and demo lifecycle actions. Administration is available only under the Policy Administrator demo role; the role selector is a user-interface preview, not backend authorization.
- Explicit integration seams for P03 geometry/Studio, P04 financing readiness and P05 aggregate-safe blocker/spatial use. Those packages’ product workflows remain outside this implementation.

## Verification

- `npm test -- --run` — 13 test files, 130 tests passed.
- `npm run typecheck` — passed.
- `npm run build` — passed. Vite reports the existing large-chunk warning for the fixture/application and 3D bundles.
- Browser verification on the feature branch dev server:
  - Project A Finance Hub: displayed canonical metrics and year 0–25 table; editing CAPEX from RM3,000 to RM3,200/kWp produced a new revision, RM640,000 system CAPEX and a recalculated NPV; reset restored the canonical RM600,000 / RM611,626 values.
  - Project B Finance Hub: selecting the High case changed annual demand from 1.8M to 2.4M kWh and recomputed benefit, payback and NPV; reset restored the Base case.
  - Project A assessment review: showed evidence provenance/quality, 200 kWp generation, monthly energy balance, baseline and three ranked pathways, missing-evidence technology matrix, tariff summary and blockers.
  - Policy Centre: showed all 10 policy records and rule traces; simulated property consent changed only the isolated draft, preserved missing spatial findings, and reset returned the actual evidence state.
  - Policy Admin: route denied the Business Owner demo role and loaded for Policy Administrator; canonical version detail showed source, applicability, structured comparison and impact history.
- The canonical fixture test and adapter tests verify fixture identity and expected scenario values. No fixture file was changed.

## Known limits

- Policy records are based on the supplied fixture and include partial/manual source checks. Screening is a prototype rule trace, not legal advice, official approval or a guarantee that a real programme accepts an application.
- Demand profiles, tariffs, finance assumptions and equipment costs remain synthetic or assumed unless explicitly shown otherwise. Forecasts are planning estimates, not engineering designs, bank offers or company underwriting.
- No live utility/network study, current authoritative rule feed, actual consent evidence or lender quotation is connected. Unknown spatial layers remain unknown; this implementation does not establish zoning, flood or land-use clearance.
- Unsupported candidate technologies are enumerated with required evidence. Their missing generation, cost and finance outputs are left blank.
- Role checks in the frontend are demo UX only. Production use needs server-side authorization, audit storage and an authoritative policy/source review service.
- The P03/P04/P05 handoff points are typed seams, not those packages’ complete workflows.

See [the implementation plan and FR traceability matrix](p02-implementation-plan.md) for requirement-by-requirement evidence.
