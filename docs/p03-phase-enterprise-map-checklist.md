# P03 phase: single enterprise workspace, multi-factory map, building → Studio

Status date: 2026-12-05. Scope is this phase only. Statuses are read from the code and from browser and test checks, not from the design docs.

**Status key**
- **Verified**: implemented, and checked by a test or in the browser during this phase.
- **Implemented**: in the code but not re-checked in this phase.
- **Partial**: part of the requirement exists. The gap is stated.
- **Pending**: not built.

## 1. Phase verification items

| # | Check | Status | Evidence |
|---|---|---|---|
| 1 | No user-facing Projects list or switcher | Verified | Projects nav item removed. `/app/projects` redirects to `/app/explore`. The header shows the enterprise plus a factory selector. Tests: `enterprise.test.tsx` "no user-facing project list". |
| 2 | "All factories" fits every enterprise factory | Verified | `factoryBounds` test. In the browser, all 3 markers fit with the panel and label padding. |
| 3 | Single-factory filter and search | Verified | `filterFactories` tests. In the browser, Planned shows "1 of 3 factories". Contradictory filters show the empty state with Clear filters. |
| 4 | Style switches keep scenario state | Verified | Test: style, layer and filter changes keep the factory selection and the Studio revision and layout. In the browser, switching 3D / Dark road network kept selection and filters. |
| 5 | Factory 01 opens its own interactive Studio | Verified | In the browser, `/app/factories/FAC-01/studio` → the PROJ-A Studio. It opens in 3D with the whole building fitted. Top 1 P-LOAN → 400 panels, 200 kWp, revision 2. Roof Plan switches to the SVG plan. |
| 6 | Returning to the map restores context | Verified | In the browser, "Map" returned the same camera, style, filters and layers, read from the persisted store. The Studio header now records its factory as the selection (test added). |
| 7 | Unsupported factories and datasets are honest | Verified | FAC-02 and FAC-03: "Preview · read-only" with each factory's own Hi3D visual shell, labelled illustrative and not an engineering model. An unknown factory ID shows "Studio unavailable". PROJ-C: "Simulated installed history", linking to the Factory 01 Studio. Satellite, Population and Energy demand are disabled, each with a reason. |
| 8 | Tests, typecheck, build | Verified | `tsc --noEmit` is clean. Vitest: 6 files, 91 tests pass. `npm run build` succeeds (chunk-size warnings only). |

## 2. Product and map requirements of this phase

| Requirement | Status | Notes |
|---|---|---|
| One enterprise, several factories (Kulai Precision Components → Factory 01/02/03) | Verified | `src/domain/enterprise/factories.ts` |
| Internal IDs, scenario history and frozen fixtures unchanged | Verified | Test: `listProjects` still returns PROJ-A/B/C. Fixture files are untouched. |
| PROJ-C is Factory 01 history, not a third factory | Verified | `factoryForProject('PROJ-C')` → FAC-01 |
| Map is the main entry point and defaults to 3D | Verified | `homeForRole` → `/app/explore`. The default style is `3d`. |
| Selecting a factory emphasises it and subdues the others | Implemented | Feature `emph` property and marker emphasis states. Spot-checked in the browser earlier in the phase. |
| Account-scoped data | Verified | REGIONAL and LANDLORD see no factories and no FEAT-DEMO-03. |
| Map styles: 3D, Dark road network, Clean light, Satellite | Verified | Satellite is enabled only when `VITE_SATELLITE_STYLE_URL` is set. Otherwise it is disabled with a reason. |
| Analytical layers independent of style; no invented data | Verified | Solar potential is labelled "Demo / assumed". Population, Energy demand, Land use and Flood risk are disabled as unavailable. |
| Offline fallback | Verified | "Simulate offline map" shows the schematic map with the same filters and factory markers. |
| The extra factory is explicitly synthetic | Verified | FAC-03 is named "synthetic demo record". Its location label says it is not an address. FEAT-DEMO-03 is marked SIMULATED and "Not a real or Beyonics facility". |
| Click a building, marker or result → summary → Open Studio | Verified | `FactorySummary` offers Open Studio, Assessment and simulated monitoring history. |
| Studio identity, large 3D viewport, collapsible panels, optional Roof Plan and Split | Verified | `StudioHeader`. Pathways and Inspector toggles. Below 1024 px the panels start collapsed and the viewport comes first. |

## 3. FR-047 – FR-066 (package 03, Interactive 3D Energy Studio)

| FR | Requirement (short) | Status | Notes |
|---|---|---|---|
| FR-047 | Baseline first, existing assets only | Verified | Opens as "Original factory · revision 1" with 0 panels. |
| FR-048 | Pathway renders its equipment | Verified | P-LOAN → rooftop PV (400 panels). P-GET shows no panels (contract only). |
| FR-049 | Orbit, zoom, pan, fit, reset | Verified | OrbitControls plus Fit building / Top / Front; used throughout the browser check, camera kept across Before/After. |
| FR-050 | Select an asset and inspect it | Verified | Selecting PV-ARRAY-A1 shows ID, type, panels, module rating, DC capacity, origin, tilt/azimuth, placement validity, cost estimate (capacity × RM/kWp), year-1 yield estimate and source. Only the array is selectable; the building and obstacles are fixed context. |
| FR-051 | Drag within permitted geometry | Verified | Drag is validated against the usable zone and obstacles; a rejected drag keeps the last valid layout (studio tests). |
| FR-052 | Numeric capacity editing | Verified | `CapacityEditor`. Whole-panel capacity, kept in sync with the layout.  Test: "capacity editing resolves to whole panels"; layout and capacity stay in sync. |
| FR-053 | Rotate, add, remove, undo/redo | Verified | Add row / Remove row / Rotate 90° (grid transpose, validated) in the inspector. Undo/Redo buttons and Ctrl+Z / Ctrl+Y cover layout, assumption and ownership edits (50 steps) and re-evaluate. A pathway switch clears history; restoring a saved version on the same pathway is undoable. Tests: `studio-p3-complete.test.tsx`; checked in the browser. |
| FR-054 | Before/after toggle | Verified | Before / After in the viewport toolbar hides the proposed array in 3D and Roof Plan on the same canvas, so the camera is kept; a banner names the baseline view. Checked in the browser. |
| FR-055 | Daily energy-flow timeline | Verified | Timeline → Daily energy flow: 00:00–23:30 in 30-min steps, month selector, play/pause, solar / demand / self-use / grid import / export or curtailment in kW, flow schematic. Illustrative shapes scaled to the engine's monthly totals and labelled simulated, not metered; every interval balances (tests). No battery is modelled. |
| FR-056 | 0–25-year lifecycle timeline | Verified | Year slider 0–25 with generation, net benefit, cumulative and debt service per year from the P02 finance timeline; markers for commissioning, payback, loan end, contract/ATAP end, inverter replacement and horizon; asset status per year. Conservative / Base / Optimistic use the engine's documented sensitivity cases. |
| FR-057 | Development stage animation | Verified | Timeline → Development / Planned stages: user-entered dates, step through, labelled projected, stages re-ordered by date with a warning; the viewport hides proposed PV before the installation stage. Only Factory 01 has an interactive Studio, so for FUTURE projects this is exercised by tests rather than in the browser. |
| FR-058 | Policy, Finance, Blockers and Roadmap tabs share the scenario | Verified | `StudioTabs.tsx`. Inspector / Policy / Finance / Blockers / Roadmap tabs all read the one Studio evaluation for the current revision; a stale revision shows "Recalculating". Tab switches do not change revision or layout (test + browser). Policy shows per-policy rule traces; Finance uses the P02 finance bundle (N/A reasons for payback/IRR); Blockers offers "Simulate if resolved" for consent and the P-GET alternative; Roadmap marks milestones blocked by matching open blocking blockers. Links to Policy Centre, Finance Hub and Adoption Workspace. Tests: `studio-tabs.test.tsx`. |
| FR-059 | Ownership toggle | Verified | Ownership what-if: As recorded / Rented · no consent / Rented · simulated consent. Rented without consent screens PROPERTY as Conditional, adds the property blocker, sets not-ready-to-commit and colours the array amber in 3D and Roof Plan, with a banner. The what-if is applied to a copy of the input: the saved draft and actual consent are unchanged (FR-045), and simulated consent stays unverified. Switching back re-evaluates. Candidate re-ranking under the what-if is not done yet. |
| FR-060 | Editable assumptions with provenance | Verified | Assumptions tab: system cost, specific yield, degradation, O&M, discount rate, loan rate, avoidable rate, PPA rate, each with unit, default, override, range check, source (ASSUME-01) and per-field Reset / Reset all; every change re-evaluates. Defaults are captured from the draft at pathway selection, so Finance Hub edits are not overwritten. |
| FR-061 | Explain why results changed | Verified | "Why results changed" in the inspector names the edit and lists metric deltas (with %), screening, readiness and blocker changes, and uncertainty; it warns while a newer revision is recalculating. |
| FR-062 | Reject stale asynchronous responses | Verified | `studioStore` applies a response only when its revision matches the current one. Covered by the existing studio tests.  Tests also cover reset reusing the same revision. |
| FR-063 | Saved scenarios are immutable | Verified | Versions tab: Save stores a deep-frozen snapshot (input edits, effective assumptions, result, policy / tariff / calculation versions, horizon) persisted locally. Restore to draft copies it into a new revision; editing never changes the snapshot (test). |
| FR-064 | Scenario comparison | Verified | Tick 2–3 saved versions: side-by-side metrics, differing rows highlighted, warnings when horizons, assumptions or ownership what-ifs differ; each column uses only its own snapshot. |
| FR-065 | 2D/numeric fallback without WebGL | Verified | Without WebGL the Studio shows "3D needs WebGL, which is unavailable here." and opens the Roof Plan (SVG) with the same editing and results; checked in the browser with WebGL disabled (2026-12-05). |
| FR-066 | Export brief / start decision review | Verified | Export draft brief (marked DRAFT) or a saved-version brief (marked immutable / decision review draft) as a one-page HTML with results, assumptions, unresolved blockers and version IDs. "Choose as preferred" creates a decision review draft bound to that exact snapshot, links on to internal review in Adoption, and submits nothing externally. |

### FR-047 – FR-066 summary (2026-12-05)

All 20 package-03 FRs are implemented and verified by tests and/or the browser. Remaining limits:
- Changing ownership does not re-rank pathways.
- The daily profile uses illustrative shapes, not interval data, and no battery is modelled.
- Only Factory 01 has an interactive Studio.
- Saved versions are stored in this browser only; there is no backend.
- Only the PV array is selectable in the viewport.

## 4. Linked NFRs

| NFR | Status | Notes |
|---|---|---|
| NFR-003 Responsive | Verified | Checked at 360 px (no horizontal overflow; KPI text wraps), 800 px and desktop. |
| NFR-005 Numeric/2D alternative | Implemented | Capacity editor and Roof Plan. |
| NFR-010 Lazy-load map and 3D | Implemented | Studio, BuildingView and the map are lazy. The bundle still has chunk-size warnings. |
| NFR-012 Stale responses | Implemented | See FR-062. |
| NFR-013 Offline / mock | Verified | Offline schematic map. No paid services. |
| NFR-016 Immutable baselines | Verified | Fixtures frozen; saved Studio versions are deep-frozen snapshots; what-ifs never write to the draft. |
| NFR-018 Mock/simulated/verified visibly distinct | Verified | Demo badges, synthetic labels, "Demo / assumed" solar, unavailable datasets. |
| NFR-021 Role/scope guards | Verified | Factory list and demo feature are scoped by role. Unknown factory IDs show "not part of your enterprise workspace". |
| NFR-030 No paid API | Verified | Satellite stays unavailable until a licensed source is configured. |
| NFR-031 No cadastral/engineering claims | Verified | Map footer and markers state locations are approximate and not cadastral. |

## 4a. Hi3D shells for every factory

| Factory | Model | Hi3D task | Use |
|---|---|---|---|
| Factory 01 | `factory-a-v2.glb` (64 × 50 × 10 m) | 6651d2626b2e49cd92a1363b1f661631 | Interactive Studio shell over canonical GEOM-A |
| Factory 02 | `factory-02.glb` (80 × 60 × 12 m) | 1c26315ab4eb4e83a12227f6dc4661dc | Read-only preview |
| Factory 03 | `factory-03.glb` (50 × 40 × 9 m) | bab63e6c2af34cf9af3649891ef199df | Read-only preview |

Provenance, calibration and processing for each model are in `src/assets/models/manifest.json`.

## 4b. 3D environment map: site design view

- [x] The 3D environment style is now a daylight basemap. It shows OSM building extrusions and OSM landcover/park greens.
- [x] From zoom 15, each factory's Hi3D model is placed on its footprint, anchored at the north-west corner. The flat extrusion is hidden for modelled factories.
- [x] Roof design overlay (selected factory, or all when none is selected):
  - Usable zone outline and panels. Factory 01 uses the Studio draft when one exists, otherwise the canonical layout; Factory 02 uses GEOM-B.
  - Rooftop plant and the Factory 02 neighbour block.
  - Edge dimension labels.
- [x] Modelled solar-access heatmap. It is a geometric sun-path model (21st of each month, 30-min steps) with shading from the parapet, rooftop plant and neighbour block. The legend is absolute: 100% down to 85% or less.
- [x] KPI bar (Size, Production, Offset, Solar access) and a "Site design" panel section. The section has a monthly production vs usage chart with a table view.
- [x] Selecting a factory in 3D zooms to its roof at an oblique angle. The panel also has a "Zoom to roof" button. Map tools has layer toggles: models, solar access, panels and dimensions.
- [x] Factory 03 has a 3D model only: no engineering geometry, so no panels or KPIs.
- [x] The offline fallback and the 2D styles are unchanged; the custom layer exists only in the 3D style.
- [x] Tests: `src/tests/siteDesign.test.ts`. Full suite 99/99; build passes.

## 4c. 3D surroundings (3D environment style)

- [x] The map is bounded to the three factories (±0.02°). It has a sky, 3D roads at true width with kerbs and markings, and a view toolbar: 2D/3D, rotate, orbit and north.
- [x] Around the view centre (zoom ≥ 15):
  - Hi3D trees, palms and shrubs stand on OSM wood, park and orchard polygons, and along main roads.
  - Hi3D cars and container trucks stand in the lanes of main roads.
  - Tree and vehicle positions are generated and illustrative.
- [x] Real building footprints: 31,100 Overture Maps buildings (OSM, Microsoft, Google) within about 5 km of the factories (`public/data/buildings-near-factories.json`).
  - Each footprint is drawn as a Hi3D building model (warehouse, terrace, shophouse or house), scaled to the footprint's oriented box.
  - Heights are measured where Overture has them; otherwise they are typical for the type.
  - The building type is assigned from footprint shape and is illustrative.
  - Inside that coverage, the flat OSM extrusions are hidden.
  - Warehouses use a multi-view Hi3D model with six illustrative cladding and roof colour pairs. Buildings whose footprint reaches a factory yard are skipped, so none cut into the factory models.
- [x] Whole-area 3D from zoom 12.5. The scenery radius grows as the camera pulls back, up to about 6 km. All real footprints in range are drawn. Within 800 m of the view centre, models are full detail; beyond that, low-poly Hi3D models (`*-lo.glb`) and sparser planting are used. Up to about 100,000 instances draw in about 5 ms per frame. Rebuilt when the camera settles; a "3D scenery" toggle turns it off.
- [x] Ground by real OSM land use: procedural aerial-style textures (`groundTextures.ts`) in tones sampled from typical Kulai aerial views. There is no imagery; the textures are illustrative.
  - Forest and plantation: canopy.
  - Unmapped land: scrub.
  - Fields: olive.
  - Construction: laterite.
  - Industrial: concrete.
  - Housing: housing estate.
- [x] Tests: `src/tests/scenery.test.ts` and `src/tests/buildings.test.ts`.

## 5. Known limitations

- Factory 03 is a synthetic demo record. Its Hi3D shell is illustrative, and its rooftop panels are not measured assets. It has no assessment or monitoring data.
- Satellite imagery is unavailable until `VITE_SATELLITE_STYLE_URL` points at a licensed source.
- Population, energy demand, land use and flood risk have no authorised dataset, so they stay disabled.
- Factory 02 and 03 Studios are read-only Hi3D visual shells (`public/models/factory-02.glb`, `factory-03.glb`). There is no layout editing, capacity or evaluation, because no canonical roof geometry exists for them. Their heights are compressed to the stated 12 m and 9 m, as with Factory 01.
- Swapping a GLB under the same file name can be hidden by the browser cache during development.
- Sites the user draws on the map join the factory list but have no Studio.
- The project archive UI was removed with ProjectsPage. Archived data is kept but has no UI.
- When an active filter hides the selected factory, the map hides it too. For example, returning from the Factory 01 Studio with "Planned" set. Clear filters brings it back.
- The old 2D/3D map toggle is replaced by the style selector. 3D environment is the only style with OSM building extrusions.
- Build chunk-size warnings remain from MapLibre and Three.js.
- 3D site design:
  - No satellite or photogrammetry imagery, because no licensed source exists. The ground is an OSM vector basemap.
  - Solar access is geometric only: no weather, diffuse light, terrain or real tree data.
  - Production uses the fixture's assumed specific yield. Usage spreads the synthetic annual demand evenly by days; there is no metered profile.
  - Dimension labels lie flat on the roof and do not face the camera.
  - The KPI bar shows only on xl screens (≥1280 px); smaller screens use the panel section.
  - Model placement is approximate: the Hi3D shells are illustrative, not surveyed.
- 3D surroundings: building models are four generic Hi3D types on real footprints. They are not the real façades, and building types are inferred.
