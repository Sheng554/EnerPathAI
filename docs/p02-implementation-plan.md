# P02 Implementation Plan and Requirement Traceability

**Package:** P02 — Energy Decision Engine, Policy & Financial Intelligence
**Branch:** `feat/member-b-decision-policy-finance`
**Baseline:** `origin/main` at `e74c31037155d16a95f3d497a56460e8e0923e5b`
**Fixture:** `ENERPATH-FIXTURE-1.0.0`, SHA-256 `f7898c154ed22cf49d0d1e837e83aee601b0eafb82c94fff8b38cc7f7f2ab391`

## Goal and architecture

Deliver P02 inside the existing React 18, TypeScript, Vite, Tailwind, React Router, Zustand and Vitest application. Pure, deterministic energy, tariff, policy, finance, ranking, blocker and geometry functions will consume typed scenario inputs. The shared service adapter will own fixture access and evaluation; assessment review, Policy Centre and Finance Hub will consume one revisioned evaluation rather than calculate their own figures.

The P01 application shell, routes, project/session stores, evidence review and geometry utilities remain the integration baseline. Contract changes are additive. Scenario edits produce new draft evaluations; fixture inputs, approved snapshots, policy history and actual consent are never mutated by a hypothetical simulation.

## Global constraints

- Canonical JSON is immutable; fixture numerical semantics and IDs take precedence over rounded Markdown displays.
- P02 owns FR-021–046. Existing router placeholder FR labels are metadata errors; the original P02 IDs govern traceability.
- Synthetic business values, assumed tariffs, simulated policy screening and project-only finance metrics must be labelled accordingly.
- Unconfirmed incentives and export credits are excluded from base results; GET claims do not change physical grid imports or location-based emissions.
- Unknown remains distinct from zero. Unsupported calculations return an explicit unsupported state, never stale fixture results.
- Do not implement P03 rendering, P04 adoption workflow or P05 regional UI. Expose typed integration seams for those packages.
- Preserve existing role guards, reset registry, service boundary, and existing P01 behavior.

## Repository baseline and plan status

- The original checkout was clean on `main`; latest fetched `origin/main` matched the stated baseline. Member B's branch did not exist, so this branch was created from `origin/main` and pushed.
- Two `npm ci` attempts failed before baseline tests: the first repeatedly received registry `ECONNRESET` responses and ended with npm 11's `Exit handler never called!`; a single-socket retry stalled on the same registry. A direct HTTPS request to the npm registry timed out. Baseline test, typecheck and build outcomes remain pending while local dependency availability is checked.
- P01 currently exposes fixture-only `evaluateScenario`; non-fixture input hashes return `UNSUPPORTED`. `EvidenceReviewPage` has a result slot suitable for replacement. Policy, Finance and Admin routes are placeholders. P01 already owns assessment answers/provenance, reset generation, events, role guards and polygon validation.

## Requirement traceability matrix

| FR | Requirement | Planned domain/service implementation | Planned UI | Verification | Status |
|---|---|---|---|---|---|
| FR-021 | Actual versus projected demand and resource estimates | Energy input projection and provenance | Assessment demand/resource summary | Energy tests; assessment interaction | Planned |
| FR-022 | Separate technology, regulation, funding, procurement and incentives | Five-axis candidate contract | Candidate dimensions and rationale | Ranking tests | Planned |
| FR-023 | Evaluate relevant technologies or explain missing data | Capability-aware candidate enumeration | Feasibility matrix with evidence gaps | Candidate tests | Planned |
| FR-024 | Specific yield or PSH × PR solar calculation | Validated generation model | Method, resource, units and assumptions | TC-04; canonical generation regression | Planned |
| FR-025 | Reconciled generation, self-use, export, curtailment and imports | Monthly/four-block energy balance | Energy balance chart and table | TC-05; conservation invariants | Planned |
| FR-026 | Separate SELCO and export-enabled settlement | Export arrangement and settlement rules | SELCO/ATAP comparison | TC-05; credit-cap and curtailment tests | Planned |
| FR-027 | Configurable, versioned, evidenced tariffs | Tariff assumptions/version contract | Tariff source and assumption labels | Tariff validation and regression tests | Planned |
| FR-028 | Four policy states with rule trace | Screening and RuleTrace evaluator | Policy summary and rule trace | TC-06 | Planned |
| FR-029 | Authority, dates, version and source shown | Canonical policy registry | Searchable policy catalogue | Policy catalogue/UI tests | Planned |
| FR-030 | Conflicts and unknown compatibility inputs | Programme compatibility evaluator | Compatibility and commitment readiness | TC-06; compatibility tests | Planned |
| FR-031 | Compare policy versions; mark affected results stale | Immutable version history and impact diff | Policy impact simulation/reevaluation | TC-07; stale-state tests | Planned |
| FR-032 | Review policy drafts and required tests before publish | Policy lifecycle service; gated demo publish | Policy Admin queue/detail/history | Role and publish-gate tests | Planned |
| FR-033 | Detect layout bounds and obstacle conflicts | Extend/reuse local metre geometry helpers | Constraint results surfaced for P03 | Geometry unit tests | Planned |
| FR-034 | Show evidenced building/shadow/land/hazard conflicts | Capability-aware spatial findings | Evidence-backed conflict states; unknown unavailable | Spatial state tests | Planned |
| FR-035 | Ranking respects constraints/objectives | Deterministic, diversity-lane ranking | Ranked pathways with reasons | TC-08; blocked-candidate tests | Planned |
| FR-036 | Up to three diverse recommendations plus baseline | Candidate classification and selection | Assessment pathway comparison | TC-08; fewer-than-three test | Planned |
| FR-037 | Compare cash, loan, PPA and procurement | Common-horizon financing model | Finance pathway comparison | Canonical scenario tests | Planned |
| FR-038 | Deployable working capital and reserve | Reuse `domain/finance/deployable.ts` | Affordability and funding-gap metrics | TC-09; reserve/budget tests | Planned |
| FR-039 | Validated loan payment/cashflow | Amortisation and DSCR proxy | Loan controls and result explanation | TC-09; zero-rate/invalid-tenure tests | Planned |
| FR-040 | CAPEX, OPEX, net cashflow, NPV and payback | 25-year lifecycle projection | Finance metrics and annual table/chart | Canonical 15-scenario regression | Planned |
| FR-041 | IRR and sensitivity only when defined | Guarded IRR/payback and deterministic variants | N/A reason and sensitivity comparison | Finance edge-case tests | Planned |
| FR-042 | Exclude unconfirmed incentives from base returns | Explicit hypothetical sensitivity input | Base vs hypothetical credit comparison | TC-07; no-credit golden regression | Planned |
| FR-043 | Conservative/base/optimistic scenarios change assumptions | Canonical weather factors and stress inputs | Recomputed scenario comparison | Deterministic sensitivity tests | Planned |
| FR-044 | Explain blockers, evidence, owners and actions | Derived blocker engine | Readiness/blocker summaries | Blocker derivation tests | Planned |
| FR-045 | Counterfactuals never resolve real blockers | Separate immutable simulation state | Consent/policy alternative simulations | Counterfactual invariance tests | Planned |
| FR-046 | Edits trigger consistent recalculation/explanations | Revisioned shared evaluation state and stale-response guard | Assessment, policy and finance share result revision | Adapter/store race and integration tests | Planned |

## Linked requirements and acceptance focus

- P01 integration: reuse `ProjectSummary`, `SiteProfile`, `Datum`, `RuleCheck`, `Blocker`, assessment answers, cross-screen events, service adapter and reset generation. Preserve `PROJ-C`/`C-ORIGINAL` resolution through `SNAP-C-001`.
- P03: expose evaluated energy/finance timelines, policy screening, blockers, geometry validation and change explanations. Do not implement its 3D editor.
- P04: expose quote-driven recalculation, financing alternatives and monitoring stress inputs through typed functions; do not implement adoption/monitor/report routes.
- P05: expose only synthetic aggregate-safe blocker/spatial inputs; do not expose raw bills or finance records.
- NFR-004/005: keyboard focus, accessible numeric controls and table alternatives; NFR-011/012: deterministic evaluation and stale-response protection; NFR-013/014: fixture-first offline behavior and explicit service failures; NFR-015/016: validation and immutable snapshots; NFR-017/018/026/029: evidence, simulation labels, versioned assumptions and en-MY/ms-MY formatting.
- Assigned tests: TC-04 through TC-09 and TC-21 through TC-25 where P02 supplies the behavior. Browser checks will be reported only if actually run.

## Implementation units

1. Establish typed P02 inputs, outputs, provenance, candidate, policy, blocker and shared evaluation contracts.
2. Build energy validation, generation, monthly four-block balance, tariff settlement and emissions; verify Project A and SELCO values.
3. Build affordability, financing models, lifecycle forecasts, sensitivity and canonical scenario regression tests.
4. Build policy registry/screening/versioning, spatial constraints, candidate enumeration/ranking and derived blockers/counterfactuals.
5. Extend the shared service adapter and add revision-safe shared state/reset handling; keep fixture access inside the adapter.
6. Replace the assessment result slot and P02 route placeholders with Assessment, Policy Centre, Policy Admin and Finance Hub screens backed by shared evaluations.
7. Run regression, typecheck, build, canonical audit and available browser checks; complete handoff and update this matrix with evidence and limitations.

## Source reconciliation decisions

- The supplied canonical JSON SHA-256 and the corresponding fixture files remain frozen. Its precision and scenario IDs govern golden output.
- The canonical specification explicitly uses a synthetic four-block load approximation, so recalculated self-use derives from the block minimums; the original 85% is not a fixed multiplier.
- The canonical ATAP model is a hypothetical, capped sensitivity only. The base case has zero export credit. Year 11–25 is self-consumption-only under assumed compliant operation.
- `C-ORIGINAL` is a historical simulated installed/approved result in `SNAP-C-001`, not a flat item in the 15 financial scenarios and not evidence of current approval.
- Policy sources are partial. Unknown rule evidence remains unknown/manual-review; rule screening does not assert official approval.

## Commit and delivery protocol

Each independently reviewable unit will be tested, diff-reviewed, staged selectively, committed with a P02 conventional prefix, pushed to `feat/member-b-decision-policy-finance`, and push-verified. Main and other feature branches remain untouched. Final delivery requires matching local and remote branch SHAs plus actual test/typecheck/build/browser results and a documented list of remaining limitations.
