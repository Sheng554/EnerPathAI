# P02 Implementation Plan and Requirement Traceability

## Final decision UX refinement — current verification

Current implementation `148d735` includes latest main `24a42cd` (supplier/adoption, tour and landscape updates); merge commits `f4fb6b9` / `ff02cd9` preserve the member implementations. The older plan/status sections below are historical.

- [x] Assessment-only soft semantic palette, also covering Evidence Review, without behaviour changes.
- [x] Plain-English policy conclusions; actionable conflict choices; guides for all register families; individual versus combined/readiness distinction; prioritised human-owner checklist; compact rule icons, collapsed passes and authoritative capacity visual.
- [x] Full-width Finance Data year explorer, exact energy/financial waterfall, applicable model milestones, secondary grouped 26-record table and real CSV export; existing simulator, dynamic Top 3, draft, snapshot and P04 contracts preserved.
- [x] Independent review and regression fixes: zero procurement does not create a renewal; unknown Year 0 equity stays unknown. Local conflict resolution, CSV content, grouped data, capacity/loan recalculation and unknown numerical limits are tested.
- [x] Cold Studio navigation test now awaits the real mounted view before exact scenario/snapshot assertions. Final full suite: **334 tests / 62 files pass**; typecheck and production build pass. No calculation/ranking/contract/fixture or P04 implementation diff versus latest main.
- [ ] Canonical owner reconciliation: audit has 4,494 checks and one inherited checksum failure (actual `b51bf333…`, declared `f7898c15…`). Audit and fixture remain unchanged.
- [ ] Actual rendered acceptance at 1920/1440/1280/1024/390 px remains pending: browser connector disabled in Work settings. Vite route HTTP smoke checks pass; no visual screenshots/measurements are claimed.

The current top section of `p02-handoff.md` records actual changes, preserved boundaries, logs, warnings and exact run commands. Implementation is ready for review; unqualified merge readiness still requires both open acceptance gates.

---

## UI refinement follow-up — current status (2026-12-05)

The original implementation/integration plan below is historical. The latest P02 presentation work is on `feat/p02-ui-ux-refinement`, based on `309a796` and merged with latest main `9c849c3` through `3a282bc`.

- [x] Compact Policy workspace; focus and multi-selection independent; authoritative individual/combined outcomes; grouped checks, sources and isolated what-if/reset.
- [x] Decision-first Financial modelling; evaluated baseline/edited state, grouped exact inputs, shared dynamic recommendations and alternatives.
- [x] Responsive signed cumulative/annual SVG, exact year inspection, full lifecycle Data view, benefits/cost bridge, affordability, sensitivity and evidence disclosure.
- [x] Preserve P04 `showHeader={false}`, route/query/slot contracts and saved execution references. No P04 shell/execution, Studio, Admin, engine or fixture redesign.
- [x] Add nine presentation/interaction regressions; resolve independent review's baseline and isolated-point findings. Full latest-main tests: **304/304, 55 files**; typecheck/build pass. Existing P04/Studio integration subset: **25/25**.
- [x] Inspect branch diff and unchanged fixture copies. No dependency or canonical-data changes.
- [ ] Canonical merge gate: audit runs 4,494 checks with one pre-existing checksum failure. Latest-main JSON hash is `b51bf33323adae028a438bd8beb0d46cc63a1923b1152acdfe9083e90f99ea28`, after P03 geometry commits `d6f722a`/`97632f7`; declared frozen hash remains `f7898c154ed22cf49d0d1e837e83aee601b0eafb82c94fff8b38cc7f7f2ab391`. Coordinate canonical/P03 ownership; do not silently alter fixtures or weaken audit.
- [ ] Real browser visual acceptance at 1920/1440/1280/1024/390 px. Local browser use is disabled in Work settings; supplied screenshots are before references. No after screenshots or measured page heights claimed. Vite/HTTP route smoke check succeeds at port 5176.

The detailed current routes, interactions, checks, limitations and exact run commands are in the new top section of `docs/p02-handoff.md`. Automated/UI implementation work is ready for review; complete merge readiness remains blocked by the two unchecked gates.

---

**Package:** P02 — Energy Decision Engine, Policy & Financial Intelligence
**Branch:** `feat/member-b-decision-policy-finance`
**Integrated baseline:** `origin/main` at `61208e6cd766d6abce52004e5c6aadf640ef2503` (merge `bd8a9f8`)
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
- Original development started at `e74c310`. Final integration merged actual fetched `origin/main` `61208e6` into the feature branch with `bd8a9f8`, preserving enterprise routing, navigation, factory models and P03 rendering. No history was rewritten and no main merge was performed.
- The public npm registry initially returned repeated `ECONNRESET` responses and npm 11's `Exit handler never called!`; dependencies were installed from the npm mirror with lockfile integrity checks and without editing the package manifest or lockfile.
- Unmodified-code baseline: `npm test` passed (67/67); `npm run typecheck` passed; `npm run build` passed with Vite's existing large-chunk warning; `python scripts/audit_canonical_mock_data.py` passed all 4,494 checks. Existing React Router future-flag and React `act(...)` warnings were present in tests. No lint script is defined.
- The original P01 baseline exposed fixture-only evaluation and P02 route slots. Final code replaces those slots and computes typed edited drafts through the common adapter. A changed hash without inputs remains explicitly `UNSUPPORTED`. P01 retains ownership of evidence forms, reset, navigation and project/session context.

### Delivered implementation evidence

- Energy calculations, monthly four-block balance, SELCO/ATAP settlement, tariff evidence gating and physical emissions are implemented in `src/domain/energy/calculations.ts`. Its 17 tests cover specific yield and PSH × PR, degradation, conservation, MAQ caps, unknown inputs and verified versus hypothetical export credit.
- The finance engine in `src/domain/finance/calculations.ts` calculates deployable cash, affordability, cash/loan/PPA/procurement lifecycle flows, NPV, payback, guarded IRR, ROI, a project-only DSCR proxy and weather sensitivities. Tests recalculate all 15 canonical financial scenarios from their inputs.
- Policy registry and screening map all 10 canonical versions to authority/source/date metadata and provide ATAP, SELCO and GET rule traces, four-state outcomes, compatibility, unknown evidence and separate commitment readiness. Structured policy versioning supports diffs, required tests, distinct reviewer acceptance, demo-only publication, immutable history and rollback successors.
- Geometry and spatial evidence validate existing/future roof layouts in metre coordinates, check bounds/obstacles/overlap, and surface verified, assumed and unavailable layers distinctly. Missing zoning/flood evidence stays unknown.
- Ranking uses objective-aware deterministic diversity lanes, five feasibility dimensions, explicit exclusion reasons and separate baseline comparison. Unsupported technologies remain visible with missing-evidence explanations and no fabricated energy or cost output.
- `ServiceAdapter` and the mock adapter now provide typed drafts, a common evaluation bundle, policy versions/admin actions and pathway enumeration. P01 assessment answers map into typed energy/finance/policy inputs with provenance. The shared Zustand evaluation store handles input hashes, revisions, aborts, stale-response rejection, reset generation and accepted-result events.
- Assessment review, Policy Centre, Policy Admin and Finance Hub use the shared evaluation service. UI features include evidence-quality review, energy/tariff summaries, annual/monthly accessible chart/table views, baseline and diverse pathway selection, blockers, counterfactual isolation, policy source/rule/history views, edit-triggered finance recalculation, sensitivities and a typed P04 handoff seam.
- Final integrated verification at `c5c9884`: **190/190 tests in 24 files**, typecheck and production build passed; canonical audit passed **4,494/4,494** assertions with the unchanged expected checksum. All 15 canonical scenarios are explicitly recomputed through typed service inputs, including full yearly timelines. Browser evidence and unrun checks are itemised in `docs/p02-handoff.md`.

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
| FR-031 | Compare policy versions; mark affected results stale | Immutable version history, structured diffs and stale impacts | Version comparison and affected-scenario history | Version lifecycle + p02-policy-integration tests; browser publish/reevaluate | Implemented |
| FR-032 | Review policy drafts and required tests before publish | Role-gated lifecycle and demo-only publication | Admin queue, tests, separate reviewer, history and rollback | Admin-gate/lifecycle tests; browser role gate | Implemented |
| FR-033 | Detect layout bounds and obstacle conflicts | Metre-based layout validation | Geometry status and supported live P03 edits | GEOM-A/B bounds, obstacle and overlap tests | Implemented |
| FR-034 | Show evidenced building/shadow/land/hazard conflicts | Verified/assumed/missing spatial findings | Evidence references and unknown-state blockers | Spatial evidence tests; browser policy panel | Implemented |
| FR-035 | Ranking respects constraints/objectives | Objective-aware deterministic diverse lanes and hard filters | Ranked pathways with reasons | Ranking objective/filter tests | Implemented |
| FR-036 | Up to three diverse recommendations plus baseline | Candidate selection and baseline separation | Top-three pathway panel, baseline compare and feasibility matrix | Canonical ranking and fewer-than-three tests | Implemented |
| FR-037 | Compare cash, loan, PPA and procurement | Common-horizon financing model | Pathway comparison and finance model controls | 15-scenario regression; browser finance screen | Implemented |
| FR-038 | Deployable working capital and reserve | Reserve-adjusted deployable capital | Affordability, upfront and funding-gap metrics | Finance + current-context ranking tests; browser cash/reserve gap | Implemented |
| FR-039 | Validated loan payment/cashflow | Amortisation and project-only DSCR proxy | Loan inputs and explanation | Zero-rate, tenure and canonical payment tests | Implemented |
| FR-040 | CAPEX, OPEX, net cashflow, NPV and payback | 25-year lifecycle projection and year-zero outflow | Metrics, chart, accessible table for years 0–25 | Canonical 15-scenario regression; browser calculation | Implemented |
| FR-041 | IRR and sensitivity only when defined | Guarded IRR/payback and recomputed variants | Explicit unavailable reasons and sensitivity comparison | Undefined/non-conventional cashflow tests | Implemented |
| FR-042 | Exclude unconfirmed incentives from base returns | Hypothetical export-credit sensitivity is gated | Base and hypothetical credit control/labels | Evidence-gating tests | Implemented |
| FR-043 | Conservative/base/optimistic scenarios change assumptions | Recomputed generation-factor cases | Side-by-side financial sensitivity | Weather-factor recalculation tests | Implemented |
| FR-044 | Explain blockers, evidence, owners and actions | Derived finance/property/policy/technical/geometry/spatial blockers | Readiness and blocker summaries | Blocker tests; browser assessment review | Implemented |
| FR-045 | Counterfactuals never resolve real blockers | Isolated simulation inputs and distinct results | Consent/property and network-cap counterfactual controls | Invariance tests; browser simulate/reset | Implemented |
| FR-046 | Edits trigger consistent recalculation/explanations | Shared revisioned store, input hashes, aborts, stale-response guards and reset generation | Assessment, policy and finance consume one evaluation revision | Adapter/store/reset/project/mutation/focus regressions; browser Studio → Finance matching revision | Implemented |

All FR statuses describe the demo implementation. They do not certify production legal applicability, utility approval, engineering design, lender underwriting or backend authorization.

## Linked requirements and acceptance focus

- P01 integration: reuse `ProjectSummary`, `SiteProfile`, `Datum`, `RuleCheck`, `Blocker`, assessment answers, cross-screen events, service adapter and reset generation. Preserve `PROJ-C`/`C-ORIGINAL` resolution through `SNAP-C-001`.
- P03: expose evaluated energy/finance timelines, policy screening, blockers, geometry validation and change explanations. Do not implement its 3D editor.
- P04: expose quote-driven recalculation, financing alternatives and monitoring stress inputs through typed functions; do not implement adoption/monitor/report routes.
- P05: expose only synthetic aggregate-safe blocker/spatial inputs; do not expose raw bills or finance records.
- NFR-004/005: keyboard focus, accessible numeric controls and table alternatives; NFR-011/012: deterministic evaluation and stale-response protection; NFR-013/014: fixture-first offline behavior and explicit service failures; NFR-015/016: validation and immutable snapshots; NFR-017/018/026/029: evidence, simulation labels, versioned assumptions and en-MY/ms-MY formatting.
- Assigned tests: TC-04 through TC-09 and TC-21 through TC-25 where P02 supplies the behavior. Actual browser coverage is in the handoff; formal performance, Firefox/Safari, physical-device and full assistive-technology acceptance remain unrun.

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
- [x] Reproduce missing assessment mappings and page-local financial state with regression tests. Extend `assessmentMapping.ts`, `useP02ScenarioDraft.ts` and a memory-only shared draft store. Apply evidence before scenario overrides; keep counterfactuals local and historical fixtures frozen.
- [x] Send genuine typed capacity and panel placements from `studioStore.ts` to the existing adapter; validate with P02 geometry rules; guard project, request, revision and reset generation. Keep P03 rendering and models.
- [x] Re-audit policy lifecycle, finance, candidate constraints and P04 seams with regression cases; retain unsupported external capabilities explicitly.
- [x] Run integrated browser acceptance at desktop, tablet and mobile; refine P02 using shared components/tokens and localisation conventions.
- [x] Run full automated gates, review final diff, update handoff and FR evidence, commit/push each unit; refetch main and verify ancestry, remote equality and clean tree.

Execution follows the user's authorised seven phases inline without intermediate approval gates.


## Final integration evidence by requirement

| FR group | Final source and regression evidence | Prototype boundary |
|---|---|---|
| 021–027 | `assessmentMapping.ts`, energy/finance engines, `energy.test.ts`, `p02-state.test.ts`, `p02-canonical-service.test.ts` | Actual/projected provenance retained; manual resource assumptions labelled; unknown and unsupported inputs do not become measured facts |
| 028–032 | policy evaluation/version engine, adapter publish event, impact notice/admin, `policy.test.ts`, `policy-versions.test.ts`, `p02-policy-integration.test.ts`, `p02-policy-ui.test.ts` | Stable rule family across successors; source review remains partial; publication is demo-only and never authority approval |
| 033–034 | layout/spatial engines, typed `layoutDraft`, `layout.test.ts`, `spatial-evidence.test.ts`, `p02-layout-contract.test.ts`, `studio.test.ts` | Bounds/obstacles/panel counts/roof area enforced; missing external layers stay unavailable; no fabricated shadow model |
| 035–036 | current-context `enumeratePathways`, ranking engine, `ranking.test.ts`, `p02-ranking-context.test.ts`, adapter canonical Top 3 tests | Diverse lanes; no forced three recommendations; budget failures, sensitivity-only and incomplete quotes excluded |
| 037–043 | Finance Hub, lifecycle engine, signed ChartWithTable, `finance.test.ts`, 15 typed service golden cases, `p02-chart.test.tsx`, `p02-finance-ui.test.tsx` | Exact money and table/chart consistency; guarded IRR; no unconfirmed credits in base; unsupported commercial features excluded explicitly |
| 044–046 | blocker engine, shared drafts/evaluation/hooks, `blockers.test.ts`, `p02-drafts.test.tsx`, `p02-state.test.ts`, Studio tests | Counterfactuals isolated; policy adoption cannot leak simulated consent; inputs captured immutably; exact shared revision; reset/project/request guards |

## Final cross-package status

- P01: real assessment edits reach the engine with original values/provenance, annual/monthly demand scaling, future cases, dates, objectives and solar overrides. User facts are not overwritten. Inputs lacking a calibrated model are retained and explained.
- P03: supported Project A edits produce `COMPUTED` results from actual panel placements and capacity. Module rating/count/geometry/financial capacity must agree; invalid moves retain the valid draft. P03 rendering, GLBs and read-only Factory 02/03 views are preserved. Other P03 pending features are not claimed complete.
- P04: no unfinished branch merged. Typed quote/stress/declined-loan alternatives and immutable report snapshots are tested in `p02-workflow-contract.test.ts`; Finance Hub keeps a single route and composition slot.
- P05: no unrelated regional implementation; reusable aggregate-safe counts require P05 consent/aggregation/suppression before release. No raw bills, cash or report DTO is exposed by that seam.
- Snapshot safety: `C-ORIGINAL` continues to resolve via `SNAP-C-001`; canonical/history are frozen; policy reevaluation creates a draft and does not replace approved/installed state.

## Final visual and acceptance review

Shared components/tokens, typography, status colours and enterprise navigation remain the visual authority. P02 numeric inputs retain focus; financial details use compact definition lists, two-decimal money and signed charts with accessible table views. Main-area overflow was measured and fixed for Finance, Policy, Evidence Review and Admin at 1440/1024/390 px. BM page/section/numeric labels use existing dictionary/format conventions; detailed copy retains English fallback.

Browser checks exercised actual assessment edits, Studio baseline/pathway/capacity/invalid keyboard placement, Studio-to-Finance revision handoff, Finance interest/tenure/cost/cash/reserve/model/sensitivity/credit/reset controls, Project B low/high/base reset, Policy counterfactuals and Admin creation/test/reviewer/publish/impact/reevaluation, enterprise model views and demo reset. A clean final browser tab captured no console errors on rechecked admin/enterprise flows. Full details and honest limits are in the handoff; browser automation was disabled in Work settings on the final resumed step, so further checks are not claimed.

Final automated commands: `npm test`, `npm run typecheck`, `npm run build`, `python scripts/audit_canonical_mock_data.py`. Results: 190 tests/24 files, typecheck/build pass, 4,494 canonical assertions pass, exact fixture checksum retained. No lint script exists. The final fetch must still include `origin/main`, show zero behind, and local/remote feature SHA equality with a clean tree; these are verified in the delivery report after the final documentation push.
