# P01 handoff: Foundation, GIS & Smart Assessment (Member A)

**Status:** The P01 scope is implemented on branch `feat/member-a-foundation-gis` and runs fully on the canonical fixture. Nothing calls a live backend.

This document is for the members building P02–P05 on top of this foundation.

## Run it

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # Vitest: 67 tests
npm run typecheck
npm run build
```

Set `VITE_FORCE_OFFLINE_MAP=1` to start with the offline schematic map, which loads no map tiles.

## What P01 delivers

| Area | Route / module | Requirements |
|---|---|---|
| Landing page, demo launcher (4 journeys), reset with confirmation, guided tour | `/`, `/demo` | FR-001, FR-108–110 |
| App shell: compact sidebar (`Explore Johor` first; `Overview`/`Projects` removed from sidebar), static top-left company/project indicator, **Switch Account** & role switcher inside top-right profile/account menu (`1:1` account ↔ project mapping), EN/BM | `src/components/layout`, `src/features/accounts` | FR-001–003, NFR-021 |
| Default workspace redirect: `/app` → `/app/explore` (per-account `fitBounds` on initial entry; `/app/projects` retained for deep links) | `/app`, `/app/projects` | FR-002–003 |
| **Explore Johor**: account-isolated orange building highlighting, persistent active project industrial park / site boundary independent of selection, per-account camera/selection/layer persistence across modules and refreshes, contextual building detail panel with direct module actions, DOSM Johor state & 10 districts, 22 verified OSM industrial parks, real OSM building footprints & isolated selection, `Project Focus` & `Johor` overview navigation, offline fallback | `/app/explore` | FR-004–009 |
| **Building view**: 3D building, usable roof, proposed panels, obstacles/neighbour (read-only) | `/app/explore?building=SITE-A` and the Energy Studio slot | foundation for P03 |
| Smart assessment: 6 steps plus review, Existing/Future modes, adaptive questions | `/app/projects/:id/assessment` | FR-010–018 |
| Evidence review: coverage, filters, conflicts, readiness, P02 result slot | `/app/projects/:id/assessment/review` | FR-019–020 |
| Placeholder routes for P02–P05 (guarded, with project context) | `src/app/router.tsx` | charter |

## P01 workspace UI verification (5 December 2026)

- The shell uses grouped navigation, an optional icon rail, and compact project/help/account menus. In the GIS workspace, application navigation moves into the header menu, the left map panel can be hidden and restored, and tools expand from Map options. Site details appear only after selection and close with the selection. The building preview remains read-only.
- Browser-checked all 11 business navigation items, all eight demo roles, EN/BM switching, project switching, all six Guided Tour steps, four demo journeys, and both cancel/confirm demo reset. Overview's projects/inbox grids were checked at 1024px and 1440px without horizontal overflow. Live and offline maps, site search/selection, building camera presets and panel visibility controls were also exercised.
- Responsive issues found during the initial phone check were contained; final acceptance focused on desktop. Canonical fixtures, shared contracts and P02–P05 ownership remain unchanged.

## Integration points for other packages

- **Replace a placeholder.** In `src/app/router.tsx`, swap the `slot(...)` element for your page. Keep the path; the role guard and `ProjectScope` (project via `useOutletContext<ProjectSummary>()`) stay as they are.
- **Services.** Pages call only `services` (`src/services/index.ts`), typed by `ServiceAdapter` (`src/services/contracts/ServiceAdapter.ts`).
  - Do not import `src/fixtures` from pages.
  - New in P01: `getMapDefaults()` and `getSiteGeometry(siteId)`. Both are additive.
- **P02 (calculations).** `evaluateScenario` returns the canonical fixture result only when `inputHash === GOLDEN_INPUT_HASH` (no user edits). After any edit it returns `UNSUPPORTED`, and the UI says so; it never shows a stale number. When your engine lands, return `source: 'COMPUTED'`.
  - Listen for `ASSESSMENT_INPUT_CHANGED` from `src/stores/events.ts` to recalculate.
  - Assessment answers are in `useAssessment().drafts[projectId].answers`. Each answer carries `value`, `unknown`, `quality`, `origin`, `sourceLabel` and `original`.
- **P03 (Energy Studio).** Reuse `features/gis/buildingModel.ts` (`toSceneModel`, `panelCentres`, which implements the canonical placement formula) and `Building3D.tsx`. P01's view is read-only; editing, drag placement and shading belong to P03.
- **P04 / P05 (GIS layers).** Add layers by returning extra `MapFeature`s from `getMapFeatures` with a new `layer` id, then add a legend row in `LAYER_META` (`ExplorePage.tsx`).
  - The regional role already gets only aggregate features (k ≥ 5) and no enterprise sites.
- **Demo reset.** Register your store's reset with `registerReset(owner, fn)` (`src/stores/reset.ts`).
  - Persist only under the `enerpath:` localStorage prefix.
  - Never persist uploaded files (NFR-022).
- **Evidence UI.** Use `EvidenceBadge`, `MetricCard`, `SimulationBanner` and `ChartWithTable` (`src/components/evidence`) to label numbers as Verified / Estimated / Assumed / Missing.

## Data rules

The rules below are enforced and covered by tests:

- **Single source of truth.** All values come from `src/fixtures/enerpath.v1.json` (ENERPATH-FIXTURE-1.0.0). Its SHA-256 is verified in tests.
- **IDs are preserved.** PROJ-A/B/C, SITE-A/B/C, P-LOAN/P-FUTURE/C-ORIGINAL, BILL-A-01…12 and GEOM-A/B are not renamed.
- **Unknown stays unknown.** Unknown values are `null` or explicit "unknown", never zero. Totals stay unknown if any input is unknown.
- **Seeding never invents values.** Assessment seeding copies canonical site datums and site context only. Missing values (for example SITE-A `leaseEnd`) are left unanswered.
- **Map geometry is synthetic.** All enterprise map geometry is labelled `SIMULATED` and drawn with dashed outlines. Public companies and parks appear as "Public reference" cards, not as participants.
- **No invented extraction.** Uploaded files get no invented extraction. Only the canonical demo bills produce fields, and the canonical OCR confidence of `null` is shown as "Not reported".
- **Building view numbers.** It shows GEOM-A 64 × 50 × 10 m and 400 panels (200 kWp ÷ 500 W, from P-LOAN), with a usable roof of 1,800 m².

## Known gaps and notes

- **Bundle size.** The main bundle is about 730 kB because it includes the 26k-line fixture JSON. MapLibre and three.js are lazy-loaded with their routes. If needed, a later step could load the fixture asynchronously.
- **`npm audit`** reports 12 advisories in pinned dependencies: react-router 6.28, maplibre-gl 4.7, esbuild/vite 5 and vitest 2 tooling. Upgrading them changes major versions, so it is left as a team decision.
- **Tailwind version.** Tailwind was bumped from 4.0.0 to 4.1.11 because 4.0.0 failed to build CSS ("Cannot convert undefined or null to object").
- **Basemap & OSM buildings need network access.** The basemap uses CARTO Dark Matter and OpenFreeMap building vector tiles (rendered in both 2D and 3D with `ESTIMATED` area/height labels and OSM attribution). If the style fails or times out, the page switches to the offline schematic map automatically. Legacy persisted GIS layer settings migrate to version 2 so synthetic zone/solar grids stay off by default.
- **Role switching is UX only.** It is not security; production needs server-side authorisation.
- **Python audit script.** `scripts/audit_canonical_mock_data.py` could not run on this machine because Python is unavailable. Its M1 checks (checksum, bills, locations) are ported to `src/tests/fixture.test.ts`.
