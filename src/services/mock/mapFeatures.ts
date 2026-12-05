/**
 * Site-level map features derived from the canonical fixture (`FEAT-*` are
 * SYNTHETIC site footprints/plots) and real geographic anchors/polygons for
 * regional aggregate context. No cadastral or official JS-SEZ boundary is implied.
 */
import type { CanonicalFixture } from '@/contracts/fixture';
import { fromLocalMetres, largestOuterRing, rectangleAround, ringAreaM2, type LonLat } from '@/domain/geometry/polygon';
import { JOHOR_INDUSTRIAL_PARKS, type GeoPolygon } from '@/features/gis/johorData';
import type { MapFeature } from '../contracts/ServiceAdapter';

const close = (ring: LonLat[]): LonLat[] => [...ring, ring[0]];

/** Local building axes (x east, z south) → lon/lat around a building origin. */
function localRect(origin: LonLat, x: number, z: number, w: number, d: number): LonLat[] {
  // z points south, so north offset = -z.
  return close(fromLocalMetres([[x, -z], [x + w, -z], [x + w, -(z + d)], [x, -(z + d)]], origin));
}

export function buildMapFeatures(fx: CanonicalFixture, includeRegional: boolean): MapFeature[] {
  const siteA = fx.sites.find((s) => s.id === 'SITE-A')!;
  const siteB = fx.sites.find((s) => s.id === 'SITE-B')!;
  const siteC = fx.sites.find((s) => s.id === 'SITE-C')!;
  const anchorA = siteA.location.value as LonLat;
  const anchorB = siteB.location.value as LonLat;
  const anchorC = siteC.location.value as LonLat;
  const g = fx.geometry;
  const gf = fx.geometryFuture;

  // Building A centred on the (estimated) park anchor — schematic placement.
  const buildingA = rectangleAround(anchorA, g.building.width, g.building.depth);
  const buildingC = rectangleAround(anchorC, g.building.width, g.building.depth);
  // Plot B 120 x 100 m centred on the community-reported marker.
  const plotW = gf.sitePlotRectXZ[2] - gf.sitePlotRectXZ[0];
  const plotD = gf.sitePlotRectXZ[3] - gf.sitePlotRectXZ[1];
  const plotB = rectangleAround(anchorB, plotW, plotD);
  // Proposed building B and neighbour use plot-local axes; plot NW corner = origin offset.
  const plotNW = fromLocalMetres([[-plotW / 2 - gf.sitePlotRectXZ[0], plotD / 2 + gf.sitePlotRectXZ[1]]], anchorB)[0];
  const buildingB = localRect(plotNW, 0, 0, gf.buildingWidthM, gf.buildingDepthM);
  const nb = gf.neighbourProposed;
  const neighbour = localRect(plotNW, nb.origin[0], nb.origin[2], nb.width, nb.depth);

  const features: MapFeature[] = [
    {
      id: 'FEAT-BUILDING-A',
      layer: 'existing-buildings',
      name: 'Kulai Precision Components (synthetic factory)',
      siteId: 'SITE-A',
      projectId: 'PROJ-A',
      mode: 'EXISTING',
      geometryStatus: 'SIMULATED',
      ring: buildingA,
      anchor: anchorA,
      areaM2: Math.round(ringAreaM2(buildingA)),
      heightM: g.building.height,
      sourceLabel: 'Synthetic 64 × 50 m footprint placed at estimated park centre — not the actual property',
      sourceDate: fx.asOf,
      planningStatus: 'Existing (synthetic)',
      props: { footprintId: 'GEOM-A', usableRoofM2: 1800, proposed: '200 kWp (P-LOAN draft)' },
    },
    {
      id: 'FEAT-PLOT-B',
      layer: 'development-plots',
      name: 'PLOT-B-DEMO-01 (simulated plot)',
      siteId: 'SITE-B',
      projectId: 'PROJ-B',
      mode: 'FUTURE',
      geometryStatus: 'SIMULATED',
      ring: plotB,
      anchor: anchorB,
      areaM2: Math.round(ringAreaM2(plotB)),
      heightM: null,
      sourceLabel: 'Synthetic 120 × 100 m plot — not the actual EBP9 plan or a cadastral parcel',
      sourceDate: fx.asOf,
      planningStatus: 'Planning (demo) — approval not verified',
      props: { plotId: 'PLOT-B-DEMO-01', stage: 'PLANNING' },
    },
    {
      id: 'FEAT-PROPOSED-B',
      layer: 'proposed-developments',
      name: 'Proposed factory B (draft)',
      siteId: 'SITE-B',
      projectId: 'PROJ-B',
      mode: 'FUTURE',
      geometryStatus: 'SIMULATED',
      ring: buildingB,
      anchor: anchorB,
      areaM2: Math.round(ringAreaM2(buildingB)),
      heightM: gf.heightM,
      sourceLabel: 'Draft geometry GEOM-B (80 × 60 × 12 m), assumed',
      sourceDate: fx.asOf,
      planningStatus: 'Draft — stage PLANNING, commissioning 2029 (simulated)',
      props: { plannedUse: 'Precision components manufacturing', estHeightM: gf.heightM },
    },
    {
      id: 'FEAT-NEIGHBOUR-B',
      layer: 'proposed-developments',
      name: 'Proposed adjacent tall building (scenario)',
      siteId: 'SITE-B',
      projectId: 'PROJ-B',
      mode: 'FUTURE',
      geometryStatus: 'SIMULATED',
      ring: neighbour,
      anchor: anchorB,
      areaM2: Math.round(ringAreaM2(neighbour)),
      heightM: nb.height,
      sourceLabel: 'Synthetic neighbour for shading-conflict scenario; no validated shading',
      sourceDate: fx.asOf,
      planningStatus: 'Hypothetical',
      props: { estHeightM: nb.height },
    },
    {
      id: 'FEAT-BUILDING-C',
      layer: 'existing-buildings',
      name: 'Kulai Precision (installed system, simulated)',
      siteId: 'SITE-C',
      projectId: 'PROJ-C',
      mode: 'EXISTING',
      geometryStatus: 'SIMULATED',
      ring: buildingC,
      anchor: anchorC,
      areaM2: Math.round(ringAreaM2(buildingC)),
      heightM: g.building.height,
      sourceLabel: 'Synthetic 64 × 50 m footprint placed at estimated park centre — simulated installed lifecycle',
      sourceDate: fx.asOf,
      planningStatus: 'Installed (simulated)',
      props: { footprintId: 'GEOM-A', usableRoofM2: 1800, installed: '200 kWp (C-ORIGINAL)' },
    },
  ];

  if (includeRegional) {
    const indahpuraPark = JOHOR_INDUSTRIAL_PARKS.find((p) => p.id === 'OSM-PARK-1073599516');
    const ibtecPark = JOHOR_INDUSTRIAL_PARKS.find((p) => p.id === 'OSM-PARK-1544740078');
    const byZone: Record<string, { anchor: LonLat; ring: LonLat[] }> = {
      'ZONE-KULAI': {
        anchor: indahpuraPark?.anchor ?? [103.60736, 1.63656],
        ring: indahpuraPark ? largestOuterRing(indahpuraPark.geometry as GeoPolygon) : rectangleAround([103.60736, 1.63656], 1200, 1200),
      },
      'ZONE-SEDENAK': {
        anchor: ibtecPark?.anchor ?? [103.40637, 1.69765],
        ring: ibtecPark ? largestOuterRing(ibtecPark.geometry as GeoPolygon) : rectangleAround([103.444806, 1.675083], 1500, 1500),
      },
    };
    const aggs = (fx.regionalAggregates as { zoneId: string; suppressed: boolean; assessed: number | null; feasible: number | null; synthetic: boolean }[]) ?? [];
    for (const a of aggs) {
      const geo = byZone[a.zoneId];
      if (!geo) continue;
      features.push({
        id: `AGG-${a.zoneId}`,
        layer: 'regional-aggregate',
        name: `${a.zoneId} aggregate (synthetic cohort)`,
        geometryStatus: 'SIMULATED',
        ring: geo.ring,
        anchor: geo.anchor,
        areaM2: null,
        heightM: null,
        sourceLabel: 'Aggregate-only synthetic demo cohort over mapped OSM park polygon; not IRDA figures',
        planningStatus: 'n/a',
        props: { assessed: a.suppressed ? null : a.assessed, feasible: a.suppressed ? null : a.feasible },
      });
    }
  }
  return features;
}
