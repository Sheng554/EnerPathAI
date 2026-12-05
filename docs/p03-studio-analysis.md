# P03 Interactive 3D Energy Studio — Requirements Analysis

Source: [EnerPath_AI_03_Interactive_3D_Energy_Studio_Requirements.md](packages/EnerPath_AI_03_Interactive_3D_Energy_Studio_Requirements.md) (v1.0, 5 Dec 2026). Cross-checked against `origin/feat/member-a-foundation-gis` (P01 foundation branch on GitHub). This is analysis only; nothing is implemented or tested.

## 1. Scope summary

| Item | Value |
|---|---|
| Module | M08 Energy Studio |
| Routes | `/app/projects/:id/studio`, `/app/projects/:id/studio/compare` |
| Owned FRs | FR-047 – FR-066 (20): 18 × P0, 2 × P1 (FR-053 rotate/add/remove/undo, FR-057 development stages) |
| Linked FRs (consume, don't build) | FR-022, 024, 025, 028, 033, 034, 035, 036, 037, 043, 044, 045, 046 (P02); FR-068, 089 (P04) |
| Tests | TC-10, TC-11, TC-12, TC-13 (shared with P04), TC-21–25 common |
| Code area | `features/studio/`, scene/geometry view adapters, scenario draft UI |
| Stack | React Three Fiber + Drei, ECharts for timeline, Zustand draft store, TanStack Query |

**P03 owns presentation and interaction; it owns no business calculation.** Every KPI, eligibility status, finance number and blocker comes from P02's `ScenarioResult`; roadmap and decision/report handoff come from P04.

## 2. Feature breakdown by area

| Area | FRs | Key behaviours | Difficulty |
|---|---|---|---|
| Baseline & pathway rendering | 047, 048 | Opens on original site with installed assets locked; clicking a pathway creates/switches a draft and renders PV, PPA, or GET/procurement schematic (no fake physical connection for procurement) | Medium |
| Camera | 049 | Orbit/zoom/pan/fit/reset, top/iso views; camera never mutates scenario | Low |
| Selection & inspector | 050 | Outline + inspector (ID, kind, state, qty, kWp, AC kW, position, orientation, cost, evidence) | Low |
| Geometry editing | 051, 052, 053 | Drag with grid snap, live preview, validate on move, commit on release; polygon resize recomputes capacity; numeric inputs must stay in sync with drag; invalid → snap back or uncommittable draft; undo/redo over draft only | **High** |
| Before/after | 054 | Same camera, baseline vs draft, visually distinct | Low |
| Daily timeline | 055 | 00:00–23:30 @30 min; solar, demand, import/export, battery, curtailment in kW; play/pause; labelled simulated | Medium |
| Lifecycle timeline | 056, 057 | Year 0–25; milestones (commissioning, loan end, lease expiry, replacement); Low/Base/High changes documented assumptions; future-dev construction stages (P1) | Medium |
| Decision panels | 058, 059 | Policy / Finance / Blockers / Roadmap tabs share one revision; tab switch preserves year + layout; Owned→Rented without consent → conditional install, grey visual, blocker, re-rank | Medium |
| Assumptions & explanation | 060, 061 | Value/unit/source/original/override/reset; each edit names changed input and affected outputs | Medium |
| Recalc consistency | 062 | Revision counter; stale async responses discarded; "Recalculating — previous values" label; failed eval blocks approval | **High** (correctness-critical) |
| Snapshots & compare | 063, 064 | Immutable named snapshots, duplicate-to-edit, restore-to-draft; compare ≤3 with same horizon, no assumption mixing, baseline pinnable | Medium |
| Fallback | 065 | Full editing without WebGL via 2D/numeric view | Medium |
| Export / review | 066 | One-page brief from exact version, DRAFT watermark; "Choose preferred pathway" → decision review draft (P04) | Low–Medium |

## 3. Critical contracts P03 depends on

1. **Draft → evaluate → publish loop (§3.5):** `UI edit → draft store (revision++) → evaluateScenario(immutable input) → accept only if response.revision === current → publish to all panels atomically`. Debounce during drag; evaluate on drag end.
2. **Geometry validation:** P03 previews locally, P02 is authoritative (FR-033). Need agreed coordinate order, metres transform, tolerances, setbacks, obstacle model and capacity rounding (whole panels vs fractional kWp).
3. **Snapshot persistence:** `ScenarioSnapshot` with input, result, assumption/policy/tariff/calculation IDs. Ownership between P03 (UI) and P04 (decision records) is still unresolved (see [five-package-analysis.md](five-package-analysis.md) issue 4).
4. **Events consumed:** `SCENARIO_EVALUATED`, `POLICY_VERSION_PUBLISHED` (mark stale), `CONSENT_CHANGED`, `QUOTE_CONFIRMED` (offer recalc), `DIAGNOSIS_CREATED`/FR-089 (open draft linked to event without touching installed baseline).

## 4. Gaps against the P01 foundation branch

The P01 branch already provides `src/contracts/domain.ts`, the canonical fixture, `ServiceAdapter` with `evaluateScenario`, `getPathways`, `getRoadmap`, and `domain/geometry/polygon.ts`. Missing for P03:

| Needed by P03 | Status on branch | Proposed action |
|---|---|---|
| Site 3D geometry (roof polygons, obstacles, building heights, installed assets) | `getSite` exists; verify it returns roof/obstacle polygons and `Asset[]` | Extend `SiteDetail` or add `getSiteScene(siteId)` |
| Authoritative geometry validation | Only local polygon utils | Add `validateLayout(input)` (P02-owned) or agree P02 rules live in `domain/geometry` |
| Save / list / get snapshots | **None** | Add `saveSnapshot`, `listSnapshots`, `getSnapshot`; agree with P04 who owns the repository |
| Daily interval profile per scenario | Not visible | Add `getIntervalProfile(scenarioId, revision, date)` or include in `EvaluateResponse` |
| Lifecycle annual series + milestones | `annualCashflows` in result; milestones via roadmap | Confirm year-indexed energy series exists in fixture |
| Blockers / rule checks in evaluate response | Check `EvaluateResponse` shape | Must carry `revision`, `ruleChecks`, `blockers`, `changeExplanation` |
| Stale-response guard | Adapter takes `AbortSignal` (good) | Also compare `revision` in store; don't rely on abort alone |

Canonical-data caveats relevant to P03: PROJ-C's `C-ORIGINAL` exists only inside `SNAP-C-001` (snapshot-aware lookup needed for FR-089); snapshots reference `ASSUME-01`/tariffs/policies by ID, so immutability depends on the fixture version being frozen.

## 5. Ambiguities to resolve before coding

1. **"Six decision panels" vs four tabs** — charter says six; §6.06 defines four tabs (Policy, Finance, Blockers, Roadmap) + expandable Assumptions, Evidence, Change explanation, Conflict inspector. Recommend: 4 tabs + 4 expandable panels as the acceptance list.
2. **Ownership toggle** — is it a Studio-local hypothetical or does it write `SiteProfile.ownership`? FR-045 implies hypotheticals must never alter actual status: treat as scenario override.
3. **Who computes capacity from polygon area** — P03 preview vs P02 result. Recommend shared pure function in `domain/geometry`, P02 result wins on commit.
4. **Undo/redo across evaluations** (FR-053) — restore draft and re-evaluate, or restore cached result? Spec says "restore … and evaluation"; caching by revision is simplest.
5. **Shadows** — no sun-position model in fixtures; ship illustrative shadow overlay labelled as such.
6. **Compare horizon** — if two snapshots used different horizons, re-evaluate or block? Recommend block with explanation in P0.
7. **Export brief** — P03 triggers; P04 owns templates (§5 shared ownership). Agree the handoff payload (snapshot ID only).

## 6. Suggested build order for P03

1. Studio route shell, 22/50/28 layout, `ScenarioSelector`, KPI row reading a fixture `ScenarioResult`.
2. Draft store with revision counter + stale-response guard (FR-062) + unit test with delayed mock — do this first, everything builds on it.
3. **2D/numeric view first** (FR-065, 052): editable capacity/position; proves the edit loop without WebGL.
4. R3F scene: ground, extruded buildings, roof zones, instanced PV, installed vs proposed styling; camera controls; selection + inspector.
5. Drag/resize with snap, local validation, commit-on-release; sync with numeric controls.
6. Right tabs wired to the same result; ownership toggle; assumptions editor; change explanation.
7. Daily and lifecycle timelines (ECharts) driving scene state.
8. Snapshots, compare view, before/after, brief/review handoff.
9. P1: rotate/add/remove/undo, future-development stages.

## 7. Acceptance checklist (package gate)

- [ ] First view = original factory, no proposed panels (FR-047, TC-10)
- [ ] Pathway click adds correct asset type; procurement shows contract flow (FR-048)
- [ ] Drag outside roof rejected, last valid state recoverable (FR-051, TC-10)
- [ ] Numeric and drag capacity agree (FR-052)
- [ ] Rented + no consent → conditional install, blocker, re-rank, visual change (FR-059, TC-12)
- [ ] Year change updates annual + cumulative metrics consistently (FR-056, TC-11)
- [ ] Delayed old response cannot overwrite newer (FR-062, NFR-012)
- [ ] Saved snapshot unchanged after editing duplicate (FR-063, NFR-016)
- [ ] WebGL disabled → editing still works (FR-065, TC-22)
- [ ] Export/compare reference exact snapshot IDs; drafts watermarked (FR-066, TC-13)
- [ ] ≥30 FPS on test laptop, 3D lazy-loaded (NFR-009/010); keyboard path through numeric studio (NFR-005)

Numeric smoke check to reuse in tests (§11.1): 200 kWp × 1,350 = 270,000 kWh/yr; 85% self-use = 229,500 kWh → RM103,275; surplus 40,500 kWh × RM0.27 = RM10,935 (excluded from base case if unverified); minus RM6,000 O&M = RM108,210.
