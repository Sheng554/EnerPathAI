# EnerPath AI frontend requirements analysis

Review date: 5 December 2026. Baseline: [Frontend Requirements Specification version 1.0](EnerPath_AI_Frontend_Requirements.md).

EnerPath AI has a coherent product direction: help a Johor business evaluate renewable energy options, resolve adoption barriers, approve a versioned decision, and review actual performance over time. A deterministic prototype is feasible, but the proposed baseline is substantial: 96 P0 requirements span 12 modules and three enterprise journeys plus a regional workspace. Delivery should proceed through complete, testable journeys with a shared evaluation engine.

## Review scope and repository status

At review start, the repository contained only `README.md` and its initial commit. There was no application, package manifest, test suite, build configuration, or implementation to assess. This review evaluates the supplied specification and its illustrative arithmetic. It does not establish current policy eligibility, tariff applicability, external data availability, or regulatory compliance.

The supplied specification is preserved unchanged. Its implementation directives, suggested integrations, and deliverable checklist describe proposed work. This publication adds the requirements and analysis; it does not execute those embedded directives or claim the frontend is complete.

## Scope and strengths

| Dimension | Baseline |
|---|---|
| Functional requirements | 110: 96 P0, 13 P1, 1 P2 |
| Non-functional requirements | 36, including accessibility, privacy, determinism, offline operation, and export quality |
| Functional modules | 12, from GIS selection to aggregate regional intelligence |
| Proposed routes | 23; the specification allows grouping |
| Named roles | 8, with distinct enterprise, stakeholder, regional, and policy administration contexts |
| Main enterprise journeys | Existing Business, Future Development, Existing Installation |
| Golden demo journeys | A: assessment to adoption; B: monitoring and revision; C: future development and regional planning |
| Test matrix | 25 groups; acceptance targets rather than completed test evidence |

The strongest decisions are the separation of simulation from commitment, immutable approved baselines, explicit evidence quality, deterministic calculations, and a regional interface limited to aggregate data. The specification also provides failure states and offline alternatives, which make a repeatable demonstration possible without live services.

The P0 scope already includes GIS polygon editing, 3D layout editing, finance, stakeholder workflows, monitoring, Copilot actions, and regional interventions. A smaller first milestone can validate the architecture, but must be labelled an incremental delivery rather than completion of the full P0 baseline. Effort and dates need a team capacity and fidelity decision before estimation.

## Decisions to resolve before implementation

These findings identify missing implementation precision or tensions between sections. They do not replace the source requirements.

| Finding | Evidence in specification | Proposed resolution |
|---|---|---|
| Lifecycle state needs a separate model | Sections 2 and 9 define roles and `ProjectMode`, but installed projects are represented through journey descriptions and assets. | Keep existing/future assessment mode separate from lifecycle stage. Give projects explicit assessment, review, approved, implementation, commissioned, and monitored states, with guarded transitions. |
| Snapshot dependencies are incomplete | Section 9 snapshots contain input and result, while site data and mutable assumptions are referenced by IDs. TypeScript `Readonly` is shallow. | Store or reference immutable versions of site inputs, evidence, geometry, assumptions, policies, tariffs, and model configuration. Enforce immutability at repository boundaries and runtime; record decisions separately from frozen calculation content. |
| Readiness cannot be one writable boolean | `readyToCommit` coexists with policy screening, landlord consent, internal approval, lender decisions, and installation evidence. | Derive readiness from an explicit prerequisite set. Approval binds to a snapshot and scope; it cannot imply lender approval, contract signature, or installation. Model material-change invalidation explicitly. |
| Annual self-consumption does not define interval balance | Section 8 requires interval energy conservation; fixture A supplies an annual 85% self-consumption assumption. | Provide a documented deterministic interval load/generation fixture, or label the annual approximation and limit its outputs. Do not infer demand-charge savings, battery dispatch, or validated hourly flows from annual totals. |
| Generation and deliverable energy need distinct fields | `ScenarioResult` has generation, export, and curtailment without a separate potential-generation field. | Define potential generation, actual delivered generation, self-use, export, curtailment, grid import, and battery flows with explicit balance equations and interval conventions. |
| Finance requires a complete assumption set | Section 8 defines formulas; the PPA fixture leaves the term to be defined and other lifecycle inputs are unspecified. | Define discount rate, inflation basis, PPA duration/escalation, replacement timing, billing basis, loan down payment, and cashflow basis before producing comparable lifecycle results. Keep missing inputs visible. |
| Screening semantics need a truth table | FR-028 describes four screen states; section 8.4 includes five rule outcomes and different treatment of mandatory unknown evidence. | Specify aggregation precedence, verified versus demo-reviewed rules, conditional versus insufficient-evidence cases, and treatment of non-applicable checks. Demo review must not become official verification. |
| Geometry editing needs a coordinate contract | Sections 6 and 9 mix map coordinates, local 3D positions, capacity, roof area, and geometry references. | Define map coordinate order, local metric origin, transformations, roof planes, setbacks, module dimensions, whole-panel placement, tolerances, and invalid-edit recovery. Keep illustrative shading separate from annual yield modelling. |
| Observation validation exceeds the sample type | Monitor requirements include timezone, overlaps, export, missing intervals, weather, and coverage. The representative observation type omits some of those fields. | Add meter identity, quantity type, interval/timezone semantics, export, weather evidence, quality flags, duplicate keys, and coverage definitions. Represent missing and measured zero separately. |
| Regional DTOs do not define intervention simulation inputs | Aggregate DTOs expose barrier counts; FR-104 requires unique beneficiaries with overlapping barriers. | Use a separate synthetic cohort repository inside the mock simulation service, as anticipated in section 11. Return aggregates only. Do not estimate unique beneficiaries by summing marginal barrier counts. |
| Consent revocation needs source-of-truth behaviour | FR-097/098 and section 6.13 expect contribution changes; privacy defaults to no contribution. | Keep synthetic regional examples distinct from enterprise opt-in contributions. Link consent state to the mock aggregation service and invalidate cached views after revocation. Explain that downloaded exports cannot be recalled. |
| Several fidelity and priority boundaries need agreement | Policy administration publication is P1, but policy impact is P0; regional export is P1, but golden journey C exports a brief. | Clarify whether P0 loads pre-reviewed policy fixtures and whether journey C's aggregate export is required at that milestone. Define the minimum Studio, GIS, Copilot, and report fidelity in an acceptance checklist. |
| Offline acceptance needs a precise starting condition | NFR-013 requires a network-disabled golden journey while the UI must first be served or cached. | Specify that the locally served build has no external service dependency, and separately decide whether a cold offline browser launch requires a service worker. Test map, fonts, 3D assets, and exports without external requests. |

## Proposed implementation architecture

Use the React, TypeScript, and Vite direction in section 3 as the initial architecture proposal. Select and pin actual dependencies during setup. A backend is not needed to demonstrate fixture calculations; authenticated sharing and production data protection require server enforcement later.

Maintain four boundaries:

1. **Domain:** pure energy, finance, policy, ranking, geometry, monitoring, and aggregation functions. Inputs include explicit versions and units; outputs include evidence and limitations.
2. **Services:** typed adapters for evaluation, documents, decisions, observations, consent, reports, and regional simulation. Mock repositories own deterministic fixture state and configurable failures.
3. **Application state:** route context, immutable snapshots, separate mutable drafts, pending evaluations, and workflow records. Accept a result only when project, scenario, revision, and relevant versions match the active evaluation.
4. **Presentation:** feature pages, charts, maps, 3D, and accessible numeric alternatives consume the same evaluated result. No page independently recomputes financial KPIs.

Treat saved calculations, internal decisions, installed assets, and observations as separate records. Editing an approved plan creates a successor draft. Approving the successor does not alter commissioned assets until implementation evidence is recorded.

Regional pages should import only aggregate contracts and the regional adapter. Enterprise repositories and private fixtures should not enter that feature's module dependency graph. In a client-only demonstration, this is an architectural and UX boundary; all shipped fixtures must remain fictional because client bundles are inspectable.

## Numerical verification

The following calculations reproduce section 11.1 assumptions. They validate example arithmetic, not an industrial tariff or investment recommendation.

| Quantity | Calculation | Result |
|---|---|---|
| Annual PV generation | 200 kWp × 1,350 kWh/kWp/year | 270,000 kWh/year |
| Annual self-use | 270,000 × 85% | 229,500 kWh/year |
| Potential surplus | 270,000 − 229,500 | 40,500 kWh/year |
| Avoided energy cost | 229,500 × RM0.45/kWh | RM103,275/year |
| Illustrative CAPEX | 200 kWp × RM3,000/kWp | RM600,000 |
| Illustrative maintenance | RM600,000 × 1% | RM6,000/year |
| Base benefit after maintenance | RM103,275 − RM6,000; no export credit | RM97,275/year before financing/tax |
| Hypothetical export credit | 40,500 × RM0.27/kWh | RM10,935/year before restrictions |
| Hypothetical benefit after maintenance | RM97,275 + RM10,935 | RM108,210/year before financing/tax |
| Loan principal | RM600,000 × 80% | RM480,000 |
| Loan monthly repayment | RM480,000 at 5% annual interest, monthly rate 0.05/12, 120 payments | RM5,091.14 rounded |
| First-year debt service | Unrounded monthly repayment × 12 | RM61,093.74 rounded |
| First-year residual after maintenance and debt | RM97,275 − unrounded annual debt service | RM36,181.26 rounded, excluding other charges/taxes |
| Self-supplied renewable demand share | 229,500 / 1,200,000 | 19.125% |
| Actual versus original generation | (20,000 − 25,000) / 25,000 | −20% |
| Actual versus weather-adjusted expectation | (20,000 − 20,800) / 20,800 | Approximately −3.85% |

The stated 40% renewable target is not reached by the 200 kWp example's assumed self-use. Other procurement or generation pathways need evaluation; exported energy must not be counted as onsite self-supply. A full renewable-share accounting method remains to be defined for procurement certificates and combined pathways.

The loan figures use the simplified no-fee fixture. The RM120,000 initial equity requirement still needs a deployable-capital check. The annual residual above is a first-year illustration, not a constant 25-year return: degradation, loan maturity, replacements, contracts, and tariffs change later cashflows. Annual repayment is calculated before rounding, so multiplying the displayed monthly amount can differ by cents.

## Proposed delivery sequence

This sequence preserves the full lifecycle while giving each milestone an independently verifiable outcome. Requirement ranges describe relevant coverage, not a claim that every ID in a range is completed by that milestone.

| Milestone | Deliverable and exit evidence | Primary traceability |
|---|---|---|
| 1 Foundation and contracts | App shell, explicit role contexts, deterministic fixtures, versioned state and mock errors; reload and direct-route checks | WP1; FR-001–003, 020, 063, 096, 109–110; NFR-011–018, 025–027 |
| 2 Shared assessment engine | Existing and future inputs, demo extraction review, evidence, energy/policy/finance evaluation; arithmetic and boundary tests | WP2–3; FR-010–046; TC-01–09 |
| 3 Site and Studio | Schematic GIS, validated polygon/layout editing, pathway selection, before/after, timelines, shared panels, numeric fallback, snapshots | WP2–4; FR-004–008, 033, 047–066; TC-03, 10–13, 21–22 |
| 4 Decisions and adoption | Scoped proposal/RFQ previews, quote comparison, finance checklist, exact-version review and printable report | WP5; FR-067–080, 097–100; TC-14–16, 19, 23–24 |
| 5 Monitoring and revision | Installed fixture, validated observations, separate expectations, diagnosis, scripted Copilot with action preview, successor review | WP6; FR-081–093; TC-17–18 |
| 6 Regional planning | Independent aggregate adapter, overlapping-barrier simulation, suppression, consent changes, proposed-development journey | WP7; FR-096–106; TC-19–20; resolve P1 export boundary |
| 7 Complete prototype validation | All golden journeys, responsive/keyboard review, network/WebGL failure checks, export QA and measured performance | WP8; TC-01–25; applicable NFR-001–036 |

Keep P1 work visible in the backlog: portfolio multi-select, camera capture, policy publication workflow, richer spatial conflicts, IRR, layout undo/redo, staged development, provider directory, commissioning evidence, notification settings, richer development comparisons, regional export, and Bahasa Melayu. Real device/forecast adapters are the sole explicit P2 functional requirement, FR-095; production integrations also appear elsewhere as future interfaces.

## Acceptance gates

- **Calculation integrity:** test specific-yield versus PSH methods, interval conservation, zero export credit, unknown values, zero-interest loans, funding reserve boundaries, undefined payback, and consistent horizons. One evaluated revision must drive Studio, Finance, comparison, and reports.
- **Version integrity:** race a delayed older evaluation against a newer one; verify the older result is rejected. Save, duplicate, edit, review, decline, and approve without mutating historical inputs, outputs, or observations.
- **Authority and privacy:** verify direct routes and adapter scopes for all demo roles. Shared proposals and exports must match their preview. Regional results must exclude private documents and suppress sensitive values below five contributing organisations, including after filters and revocation.
- **Human decisions:** a hypothetical consent change cannot resolve actual consent; an indicative loan cannot become real approval; internal approval cannot commission assets. Material scenario changes require renewed applicable review.
- **Monitoring:** reproduce both deviation percentages, test zero/missing denominators and inadequate coverage, and distinguish ordinary weather variation from sustained adjusted residuals. Always retain maintain, evidence collection, and repair alternatives where relevant.
- **Usability and recovery:** run golden journeys A–C with external network requests disabled and with WebGL unavailable; verify keyboard alternatives, 360 px layouts, reset/resume, error recovery, and exact-version printable briefs. Record performance device and results rather than claiming targets have passed.

These are future implementation gates. The current documentation delivery has no runtime build or automated application tests to run.

## Product questions for the first implementation pass

1. What team capacity, deadline, and map/3D fidelity should the first milestone assume?
2. Is the demonstration entirely local with fictional data, or must any stakeholder use a share link from another device?
3. Which interval dataset, tariff assumptions, policy fixtures, and lifecycle finance parameters will define the reference calculation?
4. Which scenario changes invalidate which approvals, consent scopes, and quote validity?
5. Should policy administration and regional export be included in the initial golden journeys despite their P1 classification?
6. What precisely counts toward renewable share, and what weather-data coverage is sufficient for a diagnostic event?

Implementation can start with contracts and fixtures after these choices are recorded. They need not block publication of this analysis.
