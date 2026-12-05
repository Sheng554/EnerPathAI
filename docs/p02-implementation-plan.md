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
- While P02 was in progress, `origin/main` advanced from `e74c310` to `61208e6` with P03 Studio/enterprise commits. This P02 branch stays on its original base and was not merged or rebased into `main`; combine/reconcile with the new mainline before a joint release.
- The public npm registry initially returned repeated `ECONNRESET` responses and npm 11's `Exit handler never called!`; dependencies were installed from the npm mirror with lockfile integrity checks and without editing the package manifest or lockfile.
- Unmodified-code baseline: `npm test` passed (67/67); `npm run typecheck` passed; `npm run build` passed with Vite's existing large-chunk warning; `python scripts/audit_canonical_mock_data.py` passed all 4,494 checks. Existing React Router future-flag and React `act(...)` warnings were present in tests. No lint script is defined.
- P01 currently exposes fixture-only `evaluateScenario`; non-fixture input hashes return `UNSUPPORTED`. `EvidenceReviewPage` has a result slot suitable for replacement. Policy, Finance and Admin routes are placeholders. P01 already owns assessment answers/provenance, reset generation, events, role guards and polygon validation.

### Delivered implementation evidence

- Energy calculations, monthly four-block balance, SELCO/ATAP settlement, tariff evidence gating and physical emissions are implemented in `src/domain/energy/calculations.ts`. Its 17 tests cover specific yield and PSH × PR, degradation, conservation, MAQ caps, unknown inputs and verified versus hypothetical export credit.
- The finance engine in `src/domain/finance/calculations.ts` calculates deployable cash, affordability, cash/loan/PPA/procurement lifecycle flows, NPV, payback, guarded IRR, ROI, a project-only DSCR proxy and weather sensitivities. Tests recalculate all 15 canonical financial scenarios from their inputs.
- Policy registry and screening map all 10 canonical versions to authority/source/date metadata and provide ATAP, SELCO and GET rule traces, four-state outcomes, compatibility, unknown evidence and separate commitment readiness. Structured policy versioning supports diffs, required tests, distinct reviewer acceptance, demo-only publication, immutable history and rollback successors.
- Geometry and spatial evidence validate existing/future roof layouts in metre coordinates, check bounds/obstacles/overlap, and surface verified, assumed and unavailable layers distinctly. Missing zoning/flood evidence stays unknown.
- Ranking uses objective-aware deterministic diversity lanes, five feasibility dimensions, explicit exclusion reasons and separate baseline comparison. Unsupported technologies remain visible with missing-evidence explanations and no fabricated energy or cost output.
- `ServiceAdapter` and the mock adapter now provide typed drafts, a common evaluation bundle, policy versions/admin actions and pathway enumeration. P01 assessment answers map into typed energy/finance/policy inputs with provenance. The shared Zustand evaluation store handles input hashes, revisions, aborts, stale-response rejection, reset generation and accepted-result events.
- Assessment review, Policy Centre, Policy Admin and Finance Hub use the shared evaluation service. UI features include evidence-quality review, energy/tariff summaries, annual/monthly accessible chart/table views, baseline and diverse pathway selection, blockers, counterfactual isolation, policy source/rule/history views, edit-triggered finance recalculation, sensitivities and a typed P04 handoff seam.
- Final verification on the feature branch: 130/130 Vitest tests passed; `npm run typecheck` passed; `npm run build` passed with the pre-existing large-bundle warning; the canonical fixture checksum remains unchanged. Browser checks exercised Project A Finance Hub edits/reset, future-demand recalculation, assessment results, Policy Centre consent simulation/reset, and role-gated Policy Admin. Detailed outputs and limitations are in `docs/p02-handoff.md`.

## Requirement traceability matrix

| FR | Requirement | Delivered domain/service implementation | Delivered UI | Verification | Status |
|---|---|---|---|---|---|
| FR-021 | Actual versus projected demand and resource estimates | Typed input projection, monthly/four-block balance and provenance | Assessment demand/resource summary | Energy invariants; browser assessment review | Implemented |
| FR-022 | Separate technology, regulation, funding, procurement and incentives | Five-axis candidate dimensions and rationale | Candidate feasibility matrix | Ranking and service tests | Implemented |
| FR-023 | Evaluate relevant technologies or explain missing data | Capability-aware enumeration; unsupported candidates carry no invented values | Other-options matrix names evidence gaps | Candidate and adapter tests | Implemented |
| FR-024 | Specific yield or PSH × PR solar calculation | Validated generation model | Method, units, assumptions and resource result | 17 energy tests | Implemented |
| FR-025 | Reconciled generation, self-use, export, curtailment and imports | Monthly/four-block energy balance | Monthly chart/table and annual finance table | Conservation and Project A assertions; browser review | Implemented |
| FR-026 | Separate SELCO and export-enabled settlement | Settlement rules, export terms and MAQ caps | Selected arrangement, tariff summary and policy traces | SELCO/ATAP tests | Implemented |
| FR-027 | Configurable, versioned, evidenced tariffs | Typed tariff assumptions, source metadata, version linkage and unknown-rate behavior | Finance tariff controls; policy source catalogue | Unknown and credit-gating tests | Implemented |
| FR-028 | Four policy states with rule trace | Screening and `RuleTrace` evaluator | Policy summary and rule trace | ATAP/SELCO/GET evidence-state tests; browser simulation | Implemented |
| FR-029 | Authority, dates, version and source shown | Canonical policy registry | Searchable catalogue and policy detail | 10 record metadata tests; browser admin detail | Implemented |
| FR-030 | Conflicts and unknown compatibility inputs | Programme compatibility evaluator | Compatibility and commitment readiness | Conflict/unknown tests | Implemented |
| FR-031 | Compare policy versions; mark affected results stale | Immutable version history, structured diffs and stale impacts | Version comparison and affected-scenario history | Version lifecycle tests | Implemented |
| FR-032 | Review policy drafts and required tests before publish | Role-gated lifecycle and demo-only publication | Admin queue, tests, separate reviewer, history and rollback | Admin-gate/lifecycle tests; browser role gate | Implemented |
| FR-033 | Detect layout bounds and obstacle conflicts | Metre-based layout validation | Geometry status in decision panel; typed P03 seam | GEOM-A/B bounds, obstacle and overlap tests | Implemented |
| FR-034 | Show evidenced building/shadow/land/hazard conflicts | Verified/assumed/missing spatial findings | Evidence references and unknown-state blockers | Spatial evidence tests; browser policy panel | Implemented |
| FR-035 | Ranking respects constraints/objectives | Objective-aware deterministic diverse lanes and hard filters | Ranked pathways with reasons | Ranking objective/filter tests | Implemented |
| FR-036 | Up to three diverse recommendations plus baseline | Candidate selection and baseline separation | Top-three pathway panel, baseline compare and feasibility matrix | Canonical ranking and fewer-than-three tests | Implemented |
| FR-037 | Compare cash, loan, PPA and procurement | Common-horizon financing model | Pathway comparison and finance model controls | 15-scenario regression; browser finance screen | Implemented |
| FR-038 | Deployable working capital and reserve | Reserve-adjusted deployable capital | Affordability, upfront and funding-gap metrics | Reserve, unknown and budget tests | Implemented |
| FR-039 | Validated loan payment/cashflow | Amortisation and project-only DSCR proxy | Loan inputs and explanation | Zero-rate, tenure and canonical payment tests | Implemented |
| FR-040 | CAPEX, OPEX, net cashflow, NPV and payback | 25-year lifecycle projection and year-zero outflow | Metrics, chart, accessible table for years 0–25 | Canonical 15-scenario regression; browser calculation | Implemented |
| FR-041 | IRR and sensitivity only when defined | Guarded IRR/payback and recomputed variants | Explicit unavailable reasons and sensitivity comparison | Undefined/non-conventional cashflow tests | Implemented |
| FR-042 | Exclude unconfirmed incentives from base returns | Hypothetical export-credit sensitivity is gated | Base and hypothetical credit control/labels | Evidence-gating tests | Implemented |
| FR-043 | Conservative/base/optimistic scenarios change assumptions | Recomputed generation-factor cases | Side-by-side financial sensitivity | Weather-factor recalculation tests | Implemented |
| FR-044 | Explain blockers, evidence, owners and actions | Derived finance/property/policy/technical/geometry/spatial blockers | Readiness and blocker summaries | Blocker tests; browser assessment review | Implemented |
| FR-045 | Counterfactuals never resolve real blockers | Isolated simulation inputs and distinct results | Consent/property and network-cap counterfactual controls | Invariance tests; browser simulate/reset | Implemented |
| FR-046 | Edits trigger consistent recalculation/explanations | Shared revisioned store, input hashes, aborts, stale-response guards and reset generation | Assessment, policy and finance consume one evaluation revision | Adapter/store race tests; browser finance edit/reset | Implemented |

All FR statuses describe the demo implementation. They do not certify production legal applicability, utility approval, engineering design, lender underwriting or backend authorization.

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


## Final integration execution — 5 December 2026

Latest fetched main: `61208e6`; integrated with merge `bd8a9f8` (no history rewrite). Existing C: linked worktree is retained, not migrated.

- [x] Merge latest enterprise/Studio routes, preserve both packages, repair response contract fixture; 156 tests, typecheck, build and 4,494 canonical checks pass.
- [ ] Reproduce missing assessment mappings and page-local financial state with regression tests. Extend `assessmentMapping.ts`, `useP02ScenarioDraft.ts` and a memory-only shared draft store. Apply evidence before scenario overrides; keep counterfactuals local and historical fixtures frozen.
- [ ] Send genuine typed capacity and panel placements from `studioStore.ts` to the existing adapter; validate with P02 geometry rules; guard project, request, revision and reset generation. Keep P03 rendering and models.
- [ ] Re-audit policy lifecycle, finance, candidate constraints and P04 seams with regression cases; retain unsupported external capabilities explicitly.
- [ ] Run integrated browser acceptance at desktop, tablet and mobile; refine P02 using shared components/tokens and localisation conventions.
- [ ] Run full automated gates, review final diff, update handoff and FR evidence, commit/push each unit; refetch main and verify ancestry, remote equality and clean tree.

Execution follows the user's authorised seven phases inline without intermediate approval gates.
