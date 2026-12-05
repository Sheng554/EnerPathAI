# P02 Final Integrated Handoff

## Final decision UX follow-up — 2026-12-05

This is the current status of the final UX refinement and supersedes the earlier UI status below. Implementation code is at `148d735`; latest main `24a42cda6b29999a709685400e7fe73a0bdc6bc7` is included through `f4fb6b9` and `ff02cd9`.

### Delivered

- **Assessment:** scoped semantic colour aliases replace neon primary actions/step circles with soft green and readable strong-green text. The progress fill uses the existing strong-green token. Wizard, empty review action and Evidence Review are consistent; no form, validation or workflow logic changed.
- **Policy conclusions:** plain-English overall conclusion and immediate next step; individual screening, combined compatibility and commitment readiness remain distinct. ATAP/SELCO conflicts explain the incompatible export arrangements and provide real, isolated Keep ATAP/Keep SELCO actions. All source/version and counterfactual contracts remain intact.
- **Programme intelligence:** concise what/benefit/applicability/preparation guidance for all ten canonical programme families, including manual-review CRESS, GITA/GITE, legacy NEM, PPA/leasing, GTFS, FIT and local authority review. Successors retain their rule-family explanation. These are planning descriptions, not new eligibility rules or current legal advice.
- **Policy evidence:** compact icons and status groups; passed checks collapsed by default. The visible capacity comparison uses only the engine's explicit actual/expected values; absent limits produce no invented bar. Full rule IDs, values, authority, evidence and source links remain available. A prioritised action checklist shows the first three tasks, human role names and why they matter; all tasks and technical references are available on demand.
- **Financial Data:** full-width Year 0–25 visual explorer, exact annual/cumulative outputs, delivered solar/self-consumption/grid comparisons, a signed financial waterfall and applicable model milestones. Controls and recommendations stay mounted but are hidden while Data uses the available workspace; Return to assumptions/pathways restores the existing controls and drafts.
- **Complete records:** a secondary View full financial table action exposes every year, grouped into Energy / Revenue & Costs / Cashflow. Year and financial totals remain available, numeric fields align consistently, and wide data stays inside a focusable local scroll region. A year row drills back into analysis. CSV exports all evaluated energy/expense/cashflow fields for every year at source precision, with the accepted scenario/revision in its filename.
- **Truthful edge states:** Year 0 is initial equity, unknown equity remains Unknown, and not-applicable operating cells use dashes. Term milestones require applicable evaluated activity; the zero-procurement baseline does not invent a renewal. No loan completion beyond the forecast horizon is claimed. Procurement renewal and export credit sensitivities remain explicitly assumed/hypothetical.

P04 Financing execution and the shared parent have **no branch changes relative to latest main**. New main supplier matching/adoption flows, guided tour and landscape work are preserved. The Policy tour marker was attached to the new compact register; the Assessment decision and Finance area markers remain. Engines, ranking, ServiceAdapter/contracts, fixtures and P03 implementation are unchanged relative to latest main. No dependency was added.

### Final verification

| Gate | Actual result |
|---|---|
| `npm test -- --maxWorkers=2 --minWorkers=1` | **334/334 passed, 62 files**, 80.78 seconds |
| `npm run typecheck` | Passed after latest-main integration; subsequent test synchronisation also typechecked |
| `npm run build` | Passed after latest integration; existing >500 kB chunk warning |
| Canonical audit | **4,494 checks, one inherited checksum failure; exit 1** |
| Lint | No lint script is defined |
| Protected-scope diff | No changes versus latest main in P04 implementation, Studio, engines, contracts/services, fixture data or dependency manifests |

New regression coverage includes real CSV Blob/filename/content generation, all 26 records, grouped table access, replacement/loan/ATAP milestones, no-contract baselines, unknown initial equity/waterfall, explicit capacity evidence, programme explanations, real isolated conflict resolution and capacity/loan edits reaching Data. Existing canonical financial calculations, snapshot references, draft/reset and P01–P05 tests pass.

A cold lazy Studio route exposed an old 1-second store assertion race after the larger main integration. The integration test now waits for the real Roof Plan control before asserting the exact saved scenario, evaluation status and immutable snapshot. No identity/financial assertion was removed or relaxed. The complete suite passed after this change. Independent review's two findings (baseline renewal and unknown Year 0 equity) were reproduced in failing tests and fixed; the re-review found no important regression.

Remaining test/build warnings are the existing React Router future flags, P01 DocumentsStep `act(...)` warnings and Vite chunk sizes. No new P02 runtime error is claimed from browser evidence, because browser execution was unavailable.

### Remaining acceptance gates

1. **Inherited canonical checksum:** both documentation/runtime JSON copies remain byte-identical to latest main at `b51bf33323adae028a438bd8beb0d46cc63a1923b1152acdfe9083e90f99ea28`. The Markdown still declares `f7898c154ed22cf49d0d1e837e83aee601b0eafb82c94fff8b38cc7f7f2ab391`. Geometry commits `d6f722a` / `97632f7` predate this UI work. The audit is unchanged and its failure is not bypassed; canonical/P03 ownership reconciliation is still required.
2. **Browser visual acceptance:** the connector returned `Local browser use is disabled in Work settings`. No rendered 1920/1440/1280/1024/390 px acceptance, screenshots, console inspection, pixel overflow checks or measured page-height claims are made. Responsive layouts are implemented using existing tokens, wrapping controls and contained tables, but actual visual sign-off remains pending.

The Vite server at `http://127.0.0.1:5176` returned HTTP 200 for Policy and Finance. Open Policy Centre and Financial modelling → Data to review the result. This is a server smoke check, not browser acceptance. Primary EN/BM labels are retained; detailed source/model explanations and programme guide prose use the existing English fallback.

Run commands are unchanged: `npm ci`, `npm run dev -- --host 127.0.0.1 --port 5176`, `npm test -- --maxWorkers=2 --minWorkers=1`, `npm run typecheck`, `npm run build`, `python -X utf8 scripts/audit_canonical_mock_data.py` (currently exits 1 for the inherited checksum).

Local verification logs: `D:/Development/Codex/EnerPath-P02-Final-UX-2026-12-05/` — `final-accepted-ux-tests.log`, `final-latest-ux-types.log`, `final-latest-ux-build.log`, `final-latest-ux-audit.json`, plus targeted/red-green diagnostic logs. Full merge readiness is not asserted while the two acceptance gates remain open.

---


## Current UI refinement status — 2026-12-05

This section supersedes older isolated-branch acceptance claims below for the **Policy Centre and Financial modelling redesign**. Earlier integration/browser results are historical and are not evidence that this redesign was browser-tested.

- Branch: `feat/p02-ui-ux-refinement`, created from main `309a796`.
- Latest integrated main: `9c849c3d605e88f18a16e33450943f2c6de0b450` (Studio readiness, labelled Before/After and comparison bars), preserved by merge `3a282bc`.
- Scope: P02 presentation, dedicated chart/breakdown components, scoped EN/BM labels and new regression tests. The P04 FinanceWorkspace shell, Financing execution, Policy Admin, Studio, global navigation and calculation engines are unchanged relative to the latest main.

### Decision experience

Policy now uses a compact searchable register, a focused programme panel and combination/next actions. Viewing details is independent of the evaluation checkbox. Selected programme chips stay visible across filters. Per-programme screening comes from `policyResults`; combined compatibility and commitment readiness remain separate. Checks prioritise failures, missing evidence and required action, with source/actual/expected/exact rule IDs disclosed on demand. Source verification is not eligibility. Unknown dates and missing sources remain explicit. What-if consent/network controls stay isolated; demo reset clears the local exploration. Administration navigation is shown only to the policy administrator.

Financial modelling preserves `showHeader={false}` and all existing typed draft/evaluation hooks. It distinguishes current, recommended and edited scenarios. A no-investment baseline explains demand and electricity expenditure; editing it into PV investment changes the presentation from the actual evaluated result. Six investment outcomes replace the former large default metric collection. Inputs retain precise numeric entry and focus, grouped by system, capital, finance and advanced assumptions.

The outlook combines one cumulative/annual signed chart, a year selector for exact amounts, the year-one savings/cost bridge and on-demand affordability/financing structure. Its viewBox follows the available panel width so chart labels keep their size; unknown gaps remain gaps, isolated known points remain visible and all-zero cashflows have an explicit explanation. Data exposes every year 0–25 and expense category, including export credit, in a keyboard-focusable locally scrolling table. Sensitivity and Evidence hold the detailed returns, assumptions, original/current comparison and provenance. Recommendations use the live `enumeratePathways` order; all alternatives are available through View all pathways. GET remains a conditional procurement route with costs, rather than a profitable on-site investment claim.

The P02 funding slot now links to the existing `?workspace=workflow&tab=overview` contract. Planning edits do not save, submit or change P04 applications or approved snapshots. All existing cash/loan/PPA, capacity/demand, interest/term, CAPEX/cash/reserve/budget, future demand, resource, O&M, discount/replacement and hypothetical credit controls remain accessible. Policy update reevaluation, source traces, shared project/scenario identity and historical snapshot contracts remain intact.

### Actual verification after latest-main integration

| Gate | Result |
|---|---|
| Pre-redesign tests | 295 passed / 52 files |
| Full `npm test -- --maxWorkers=2 --minWorkers=1` | **304 passed / 55 files**, 108.85 seconds |
| `npm run typecheck` | Passed |
| `npm run build` | Passed; existing large-chunk warning |
| Integrated Studio/Finance subset | 25 passed / 3 files |
| Lint | No existing lint script |
| Canonical audit | **4,494 checks, 1 failure: declared JSON checksum**; exit 1 |
| Fixture preservation | Documentation and runtime JSON are byte-identical to latest main; no branch fixture diff |

Nine new tests cover independent policy focus, filtering/selected chips, explicit unknown dates and role access, multi-programme exploration/reset, BM labels, baseline selection, dynamic affordability ranking, all 26 data years, baseline-to-investment edits, signed/sparse charts, zero/unknown arrays and isolated known points. Existing input-focus, draft/revision/reset, full canonical service calculations, P04 composition/snapshot references and Studio tests still pass. A new policy test `act(...)` warning was resolved by awaiting reset reevaluation; remaining warnings are existing React Router future flags, P01 DocumentsStep test warnings and Vite chunk sizes.

### Canonical blocker inherited from main

Both JSON copies currently hash to `b51bf33323adae028a438bd8beb0d46cc63a1923b1152acdfe9083e90f99ea28`. The declared frozen hash is `f7898c154ed22cf49d0d1e837e83aee601b0eafb82c94fff8b38cc7f7f2ab391`.

Main commits `d6f722a` and `97632f7` changed roof geometry in both fixture copies before this branch was created. The same blob is present at the starting main and latest main. The numerical/reference checks pass; checksum verification does not. This branch deliberately changes neither fixtures nor the audit/declared hash. The canonical-data and P03 owners must reconcile the frozen fixture contract with those geometry updates. This remains a merge gate, not a P02 UI regression.

### Visual evidence and remaining acceptance

Before references: the user's supplied Policy screenshots 1–2, Finance screenshots 3–6 and HolyShip reference 7. Current Studio source/layout conventions and shared tokens were inspected. Local browser access returned `Local browser use is disabled in Work settings` twice, including after implementation. **No new before/after browser screenshots, viewport measurements, browser console checks or live visual acceptance are claimed.**

Vite runs at `http://127.0.0.1:5176`; the Policy and Finance SPA routes returned HTTP 200. This is a server smoke check, not browser acceptance. Real rendered review at 1920, 1440, 1280, 1024 and 390 px, Copilot overlap, keyboard visual focus, and user-facing page-height improvement remain pending browser access. The responsive grid changes from three panels at 1440+ to two/single-column layouts; this is implementation intent, not measured visual proof. Core EN/BM labels are translated; evidence clauses and detailed model explanations retain the existing English fallback.

Implementation is pushed and automated regression is green, but **full merge readiness is not claimed** until the inherited checksum mismatch and real browser visual acceptance are resolved.

### Run and review

```powershell
git switch feat/p02-ui-ux-refinement
npm ci
npm run dev -- --host 127.0.0.1 --port 5176
npm test -- --maxWorkers=2 --minWorkers=1
npm run typecheck
npm run build
python -X utf8 scripts/audit_canonical_mock_data.py
```

Review `/app/projects/PROJ-A/policy`, `/app/projects/PROJ-A/finance` (including `P-BASE`, loan, PPA and GET), Project B future cases, and the existing Financing execution tab. The final audit command currently exits 1 for the inherited checksum mismatch.

Local QA logs: `D:/Development/Codex/EnerPath-P02-UI-verification-2026-12-05/` (`integrated-test.log`, `merge-types.log`, `merge-build.log`, `integrated-audit.log`). These are local artifacts, not repository changes.

---


**Branch:** `feat/member-b-decision-policy-finance`
**Scope:** P02 / M04–M07 / FR-021–046
**Integrated main:** `61208e6cd766d6abce52004e5c6aadf640ef2503`, merged by `bd8a9f8`
**Verified implementation:** `c5c9884` (the final documentation commit follows this implementation)
**Acceptance date:** 5 December 2026, Asia/Kuala_Lumpur
**Fixture:** `ENERPATH-FIXTURE-1.0.0`
**SHA-256:** `f7898c154ed22cf49d0d1e837e83aee601b0eafb82c94fff8b38cc7f7f2ab391`

P02 is integrated with the fetched main, including the enterprise/factory workspace and P03 Studio. The original isolated-branch delivery at `2041d96` has been superseded by the integration commits below. No main push, force push, rebase, other-member branch merge or PR merge was performed. The existing C: linked worktree was retained; verification logs are stored separately on D:.

## Delivered routes and behavior

| Route | Final behavior |
|---|---|
| `/app/projects/:id/assessment/review` | P01 evidence/forms retained; P02 actual/projected demand, generation, monthly balance, tariff, physical share, baseline, diverse candidates, technology evidence gaps and derived blockers |
| `/app/projects/:id/policy` | Versioned source register, search/filter, four-state rule contract, combined compatibility status, traces, blockers, isolated consent/network counterfactuals, published-version impact and explicit draft reevaluation |
| `/app/projects/:id/finance` | Cash/loan/PPA/procurement comparisons, capacity/demand/cost/rate/tenure/reserve controls, funding gap, sensitivities, hypothetical-credit toggle, reset, signed charts and year 0–25 tables |
| `/admin/policies` | Demo-role-gated register and draft creation |
| `/admin/policies/:id` | Source/version comparison, required tests, separate reviewer, gated demo publication, rollback successor, scenario/snapshot impact references and immutable history |
| P03 existing Studio routes | Existing rendering preserved; supported Project A panel edits now send typed placements/capacity to the same engine; valid edits update energy/finance/policy/blockers, invalid edits retain the last valid layout |

The former `/app/projects` list remains main's redirect to the enterprise factory map. Factory 02/03 Hi3D previews remain read-only, with their own models and explicit missing-interactive-geometry explanations.

## Shared integration contract

- `ScenarioDraftInput` carries project/scenario identity, P01 assessment revision, evidence value/origin/quality/original value, finance/energy/policy inputs, spatial evidence and optional metre-based panel placements.
- `MockServiceAdapter.evaluateScenario` is the common deterministic boundary. `FIXTURE` means canonical typed inputs; `COMPUTED` requires real typed inputs; a changed hash alone returns `UNSUPPORTED`. The top-level result and detail bundle share physical/contractual semantics and the requested revision. Frozen fixture bytes are never modified.
- `p02Drafts` is memory-only and scoped by project/scenario. Finance, assessment decision controls and Studio share it. Assessment edits invalidate stale scenario assumptions rather than overwrite P01 facts. Policy counterfactuals stay local; applying a policy successor uses the underlying shared/assessment draft, never simulated consent.
- `p02Evaluation` captures request inputs before awaits and checks project/scenario/revision/hash, latest request and reset generation. Already-aborted and old responses cannot repopulate current state. Historical `PROJ-C` / `C-ORIGINAL` resolves through `SNAP-C-001`; edited forecasts do not modify installed history.
- Published policy successors retain stable executable rule identity, settlement compatibility and capacity checks. Publication marks affected cached results stale; reopening an affected scenario shows an explicit reevaluation action. Policy Admin receives reference-only impact records, including saved snapshots, without private bills or financial bundles.
- Ranking recalculates comparable candidates using current demand/capital/reserve and relevant assumptions. Funding shortfalls are excluded; sensitivity-only, incomplete-quote and unsupported options remain outside primary recommendations. Default Top 3 remains `P-LOAN`, `P-PPA`, `P-GET`.
- P04 is not merged into the fetched main. Its unfinished feature branch was not pulled into P02. `services/p02/workflowIntegration.ts` provides tested `quoteRecalculationDraft`, `monitoringStressDraft`, `financingAlternatives` and immutable `financialSnapshot` interfaces. P04 still owns workflow UI, decision/snapshot persistence, lender/provider responses and reports. The existing `data-p04-slot="funding-readiness"` composition point is retained.
- P05 is not merged. `regionalConstraintSummary` exposes only screening/counts; P05 must still apply consent, aggregation and suppression. No regional view is wired to private finance/bill inputs.

## Automated acceptance

Final full run on the implementation at `c5c9884`:

| Gate | Actual result |
|---|---|
| `npm test` | **190/190 passed; 24/24 test files** |
| `npm run typecheck` | **Passed** |
| `npm run build` | **Passed** |
| `python scripts/audit_canonical_mock_data.py` | **4,494/4,494 assertions; zero failures** |
| SHA-256 of documentation JSON and runtime fixture | Both match the expected hash above |
| Lint | No lint script is defined; no new lint tooling was introduced |
| Branch diff hygiene | `git diff --check` passes; fixture and dependency manifests/lockfile unchanged |

`p02-canonical-service.test.ts` explicitly submits all 15 canonical scenarios as typed `COMPUTED` requests, comparing finance summary values, 26 cashflows and each supported year 1–25 energy/finance field to golden values. This verifies calculation rather than fixture-result lookup. Other tests cover SELCO zero export, ATAP/PPA expiry, future demand, GET physical versus contractual distinctions, insufficient evidence, policy gates, ranking, invalid geometry, immutable request capture, input mutation, async races, reset, project isolation, quote/stress/report seams, signed charts and numeric-input focus.

Canonical Project A was also confirmed in the browser: 200 kWp; 270,000 kWh potential; 229,500 kWh self-use; 970,500 kWh import; RM103,275 avoided expenditure; RM600,000 CAPEX; RM480,000 principal; RM120,000 equity; RM5,091.14 monthly debt; RM36,181.26 year-one net; RM611,626.00 NPV; 3.35-year equity payback. Domain/canonical tests verify the 40,500 kWh surplus and 19.125% physical share. Base export credit is zero; the separately enabled hypothetical sensitivity shows RM10,935.00.

Warnings are recorded separately: existing React Router v7 future flags, existing P01 DocumentsStep `act(...)` test warnings, and Vite chunks above 500 kB for application/fixture, MapLibre and Three.js. Some combined runs also emitted a multiple-Three.js-instance warning; this was not a failing gate. Newly found P02 duplicate impact-row keys and negative SVG heights were fixed and regression-tested.

Logs: `D:/Development/Codex/EnerPath-P02-verification-2026-12-05/` (`tests.log`, `typecheck.log`, `build.log`, `canonical-audit.json`). These are local verification artifacts, not repository content.

## Browser acceptance actually performed

The integrated Vite frontend ran on `http://127.0.0.1:5174`. Edge was used initially; its intermittent automation timeouts were bypassed by testing the same app in the in-app Chromium browser. Results below are observed UI behavior, not inferred from tests.

- **Native shell/reference:** inspected Overview, factory map, Smart Assessment and Evidence Review; `/app/projects` redirects to the factory map. Factory 02 and Factory 03 render their preserved read-only Hi3D shells; Factory 02 Top camera works.
- **P01 → P02:** changed Project A to rented, consent pending and annual demand 900,000 kWh. Evidence Review preserved original values and user provenance, recalculated the decision panel/ranking, and showed consent/lease blockers. Unsupported technology matrix exposes evidence gaps instead of yield/cost inventions.
- **P03 → P02 → Finance:** original factory has no proposed panels. Selecting loan shows 400 panels / 200 kWp / 270,000 kWh. Changing to 300 panels / 150 kWp computes 202,500 kWh and RM90,000 equity. An invalid ArrowRight placement is rejected and keeps the valid origin. Navigating through the shared menu to Finance retains the same revision and draft: RM450,000.00 CAPEX, RM3,818.36 monthly payment, RM37,767.20 annual net, RM591,217.47 NPV. Reset restores canonical inputs. GET renders no proposed panels, 0% physical on-site share, separate conditional 40% contractual claim and no generation.
- **Finance interactions:** 7% interest changes payment to RM5,573.21; 60 months at 7% changes it to RM9,504.58 with negative year-one cashflow and guarded IRR. RM3,200/kWp, cash RM100,000 and reserve RM150,000 produce RM640,000 CAPEX, zero deployable cash and RM128,000 gap. Cash model, loan model and PPA all recalculate. Conservative/optimistic cases show RM24,031.26 / RM42,256.26 year-one net. Hypothetical credit shows RM10,935.00 and remains explicitly labelled. Chart/table controls show 27 rows including year zero; signed charts have no negative SVG dimensions.
- **Future development:** Finance Low/High demand cases change avoided expenditure to RM133,650.00 / RM176,175.00; reset restores 1,800,000 kWh. Future assessment opens without bill requirements; selecting High is retained in its evidence review. Domain/hook tests verify its numerical mapping to 2,400,000 kWh and 600 kW assumed demand.
- **Policy/Admin:** Business direct admin URL is denied. Policy Administrator creates a draft; review submission is disabled before tests. Required tests pass; a distinct reviewer accepts, then demo publication succeeds. Affected project shows the successor prompt and explicit reevaluation removes it. Hypothetical 100 kWac network cap yields Ineligible; reset exploration and consent simulation work without rewriting assessment facts. Policy search/filter works. Final clean tab confirms saved snapshot impact labels and zero captured console errors on the rechecked admin/enterprise flow.
- **Reset:** actual demo-reset dialog was confirmed during testing; financial controls returned to 200 kWp and 5%, and published-policy prompts disappeared.
- **Responsive/accessibility:** inspected P02 layouts at 1440 px, 1024 px and 390 px. Measured main client/scroll widths match for Finance, Policy, Evidence Review and Admin after containment fixes; wide tables scroll inside their own containers. Numeric focus is retained during recalculation; Roof Plan keyboard movement rejects invalid geometry. EN/BM switching updates shared navigation, P02 page/section headings and main numeric labels. Detailed explanatory copy retains English fallback under the existing localisation scaffold.

At the final resumed acceptance step, local browser automation became disabled in Work settings. No additional UI checks or cleanup after that point are claimed. Firefox/Safari, a physical mobile device, formal screen-reader/contrast audit, full offline/WebGL-disabled session and performance/FPS trace were not run. Existing browser observations above and automated fallbacks remain the verification evidence.

## Requirement coverage and prototype limits

All FR-021–046 are implemented within the documented prototype scope; the plan contains the per-FR code/UI/test matrix and final integration evidence. Unknown source, quota, ownership, zoning and hazard evidence stays unknown/conditional. The status contract supports four screening states; partial-source demo policies intentionally do not certify official eligibility.

- No live OCR, utility/network study, lender, policy feed, authoritative zoning/hazard data or engineering/shadow-yield model is connected. Proposed shadow/hazard effects are only evaluated when supported evidence is explicitly supplied; unavailable layers never imply clearance.
- Manual solar overrides accept numeric annual kWh/kWp; unsupported free text remains insufficient evidence. Operating hours/shifts/building-height and similar evidence are retained and explicitly labelled as lacking a calibrated conversion rather than silently inventing forecasts.
- Fees, taxes, insurance, maximum-demand savings, batteries, grace periods, calibrated interval dispatch and unconfirmed incentives remain outside the finance model. PPA expiry follows the supplied no-renewal/end-of-term assumptions; no ownership transfer is invented.
- Policy summary edits are descriptive demo records, not automatic executable law. Successors retain the existing reviewed rule family; new rule semantics require a separately implemented/tested rule pack.
- Frontend role switching and gates are demo UX, not server authorization. Reviewer IDs are demo identifiers; production needs authenticated identities and audit storage.
- P03 comparison/timelines/snapshot UI and P04/P05 workflows not merged into main remain their owners' work. Factory 02/03 previews are not promoted into interactive evaluated designs.
- Cross-browser/performance and complete BM prose translation remain broader prototype limitations, not claims of completed acceptance.

## Run and verify

```bash
npm ci
npm run dev -- --host 127.0.0.1 --port 5174 --strictPort
npm test
npm run typecheck
npm run build
python scripts/audit_canonical_mock_data.py
```

Open `/app/projects/PROJ-A/assessment`, `/app/projects/PROJ-A/studio`, `/app/projects/PROJ-A/finance`, `/app/projects/PROJ-A/policy`; use Project B's corresponding routes for future demand. Switch explicitly to the Policy Administrator demo role for `/admin/policies`. Use the normal reset dialog to clear browser test state. For a forced schematic map, set `VITE_FORCE_OFFLINE_MAP=1` before starting Vite.

## Integration commits after the original delivery

1. `bd8a9f8` — merge latest main enterprise and Studio.
2. `aec590c` — assessment evidence mapping and shared financial drafts.
3. `0ac329c` — typed Studio panel evaluation.
4. `c7c92ec` — policy successors and stale-version impact.
5. `15a6d9c` — current-demand and reserve-adjusted candidate ranking.
6. `6e8f97b` — simulator focus and scenario identity isolation.
7. `32ac55e` — quote, stress and immutable report handoffs.
8. `139b3a4` — immutable async inputs and roof area constraints.
9. `5ef05f3` — concrete change explanations and shared UI/localisation polish.
10. `ebdf68e` — coherent revisions, policy ranking and counterfactual-safe updates.
11. `1f9f9c9` — physical versus contractual renewable share.
12. `0e3de3b` — signed cashflow charts and responsive Finance grids.
13. `637bfe9` — responsive evidence review and combined policy status.
14. `f1ad1cd` — snapshot-specific policy impact rows.
15. `c5c9884` — all 15 canonical scenarios recalculated through typed service inputs.

The final documentation commit follows these 15 verified units. Final fetched-main ancestry, remote SHA equality and clean-tree evidence are reported with delivery; the user retains responsibility for merging the PR.
