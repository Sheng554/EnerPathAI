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
- The public npm registry initially returned repeated `ECONNRESET` responses and npm 11's `Exit handler never called!`; dependencies were installed from the npm mirror with lockfile integrity checks and without editing the package manifest or lockfile.
- Unmodified-code baseline: `npm test` passed (67/67); `npm run typecheck` passed; `npm run build` passed with Vite's existing large-chunk warning; `python scripts/audit_canonical_mock_data.py` passed all 4,494 checks. Existing React Router future-flag and React `act(...)` warnings were present in tests. No lint script is defined.
- P01 currently exposes fixture-only `evaluateScenario`; non-fixture input hashes return `UNSUPPORTED`. `EvidenceReviewPage` has a result slot suitable for replacement. Policy, Finance and Admin routes are placeholders. P01 already owns assessment answers/provenance, reset generation, events, role guards and polygon validation.

### Implementation evidence (in progress)

- Energy engine unit is implemented in `src/domain/energy/calculations.ts` with 17 focused Vitest cases in `src/tests/energy.test.ts`. It covers specific yield and PSH × PR, annual degradation, four-block/monthly conservation, SELCO/ATAP behavior, unknown tariff and demand inputs, verified versus hypothetical export-credit gating, MAQ caps, physical emissions, and calendar billing days. Full verification after the unit: `npm test` passed (84/84), `npm run typecheck` passed, `npm run build` passed with the existing large-chunk warning, and the canonical audit passed all 4,494 checks.
- Finance engine is implemented in `src/domain/finance/calculations.ts` with loan validation, reserve-adjusted affordability, equity-basis lifecycle cashflows, NPV/payback/guarded IRR, DSCR proxy, replacement timing, PPA/GET terms, and three recomputed weather sensitivities. Focused tests recalculate all 15 canonical scenario financial results from their inputs; focused finance tests pass (11 cases). UI and shared service integration remain pending.
- Policy registry and screening are implemented in `src/domain/policy/evaluation.ts`, mapping the 10 canonical policy versions into authority/source/date records and evaluating ATAP, SELCO and GET with rule traces, unknown evidence, lease-term checks, programme conflicts and separate commitment readiness. Manual/partial source records stay in review. Focused policy tests pass (8 cases); version lifecycle and UI remain pending.
- Policy version functions in `src/domain/policy/versions.ts` compare structured metadata/rules, gate reviewer acceptance and demo-only publication on required tests, record immutable history, create rollback successors, and mark affected evaluations stale without changing their historical revision. Focused lifecycle tests pass (5 cases); policy UI remains pending.
- Shared layout utilities in `src/domain/geometry/layout.ts` validate canonical existing/future roofs in metre coordinates, generate grid placements, check bounds/obstacles/overlaps, and calculate grid capacity. `spatialEvidence.ts` reports verified conflicts, assumed review items, and unavailable layers without treating missing zoning/flood data as clear. Layout/spatial tests pass (8 cases); feature display remains pending.
- `src/domain/optimisation/ranking.ts` implements three deterministic diversity lanes, explicit five-axis candidate dimensions, objective-aware primary ordering, hard-failure/budget filtering, canonical Top 3 ordering, baseline separation and fewer-than-three results. Focused ranking tests pass (3 cases); scenario enumeration and UI binding remain pending.

## Requirement traceability matrix

| FR | Requirement | Planned domain/service implementation | Planned UI | Verification | Status |
|---|---|---|---|---|---|
| FR-021 | Actual versus projected demand and resource estimates | Energy input projection and provenance | Assessment demand/resource summary | Energy tests; assessment interaction | Planned |
| FR-022 | Separate technology, regulation, funding, procurement and incentives | Five-axis candidate contract | Candidate dimensions and rationale | Five dimensions and rationale on ranked candidates | Partial contract; candidate mapping/UI pending |
| FR-023 | Evaluate relevant technologies or explain missing data | Capability-aware candidate enumeration | Feasibility matrix with evidence gaps | Candidate tests | Planned |
| FR-024 | Specific yield or PSH × PR solar calculation | Validated generation model | Method, resource, units and assumptions | 17 focused energy tests | Domain implemented; UI pending |
| FR-025 | Reconciled generation, self-use, export, curtailment and imports | Monthly/four-block energy balance | Energy balance chart and table | Project A monthly and annual assertions; conservation invariants | Domain implemented; UI pending |
| FR-026 | Separate SELCO and export-enabled settlement | Export arrangement and settlement rules | SELCO/ATAP comparison | SELCO curtailment, ATAP caps and term tests | Domain implemented; UI pending |
| FR-027 | Configurable, versioned, evidenced tariffs | Tariff assumptions/version contract | Tariff source and assumption labels | Unknown rate and base/hypothetical evidence-gating tests | Partial domain contract; UI pending |
| FR-028 | Four policy states with rule trace | Screening and RuleTrace evaluator | Policy summary and rule trace | ATAP/SELCO/GET and evidence-state tests | Domain implemented; UI pending |
| FR-029 | Authority, dates, version and source shown | Canonical policy registry | Searchable policy catalogue | 10 canonical records preserve metadata and source refs | Domain implemented; UI pending |
| FR-030 | Conflicts and unknown compatibility inputs | Programme compatibility evaluator | Compatibility and commitment readiness | ATAP/SELCO conflict; CRESS and hybrid unknown tests | Domain implemented; UI pending |
| FR-031 | Compare policy versions; mark affected results stale | Immutable version history and impact diff | Policy impact simulation/reevaluation | Structured diff; stale-impact/history-preservation tests | Domain implemented; UI pending |
| FR-032 | Review policy drafts and required tests before publish | Policy lifecycle service; gated demo publish | Policy Admin queue/detail/history | Required-test, separate-reviewer and publication-gate tests | Domain implemented; UI pending |
| FR-033 | Detect layout bounds and obstacle conflicts | Extend/reuse local metre geometry helpers | Constraint results surfaced for P03 | Canonical GEOM-A/GEOM-B bounds, obstacle and overlap tests | Domain implemented; UI pending |
| FR-034 | Show evidenced building/shadow/land/hazard conflicts | Capability-aware spatial findings | Evidence-backed conflict states; unknown unavailable | Verified/assumed/missing spatial evidence tests | Domain implemented; UI pending |
| FR-035 | Ranking respects constraints/objectives | Deterministic, diversity-lane ranking | Ranked pathways with reasons | Objective, budget/hard-failure and exclusion tests | Domain implemented; UI pending |
| FR-036 | Up to three diverse recommendations plus baseline | Candidate classification and selection | Assessment pathway comparison | Canonical Top 3 and fewer-than-three tests | Domain implemented; candidate mapping/UI pending |
| FR-037 | Compare cash, loan, PPA and procurement | Common-horizon financing model | Finance pathway comparison | All 15 canonical scenarios | Domain implemented; UI pending |
| FR-038 | Deployable working capital and reserve | Reuse `domain/finance/deployable.ts` | Affordability and funding-gap metrics | Reserve, unknown and budget-gap tests | Domain implemented; UI pending |
| FR-039 | Validated loan payment/cashflow | Amortisation and DSCR proxy | Loan controls and result explanation | Zero-rate, invalid-tenure and canonical payment tests | Domain implemented; UI pending |
| FR-040 | CAPEX, OPEX, net cashflow, NPV and payback | 25-year lifecycle projection | Finance metrics and annual table/chart | Canonical 15-scenario regression | Domain implemented; UI pending |
| FR-041 | IRR and sensitivity only when defined | Guarded IRR/payback and deterministic variants | N/A reason and sensitivity comparison | Undefined and non-conventional cashflow tests | Domain implemented; UI pending |
| FR-042 | Exclude unconfirmed incentives from base returns | Explicit hypothetical sensitivity input | Base vs hypothetical credit comparison | Base exclusion and sensitivity comparison tests | Domain implemented; UI pending |
| FR-043 | Conservative/base/optimistic scenarios change assumptions | Canonical weather factors and stress inputs | Recomputed scenario comparison | Recalculated weather-factor cases | Domain implemented; UI pending |
| FR-044 | Explain blockers, evidence, owners and actions | Derived blocker engine with finance, property, policy, technical, geometry and spatial prerequisites | Readiness/blocker summaries | Blocker derivation tests | Domain implemented; UI pending |
| FR-045 | Counterfactuals never resolve real blockers | Separate immutable simulation state; consent, capacity, finance model and network cap draft changes | Consent invariance and recomputed finance tests | Counterfactual invariance tests | Domain implemented; UI pending |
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
