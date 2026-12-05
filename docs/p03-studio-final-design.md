# P03 Energy Studio — Combined Design (Proposal A + Proposal B + Hi3D)

Merges two proposals into one P03 design:
- **A** = [p03-studio-view-design.md](p03-studio-view-design.md): 4 views + compare mode, layer stack, fly-to, `sceneModel` single geometry source, LOD, build phases.
- **B** = the pasted proposal: 4 synchronised views (Map, 3D Site, Roof Plan, Floor/Assets), canonical dimensions, object → data → decision twin.

Rule added by the team: **building 3D models must be produced with Hi3D.** Proposal only; nothing implemented.

## 0. Consistency check against latest `main` (P01 merged, PR #1, e74c310)

| Item in this design | What the code / fixture actually has | Resolution |
|---|---|---|
| New `domain/geometry/sceneModel.ts` | P01 already ships `features/gis/buildingModel.ts` (`toSceneModel`, `panelCentres`, canonical placement formula) and read-only `Building3D.tsx` | **Reuse P01's `SceneModel`**; P03 extends it (editable arrays, zones, model IDs) instead of creating a parallel one. Move to `domain/geometry` only by agreement with P01 |
| Factory shape "saw-tooth or flat" | GEOM-A: 64 × 50 × 10 m box, **flat roof at y = 10**, axis x east / y up / z south | **Flat roof only**, no attached office outside the footprint |
| Usable roof 2,760 m² | `usableRoofRectXZ` [2,2,62,48] = 60 × 46 m (2,760 m²), whole roof inside a 2 m setback | Plant enclosure [5,35,12,42] is a keep-out inside the zone |
| Rooftop obstacles | One obstacle rect [5,35,12,42] (7 × 7 m) in the south band | Hi3D model includes **one plant/HVAC enclosure** there, nothing else on the roof |
| Proposed panels | 400 panels (200 kWp ÷ 500 W), 1.1 × 2.0 m, pitch 1.2 × 2.5, 50 columns × up to 12 rows; drag test points provided | Panels stay procedural (P01 formula); drag test uses `testDrag` points |
| PROJ-B | GEOM-B 80 × 60 × 12 m, roof [2,2,77,42], plot [-10,-10,110,90], neighbour 30 × 15 × 24 m proposed/relocated | Matches section 5; neighbour model sized 30 × 15 × 24 m |
| Map stack | MapLibre 4.7.1 (CARTO dark + OpenFreeMap buildings), offline schematic fallback, `getSiteGeometry` | P03 Map tab reuses P01 map + fallback |
| `evaluateScenario` | Returns fixture result only for the golden input hash; after edits returns `UNSUPPORTED` until P02 lands | Studio must show "Evaluation unavailable for edited draft", never stale numbers |
| Libraries | three 0.169, R3F 8.17, Drei 9.115, Zustand 5; **no ECharts, no Turf** | Timeline charts reuse `ChartWithTable` or add ECharts by team agreement |
| Evidence UI, reset, events | `EvidenceBadge`, `SimulationBanner`, `registerReset`, `stores/events.ts` exist | Use them; register Studio store reset |

## 1. Comparison of the two proposals

| Topic | A | B | Decision |
|---|---|---|---|
| Views | Map, 3D Twin, 2D Plan, Analysis overlay *mode*, Compare | Map, 3D Site, Roof Plan, Floor/Assets; overlays are controls | **B's four tabs.** Overlays are layers, not a view (B is right). Compare stays a **mode** (A) |
| Floor/Assets | Rejected as low value | Simple SVG ground floor, demand zones, alert location | **Adopt as P1.** It earns its place in PROJ-C alert → asset drill-down |
| Overlays | Layer panel with 5 groups + quality badges | 6 overlay groups, each with legend, units, source | **B's 6 groups** inside **A's layer panel** with quality badges |
| Geometry source | `sceneModel.ts` feeds 3D + 2D | Shared asset IDs across map, model, plan, inspector, alerts; lng/lat ↔ metres transform explicit | **Both:** one `sceneModel` keyed by stable asset IDs, explicit transform |
| Dimensions | Approximate | Canonical: A 64×50×10 m, 1,800 m² roof, 200 kWp; B 120×100 m plot, 80×60 m building, 300 kWp | **B's canonical values** |
| PROJ-B editing | Trace footprint (Energy3D) | Choose supplied neighbour configurations; free editing later | **B for P0**; trace footprint is P1/P2 |
| Map locations | Pins per project | Two contexts; C reuses A's location | **B** (no invented third site) |
| Shading | Illustrative, from neighbour heights | Shadow animation ≠ annual loss; show the fixture's assumed multipliers | **B's wording**, A's rendering |
| Click-to-context | Blocker / conflict fly-to, camera bookmarks, search | Alert → asset + chart + evidence | **Both**: one `focusTarget(id)` used by blockers, conflicts, alerts, search |
| Capacity | Whole panels | Whole modules; show achievable capacity if the request isn't a whole count | Same; use B's message |
| Visual states | Includes "Recalculating" | Adds **Unknown / Missing evidence** | Union of both |
| 3D detail | LOD2 procedural factory, LOD1 context | Data-linked schematic twin (physical + scenario + operational history) | B's three-part twin; **physical layer from Hi3D models** (section 4) |
| Attribution | Credited RExharge simulator to Yee Shun Ng / Lai An Tan | Direct post found by **Lim Zi Yang**; other attributions unconfirmed | **B is more reliable.** Treat Yee Shun Ng / Lai An Tan / Yao Heng Foo as unconfirmed |
| Build order, perf, fixtures, decisions | Detailed | Five-step order | A's detail, B's ordering |

## 2. Final view set

Four tabs in the centre viewport, plus Compare mode. Switching tabs keeps scenario, revision, selected asset, time and year (FR-058).

| Tab | Engine | Content | Main interactions | Priority |
|---|---|---|---|---|
| **Map** | MapLibre GL + GeoJSON | Kulai–Sedenak; two site contexts (i-Park@Indahpura area for A/C, Eco Business Park 9 area for B); basemap, extruded neighbours, solar-potential layer | Search, click marker → site card (for A: "Existing assessment" or "Installed monitoring") → enter 3D | P0 |
| **3D Site** | React Three Fiber + Drei, **Hi3D GLB buildings** | Factory, context buildings, roof zones, obstacles, instanced PV, inverter, battery, grid link, shadows, flow | Orbit/pan/zoom/fit/bookmarks, select, drag/resize arrays, before/after, conflict inspection | P0 |
| **Roof Plan** | Orthographic camera on the same scene, or SVG | Roof outline, usable zones, setbacks, obstacles, arrays with dimensions | Precise drag, corner resize, numeric capacity, keyboard moves; **also the WebGL fallback** (FR-065) | P0 |
| **Floor / Assets** | SVG schematic | Ground floor zones (production, compressors, office, HVAC), inverter/battery rooms, demand per zone | Select zone → linked assets + consumption; alert → zone highlight | P1 (needed for PROJ-C demo) |
| **Compare mode** | Split screen, synced cameras | Baseline vs draft, or ≤3 saved snapshots | Swipe slider, pinned baseline | P0 |

Screen layout: 22% pathways | 50% viewport | 28% inspector + Policy/Finance/Blockers/Roadmap tabs; KPI strip on top; daily/lifecycle timeline and change explanation at the bottom; mini-map inset in 3D Site.

## 3. Interaction set

### 3.1 Layer panel: 6 groups, each with legend, units, source and quality badge

1. Boundaries / usable zones
2. Obstacles / setbacks
3. Solar potential (per roof cell, kWh/m²/yr, *assumed*)
4. Sun / shadows (time-of-day; *illustrative*, fixture shading multipliers shown as numbers)
5. Energy flow (PV → load / grid / battery, kW at selected time)
6. Evidence / asset status (installed, proposed, conditional, invalid, unknown)

Context layers (neighbours, roads, labels) are always available but not counted as analysis.

### 3.2 Actions and responses

| Action | Response | FR |
|---|---|---|
| Open Studio | Original factory, no proposed PV; "Schematic demo site" notice | 047 |
| Select a pathway | Proposed array appears; GET/procurement shows a contract-flow schematic, no panels | 048 |
| Select a building | Highlight; identity, geometry source ("Hi3D schematic model"), energy summary | 050 |
| Select an array | Panel count, module W, kWp DC, tilt/azimuth, contribution, constraints, cost | 050 |
| Drag an array | Ghost preview; full panel footprints checked against usable roof and obstacles; commit on release or snap back | 051 |
| Edit capacity numerically | Layout regenerates in whole modules; shows achievable kWp if request isn't whole | 052 |
| Rotate / add / remove / undo | Draft history only | 053 |
| Click blocker, conflict, alert, or search result | `focusTarget(id)`: camera flies, object highlighted, details open | 044, 033, 089 |
| Ownership Owned → Rented | Proposed PV amber "Conditional — landlord consent"; blocker added | 059 |
| Daily scrub | Sun, shadow, flow arrows and kW values change per 30 min | 055 |
| Year scrub | Degradation tint, milestone badges, annual/cumulative KPIs | 056 |
| Before/after | Same camera, swipe | 054 |
| Save | Immutable named snapshot, usable for compare/review | 063, 066 |

### 3.3 Visual states (style and label, never colour alone)

Installed = solid + "Installed" + lock. Proposed = cyan outline + "Proposed". Conditional = amber outline + condition text. Invalid = red boundary + specific fix. Unknown = neutral + "Missing evidence". Decommission proposed = dashed. Recalculating = KPI strip "Recalculating — previous values".

## 4. Hi3D for the 3D building models

### 4.1 What Hi3D can do (checked via its MCP `get_capabilities`)

- **Image-to-3D only. No text-to-3D** (`text_to_3d: false`). A model needs 1–4 reference images.
- Hi3D can **generate those images** itself (`text_to_image`; multi-view models Nano-Banana 2 / Pro, GPT Image 2 / 2.5).
- Output: **GLB**, optional PBR textures; versions v3.0 flash / quality / master; licence private or CC BY 4.0.
- Other tools: texture, split into parts (20 pts), multicolor.
- Exact price needs the reference images, so no quote yet. Current balance: **1,130 points**. Each generation spends points, so every run needs the team's go-ahead first.

### 4.2 Pipeline

```text
1. Prompt → Hi3D text_to_image (multi-view: front / side / back / top)
      e.g. "single-storey industrial factory, flat steel roof with parapet,
            64 m × 50 m footprint, 10 m high, attached 2-storey office,
            loading bays, rooftop HVAC units, NO solar panels, neutral grey"
2. Review images (no logos, no real company branding, no panels on roof)
3. quote_generation (free) → team approves points
4. create_generation  v3.0 quality, model_with_texture, PBR on, private
5. Download GLB → post-process: gltf-transform (meshopt/Draco, texture resize ≤2K, target ≤5 MB)
6. Normalise: origin at footprint corner, +Y up, metres, scale to canonical bounding box
7. Register in src/assets/models/manifest.json (id, Hi3D task id, prompt, version, licence, date, scale)
8. Load with Drei useGLTF inside <Suspense>; procedural box fallback if missing
```

### 4.2a Generation log

| Model | Step | Hi3D task | Settings | Points |
|---|---|---|---|---|
| factory-a | 4 reference views | `ee66db82661844a1897911536ec9dad6` | text_to_image multi-view, Nano-Banana 2 | ~8 |
| factory-a | Image → 3D GLB | `ee0918dc8e1f4f129d65b8ff4add467f` | v3.0 quality, model + texture, PBR, private | 45 (est.) |

| factory-a v2 (realistic) | 4 reference views | `0bde947150c6409eabde8ae7c90282b3` | multi-view, Nano-Banana-Pro; i-Park-style: green curtain-wall 2-storey office in the footprint, slate/charcoal panels, cantilever canopy, silver-grey hall, blue fascia, roof kept clear | ~10 |

| factory-a v2 | Single isometric 3D input | `9bb19122b5b64ed38f7c097747cb2028` | Nano-Banana-Pro, 4:3 (the multi-view output was 2-view collages, unsuitable) | ~6 |
| factory-a v2 | Image → 3D GLB | `6651d2626b2e49cd92a1363b1f661631` | v3.0 quality, model + texture, PBR, private | 45 (est.) |

v2 is the primary factory-a model. v1 is kept only as a lightweight fallback. Inspired by the i-Park look, with no Beyonics logo, signage or copied facade.

v1 reference views checked before 3D: flat roof with parapet, one rooftop plant box, no panels, no logos. Two loading doors and an entrance on the front. The side views come out close to square, so the GLB must be scaled to 64 × 50 × 10 m during normalisation.

### 4.3 Model list

| Model | Used in | Notes |
|---|---|---|
| `factory-a` | PROJ-A, PROJ-C | 64×50×10 m, flat/low-pitch steel roof, attached office, loading bays; **no panels** |
| `factory-b-proposed` | PROJ-B | 80×60 m modern factory, "renewable-ready" roof |
| `neighbour-warehouse-1..3` | A/B context, B shading configs | 2–3 heights for the supplied shading scenarios |
| `rooftop-hvac`, `inverter-cabinet`, `battery-cabinet`, `carport` | All | Small props; carport for alternative pathway |

**Not from Hi3D:** PV panels (instanced procedural meshes, so counts and kWp are exact), roof zones, setbacks, obstacles' footprints, ground plot, flow arrows.

### 4.4 Key rule: the Hi3D mesh is the visual shell, not the engineering geometry

AI-generated meshes are not dimensionally exact. To keep FR-051/052/033 correct:

- `sceneModel` stays the **single geometry truth** in metres: roof polygon, usable zones, obstacles, array rectangles.
- The GLB is scaled and aligned to the canonical bounding box. A **flat invisible roof plane** from `sceneModel` serves as the drag/raycast surface. Panels sit on it, not on the mesh.
- Rooftop obstacles are placed from `sceneModel` coordinates (Hi3D props placed there), so validation and visuals match.
- Roof Plan and Floor/Assets never read the mesh, only `sceneModel`, so 2D and 3D cannot disagree.
- Inspector labels the building "Schematic 3D model (AI-generated, Hi3D) — not a survey".

### 4.5 Guardrails

- Prompts describe a **generic** factory. Never use Beyonics' or another real company's building, logo or photos as reference. The simulated company stays Kulai Precision Components.
- Licence `private` unless the team decides otherwise; record it in the manifest (NFR-031).
- Commit compressed GLBs only; keep total 3D payload ≤ ~15 MB; lazy-load the 3D tab (NFR-010).
- Offline/demo mode works from bundled GLBs; no runtime Hi3D calls from the app (NFR-013, NFR-030).
- Low FPS or no WebGL: swap GLB for procedural boxes or go to Roof Plan (NFR-009, FR-065).

## 5. Applying it to projects A / B / C

| Project | Map context | Start scene | Demo |
|---|---|---|---|
| **A: Existing business** | i-Park@Indahpura area marker (1.63656, 103.60736), labelled area reference | `factory-a` GLB, no PV | Pathway → array in 3D → Roof Plan move → KPIs update → Rented → consent condition → save + compare |
| **B: Future development** | Eco Business Park 9 area marker (1.675083, 103.444806) | 120×100 m plot, `factory-b-proposed`, neighbour configs | Switch supplied neighbour configurations; see assumed shading multipliers and 300 kWp result change; compare alternatives |
| **C: Installed (A later)** | Same marker as A; site card offers "Installed monitoring" | `factory-a` with installed PV locked; C's own project/snapshot IDs | Alert → `focusTarget` → array + chart + evidence; Floor/Assets zone; open successor draft; compare original / current / expanded |

Demo story: **A → B → C**. Design a feasible rooftop proposal, show how future development changes the plan, then show how real performance leads to an evidence-backed revision.

## 6. Implementation

### 6.1 Structure (A's layout, adjusted)

```text
src/features/studio/
  StudioPage.tsx  ViewTabs.tsx (Map | 3D Site | Roof Plan | Floor/Assets) CompareMode.tsx
  views/  MapView.tsx  Site3D.tsx  RoofPlan.tsx  FloorAssets.tsx
  scene/  HiModel.tsx (useGLTF + fallback)  RoofSurface.tsx  PvArray.tsx (instanced)
          Obstacles.tsx  EnergyFlow.tsx  SunShadow.tsx  SolarHeat.tsx  CameraRig.tsx (focusTarget, bookmarks)
  panels/ LayerPanel.tsx  Inspector.tsx  PolicyTab … RoadmapTab
  timeline/ DailyTimeline.tsx  LifecycleTimeline.tsx
  state/  useStudioStore.ts   # view, selection, layers, camera, time, year
src/domain/geometry/  sceneModel.ts  layout.ts  transform.ts (lng/lat ↔ local metres)
src/assets/models/    *.glb  manifest.json
```

### 6.2 Contract

**Edit → validate geometry (`layout.ts`) → draft revision++ → `evaluateScenario` (P02) → accept only a matching revision → update all tabs, KPIs, overlays and timeline together.** Monitoring data comes from P04 adapters.

### 6.3 Build order

1. **Shared model:** `sceneModel`, `transform`, stable IDs, A/B/C fixture adapters, `layout.ts` tests (200 kWp → 270,000 kWh smoke check).
2. **Hi3D assets:** generate images → approve → generate `factory-a` first, then the rest; compress, normalise, manifest.
3. **Core views:** Map selection, 3D Site with GLB + roof surface, Roof Plan, inspector.
4. **Editing:** pathway placement, drag validation, numeric capacity, synced evaluation, stale-response guard.
5. **Decision tools:** layer panel (6 groups), timelines, before/after, compare, saved snapshots.
6. **Monitoring detail:** Floor/Assets, `focusTarget` from alerts, C's revision flow.
7. **P1/P2:** PROJ-B free building editing / trace footprint, LiDAR or photogrammetry inputs, existing-PV detection (3D-PV-Locator style).

### 6.4 Fixture additions

`siteScene` per site (plot, footprint, roof polygon, usable zones, obstacles, local origin, model IDs), floor zones with demand share (C), 48-step daily profiles, camera bookmarks, neighbour configurations with shading multipliers (B).

## 7. Done criteria

Baseline-first rendering; whole-module placement constraints; drag ↔ numeric agreement; one revision across all tabs; daily/lifecycle consistency; immutable snapshots; exact-version handoff; Roof Plan fully usable without WebGL; Hi3D models load offline with manifest provenance; ≥30 FPS or automatic fallback.

## 8. Decisions for the team

1. Approve Hi3D point spending, and pick the tier (`quality` default vs `flash` for props).
2. Floor/Assets: P1 (recommended) or P0.
3. Roof Plan as an orthographic R3F camera (shares picking) or pure SVG (best fallback). Recommended: SVG, so it works without WebGL.
4. Who adds `siteScene` to the fixture: P01 or P03.
5. Licence for generated models: private vs CC BY 4.0.
