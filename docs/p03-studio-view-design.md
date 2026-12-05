# P03 Energy Studio — View & Digital Twin Design Proposal

Proposal for how many map/3D views P03 needs, how interactive each is, what level of digital-twin detail to build, and how to implement it for our demo projects. Builds on [p03-studio-analysis.md](p03-studio-analysis.md). Not implemented yet.

## 1. What we learned from reference projects

| Reference | What it does well | What we take |
|---|---|---|
| UJI campus digital twin (ArcGIS Indoors + Blender) | Navigable 3D, smart search, many toggleable thematic layers (safety, mobility), feedback button | **Layer panel** with themed toggles; **search/jump to object**; clean interactive 3D |
| Li-Data Limassol twin (UAV LiDAR) | Independent switchable layers; per-roof shading horizon from neighbour heights; PV arrays counted and modelled, "modelled not metered" labelling | **Layer stack architecture**; **per-roof shading score** from neighbour heights; honest data-quality labels |
| Nextspace alarms twin | Event list → click → fly into floor plan / 3D scene with full context; saved views / bookmarks | **Event-to-location drill-down**: clicking a blocker, conflict or monitoring anomaly flies the camera to the object and opens context; **saved camera views** |
| RExharge rooftop simulator (Yee Shun Ng, Lai An Tan) | 3D roof → panel placement under engineering constraints → yield → finance | Exactly our Studio loop: **constrained layout → yield → finance**, in one screen |
| 3D-PV-Locator (Stanford) | Capacity, tilt, azimuth from 3D buildings + imagery | Inspector shows **tilt / azimuth / capacity per array**; existing PV detection is a future data source, not a P0 feature |
| MyHEAT SOLAR Maps | Colour-coded rooftop potential at every zoom; address search; savings link | **Rooftop potential heat layer** on the region map; one click from building to savings |
| Energy3D + Google Maps | Trace a footprint on a map image to create 3D; 2D and 3D views; heat map on building | **Trace footprint** for Future Development (PROJ-B); **2D plan ↔ 3D** with same model |
| Sime Darby hackathon entries (your screenshots) | Dark map with extruded buildings + labelled capacity markers; close-up 3D house with panels and side panel | Dark GIS style for overview; side-panel + 3D close-up for editing |

**Conclusion:** the winning pattern is *one data model, several synchronised views, a layer stack, and click-to-context*. None of the references needed LiDAR to be convincing in a demo; clear interaction and honest labels matter more.

## 2. Recommended views: 4 views + 1 compare mode

All views read the **same** active scenario + revision from the draft store. Switching views never changes the scenario, selected asset, selected time or year (FR-058).

| # | View | Engine | Purpose | Owner |
|---|---|---|---|---|
| V1 | **Region context map** (2.5D) | MapLibre GL (+ optional deck.gl) | Where the site sits in Kulai/Sedenak: basemap, extruded neighbour buildings, rooftop-potential heat layer, site marker, zoning/hazard layers if available. Click site → open V2. | Map shell from P01 (`/app/explore`); P03 embeds a compact mini-map in Studio |
| V2 | **Site digital twin** (3D) — default Studio view | React Three Fiber + Drei | Main editing surface: factory, roof zones, obstacles, installed vs proposed PV, inverter, battery, grid link, shadows, energy flow | P03 |
| V3 | **2D plan view** (top-down) | SVG (or R3F orthographic camera) | Precise editing with numeric inputs, keyboard, accessibility; **WebGL fallback** (FR-065, NFR-005) | P03 |
| V4 | **Analysis overlay mode** (on V2 or V3) | Same scene, shader/colour layers | Irradiance / shading heat map per roof cell, conflict highlights, energy-flow arrows; driven by the daily timeline | P03 (values from P02) |
| C | **Compare / before-after** | Split screen, synced cameras | Baseline vs draft (FR-054) or up to 3 saved snapshots (FR-064) | P03 |

Why not more: a separate "floor plan" interior view (Nextspace/UJI style) adds nothing to solar decisions. Roof and site plan are the floor plans that matter for us. Monitoring dashboards belong to P04.

### View switcher (top of the viewport)

`Map · 3D Twin · 2D Plan` + toggles `Heat` `Shadows` `Flow` `Conflicts` + `Before/After` + `Fullscreen`. A small inset mini-map (V1) stays in a corner of V2 for orientation, like the screenshots.

## 3. Interaction design

### 3.1 Layer panel (Li-Data / UJI pattern)

Collapsible panel in the viewport, every layer independently toggleable, each with a data-quality badge (`Verified / Estimated / Assumed / Demo`):

| Group | Layers |
|---|---|
| Site | Plot boundary, buildings, roof zones (usable / setback / obstacle) |
| Energy assets | Installed PV (locked), proposed PV, inverter, battery, grid connection, carport |
| Analysis | Rooftop irradiance heat, shading (illustrative unless sun model present), energy flow |
| Constraints | Conflicts, setbacks, lease/ownership status tint, hazard/zoning (shows "unavailable" when no data, FR-034) |
| Context | Neighbour buildings, roads, labels |

### 3.2 Core interactions in V2/V3

| Interaction | Behaviour | FR |
|---|---|---|
| Click pathway card | Proposed assets appear with short build-up animation; installed assets unchanged | 047, 048 |
| Orbit / pan / zoom / fit / reset / top / iso | Camera only; saved camera **bookmarks** ("Roof overview", "Inverter room") | 049 |
| Hover | Tooltip: name, kWp, state | 050 |
| Click asset | Outline + inspector: ID, kWp, panels, tilt, azimuth, area, yield share, cost, evidence | 050 |
| Drag array block | Snap to 0.5 m grid; green ghost = valid, red = invalid with reason; commit on release, snap back if invalid | 051 |
| Resize array polygon (corner handles) | Panel count recomputed in whole panels; capacity slider moves in sync | 052 |
| Rotate / add / remove / undo-redo | Draft history only | 053 |
| Search box | Jump to asset, blocker or roof zone by name (UJI pattern) | — |
| Click blocker / conflict in right panel | **Camera flies to offending geometry, highlights it** (Nextspace pattern) | 044, 033 |
| Ownership toggle Owned → Rented | Proposed PV turns grey-striped "Conditional", consent blocker appears | 059 |
| Daily timeline scrub | Sun direction, shadows, panel glow intensity and flow arrows (PV → factory / grid) change per 30 min | 055 |
| Lifecycle year scrub | Panel tint shows degradation; milestone badges (loan end, inverter replacement) appear on assets | 056 |
| Before/After | Same camera, split slider or toggle | 054 |

### 3.3 Visual states (style + label, never colour alone)

Installed = solid dark blue + lock icon. Proposed = cyan with subtle glow. Conditional = grey diagonal stripes + "Conditional" label. Invalid = red outline + warning icon. Decommission proposed = dashed outline. Recalculating = KPI row shows "Recalculating — previous values".

## 4. Digital twin level of detail

| Level | Description | Use for us? |
|---|---|---|
| LOD0 | Footprint on map | Region map neighbours |
| **LOD1** | Extruded footprint with height | Neighbour buildings in V1 and V2 context |
| **LOD2** | Building with roof shape (flat / gable / saw-tooth) | **Our factory** (PROJ-A) and proposed building (PROJ-B) |
| LOD3 / photogrammetry / LiDAR | Facade detail, textured mesh, point cloud | **Not for P0**: no licensed data for the sites; shown as P2 integration seam |

**Recommendation:** LOD2 procedural factory + LOD1 context buildings + instanced PV panels. This matches the hackathon references, runs above 30 FPS (NFR-009), and doesn't claim engineering-grade reconstruction (spec §6.06.3). Shading is computed from neighbour heights (Li-Data idea) at simplified level and labelled *illustrative* unless the sun model is validated.

## 5. Applying it to our demo sites

| Project | Real reference (context only) | Twin content |
|---|---|---|
| **PROJ-A — Kulai Precision Components** (existing) | i-Park@Indahpura, Kulai, park centroid 1.63656, 103.60736 | Fictional LOD2 factory (saw-tooth or flat steel roof, ~1,800 m² usable), office block, loading bay, rooftop HVAC obstacles; LOD1 neighbouring factories. Pathways: 200 kWp rooftop PV, carport PV, PPA (third-party-owned visual), GET (procurement schematic only, no panels) |
| **PROJ-B — Eco Business Park 9 plot** (future) | Eco Business Park 9 / IBTEC, Sedenak, ~1.675083, 103.444806 | Empty plot polygon → user traces or picks proposed factory footprint (Energy3D pattern) → extrude → roof-ready PV layout; construction stages on lifecycle timeline (FR-057); adjacent proposed building to test shading conflict |
| **PROJ-C — Installed PV** (A in the future) | Same as A | Same twin with **installed** PV locked; monitoring anomaly from P04 opens draft expansion; clicking the diagnosis event flies to the affected array |

Rules:
- Map pins mark the **park reference point**, labelled "Industrial park reference — not the exact factory location". The factory geometry is schematic, placed near the park on a local metre grid.
- The company is fictional (Kulai Precision Components). Do not attach Beyonics' name or any real company's data to the twin; the real companies are listed only as reference in the scenario doc.
- Basemap/footprint sources need attribution and licence checks (NFR-031). Use the schematic fallback offline.

## 6. Implementation plan

### 6.1 Component structure

```text
src/features/studio/
  StudioPage.tsx              # 22/50/28 layout, header, KPI row
  views/
    ViewSwitcher.tsx          # Map | 3D Twin | 2D Plan, overlays, before/after
    RegionMiniMap.tsx         # MapLibre, lazy-loaded
    SiteTwin3D.tsx            # R3F <Canvas>, lazy-loaded, WebGL detection
    SitePlan2D.tsx            # SVG plan + numeric inputs (fallback)
    CompareSplit.tsx          # synced cameras
  scene/
    Ground.tsx  Building.tsx  RoofZones.tsx  Obstacles.tsx
    PvArray.tsx (InstancedMesh)  Inverter.tsx  Battery.tsx  GridLink.tsx
    ShadowSun.tsx  EnergyFlow.tsx  HeatOverlay.tsx  SelectionOutline.tsx
    DragHandles.tsx  CameraRig.tsx (bookmarks, fly-to)
  panels/   LayerPanel.tsx  Inspector.tsx  PolicyTab.tsx  FinanceTab.tsx ...
  timeline/ DailyTimeline.tsx  LifecycleTimeline.tsx
  state/    useStudioStore.ts  # selection, view, layers, camera, time, year
src/domain/geometry/
  layout.ts                   # polygon → whole-panel grid, capacity, validity (shared, pure)
  sceneModel.ts               # SiteProfile + Asset[] → scene graph DTO used by 3D AND 2D
```

Key rule: **`sceneModel.ts` is the single geometry source.** V2 and V3 render the same DTO, so 3D and 2D can never disagree (FR-052, FR-065).

### 6.2 Data flow

```text
fixture SiteProfile + Asset[] ─► sceneModel (pure) ─► V1 / V2 / V3 render
user drag ─► local preview (layout.ts validity) ─► on release: draft.revision++
          ─► evaluateScenario(input, revision) ─► accept if revision matches
          ─► KPI row + tabs + overlays + timeline update together
```

### 6.3 Fixture additions needed

- `siteScene` per project: plot polygon, building footprints + heights + roof type, roof zones, obstacles, local origin (lat/lng), metre transform.
- Neighbour LOD1 boxes for shading context.
- 48-step daily profile per scenario (solar, demand, import, export, battery) for the timeline and flow animation.
- Camera bookmarks per site.

### 6.4 Build phases

| Phase | Deliverable | Demo-able result |
|---|---|---|
| 1 | `sceneModel` + `layout.ts` + unit tests; 2D plan with numeric editing | Edit capacity without WebGL; values match fixture smoke test (200 kWp → 270,000 kWh) |
| 2 | R3F twin: ground, LOD2 factory, roof zones, instanced PV, installed vs proposed, camera + bookmarks | Pathway click builds panels on the factory |
| 3 | Selection, inspector, drag/resize with valid/invalid ghost | Drag outside roof → red, snaps back |
| 4 | Layer panel, ownership tint, blocker fly-to, search | Rented toggle greys panels; click blocker flies to it |
| 5 | Daily timeline (sun, shadow, flow arrows) + lifecycle year | Scrub 07:00 → 13:00 shows shadows move and export arrows |
| 6 | Region mini-map, rooftop heat layer, compare split, before/after | Full golden demo A steps 4–7 |
| 7 (P1) | PROJ-B trace-footprint + construction stages; rotate/add/remove/undo | Golden demo C steps 1–3 |

### 6.5 Performance & accessibility guardrails

- Lazy-load MapLibre and R3F (NFR-010); one `InstancedMesh` per array; `frameloop="demand"` when idle.
- Auto-switch to V3 when WebGL is missing or FPS stays below 30; show a banner.
- Keyboard: Tab through assets in V3, arrow keys move selected array by grid step, Enter commits.
- Reduced motion: no build-up animation or flow particles; timeline steps instead of playing.

## 7. Decisions to confirm with the team

1. 4 views + compare mode as above (vs. adding a separate full-screen map tab inside Studio).
2. LOD2 procedural factory as P0; LiDAR/photogrammetry explicitly P2.
3. `sceneModel.ts` placed in `src/domain/geometry` (shared with P02 validation) rather than inside `features/studio`.
4. Mini-map in Studio reuses P01's MapLibre setup and style.
5. Fixture owner (P01) adds `siteScene` + daily profiles, or P03 adds them under a P03 fixture extension.

## Sources

- UJI campus digital twin: https://www.linkedin.com/posts/fnicolas-luna_driving-innovation-at-universitat-jaume-share-7320792815133724672-dSkK/
- Li-Data Limassol LiDAR twin: https://www.linkedin.com/posts/bogdan-savva-11544b28b_geospatial-lidar-digitaltwin-share-7507705641205927936-krbQ/
- Nextspace alarms digital twin: https://www.linkedin.com/posts/mark-thomas-34a410_nextspace-digitaltwin-smartinfrastructure-ugcPost-7472758695148556288-KtHf/
- 3D-PV-Locator: https://www.linkedin.com/posts/kevin-mayer-32619ab5_3d-pv-locator-large-scale-detection-of-rooftop-mounted-activity-6889278679302701056-kCVr
- MyHEAT SOLAR Maps: https://www.linkedin.com/products/myheat-solar-maps/
- PVcase digital twin: https://www.linkedin.com/posts/pvcase_the-digital-twin-a-game-changer-in-pv-design-activity-7163781458518605825-NYGe
- Energy3D + Google Maps: https://www.linkedin.com/pulse/simplifying-solar-design-energy3d-google-map-integration-charles-xie
- RExharge simulator (Yee Shun Ng) and Yao Heng Foo profiles could not be fetched (LinkedIn blocks automated reads); descriptions come from search snippets only. Glint Solar page returned 404.
