/**
 * Verified Johor geographic datasets:
 * - State & 10 districts: Department of Statistics Malaysia (DOSM) Open Data (CC BY 4.0)
 * - 22 Industrial parks / development areas: OpenStreetMap contributors (ODbL, landuse=industrial)
 *
 * Official JS-SEZ sub-flagship GeoJSON boundaries are not publicly distributed;
 * districts record transparent JS-SEZ corridor notes instead of fabricated polygons.
 */
import { centroid, geometryAreaM2, pointInRing, type LonLat } from '@/domain/geometry/polygon';
import boundariesJson from './data/johorBoundaries.json';
import parksJson from './data/johorIndustrialParks.json';

export type GeoPolygon =
  | { type: 'Polygon'; coordinates: LonLat[][] }
  | { type: 'MultiPolygon'; coordinates: LonLat[][][] };

export type Bbox4 = [number, number, number, number];

export interface JohorStateFeature {
  id: string;
  name: string;
  code: string;
  bbox: Bbox4;
  anchor: LonLat;
  geometry: GeoPolygon;
}

export interface JohorDistrictFeature {
  id: string;
  kind: 'district';
  name: string;
  code: string;
  bbox: Bbox4;
  anchor: LonLat;
  areaM2: number;
  jsSezNote: string | null;
  geometry: GeoPolygon;
  sourceName: string;
  sourceUrl: string;
  updatedAt: string;
}

export interface JohorIndustrialParkFeature {
  id: string;
  kind: 'park';
  osmRef: string;
  name: string;
  osmName: string;
  district: string;
  pilot: boolean;
  bbox: Bbox4;
  anchor: LonLat;
  areaM2: number;
  sourceUrl: string;
  sourceName: string;
  updatedAt: string;
  geometry: GeoPolygon;
}

export type JohorRegionFeature = JohorDistrictFeature | JohorIndustrialParkFeature;

export const BOUNDARY_SOURCE = boundariesJson.source;
export const PARK_SOURCE = parksJson.source;

export const JOHOR_STATE: JohorStateFeature = boundariesJson.state as JohorStateFeature;

export const JOHOR_DISTRICTS: JohorDistrictFeature[] = boundariesJson.districts.map((d) => ({
  ...d,
  kind: 'district' as const,
  bbox: d.bbox as Bbox4,
  anchor: d.anchor as LonLat,
  geometry: d.geometry as GeoPolygon,
  areaM2: Math.round(geometryAreaM2(d.geometry as GeoPolygon)),
  sourceName: BOUNDARY_SOURCE.name,
  sourceUrl: BOUNDARY_SOURCE.url,
  updatedAt: BOUNDARY_SOURCE.updatedAt,
}));

export const JOHOR_INDUSTRIAL_PARKS: JohorIndustrialParkFeature[] = parksJson.parks.map((p) => ({
  ...p,
  kind: 'park' as const,
  bbox: p.bbox as Bbox4,
  anchor: p.anchor as LonLat,
  geometry: p.geometry as GeoPolygon,
  areaM2: Math.round(geometryAreaM2(p.geometry as GeoPolygon)),
  sourceName: PARK_SOURCE.name,
  updatedAt: PARK_SOURCE.updatedAt,
}));

export function toStateGeoJSON() {
  return {
    type: 'FeatureCollection' as const,
    features: [
      {
        type: 'Feature' as const,
        id: JOHOR_STATE.id,
        properties: { id: JOHOR_STATE.id, name: JOHOR_STATE.name },
        geometry: JOHOR_STATE.geometry,
      },
    ],
  };
}

export function toDistrictsGeoJSON() {
  return {
    type: 'FeatureCollection' as const,
    features: JOHOR_DISTRICTS.map((d) => ({
      type: 'Feature' as const,
      id: d.id,
      properties: {
        id: d.id,
        name: d.name,
        code: d.code,
        kind: 'district',
      },
      geometry: d.geometry,
    })),
  };
}

export function toDistrictLabelsGeoJSON() {
  return {
    type: 'FeatureCollection' as const,
    features: JOHOR_DISTRICTS.map((d) => ({
      type: 'Feature' as const,
      properties: { id: d.id, name: d.name, code: d.code },
      geometry: { type: 'Point' as const, coordinates: d.anchor },
    })),
  };
}

export function toParksGeoJSON() {
  return {
    type: 'FeatureCollection' as const,
    features: JOHOR_INDUSTRIAL_PARKS.map((p) => ({
      type: 'Feature' as const,
      id: p.id,
      properties: {
        id: p.id,
        name: p.name,
        district: p.district,
        pilot: p.pilot,
        kind: 'park',
      },
      geometry: p.geometry,
    })),
  };
}

export function toParkLabelsGeoJSON() {
  return {
    type: 'FeatureCollection' as const,
    features: JOHOR_INDUSTRIAL_PARKS.map((p) => ({
      type: 'Feature' as const,
      properties: {
        id: p.id,
        name: p.name,
        pilot: p.pilot,
        sortKey: p.pilot ? 1 : 2,
      },
      geometry: { type: 'Point' as const, coordinates: p.anchor },
    })),
  };
}

export function findRegionById(id: string): JohorRegionFeature | null {
  return JOHOR_INDUSTRIAL_PARKS.find((p) => p.id === id) ?? JOHOR_DISTRICTS.find((d) => d.id === id) ?? null;
}

export interface ProjectBoundaryFeature {
  id: string;
  label: string;
  kind: 'park' | 'site';
  geometry: GeoPolygon;
}

const CANONICAL_PROJECT_PARK_ID: Record<string, string> = {
  'PROJ-A': 'OSM-PARK-1073599516',
  'PROJ-B': 'OSM-PARK-1544740078',
  'PROJ-C': 'OSM-PARK-1073599516',
};

function pointInGeoPolygon(pt: LonLat, geom: GeoPolygon): boolean {
  const polys = geom.type === 'Polygon' ? [geom.coordinates] : geom.coordinates;
  return polys.some((poly) => poly[0]?.length >= 3 && pointInRing(pt, poly[0]));
}

/**
 * Resolve the persistent boundary for an active account project using existing
 * verified OSM industrial parks or, for custom sites outside mapped parks, the
 * project's actual site polygon (never fabricates official boundaries).
 */
export function resolveProjectBoundary(
  projectId: string | null | undefined,
  opts?: { sitePolygon?: LonLat[] | null; anchor?: LonLat | null },
): ProjectBoundaryFeature | null {
  if (!projectId) return null;
  const canonicalParkId = CANONICAL_PROJECT_PARK_ID[projectId];
  if (canonicalParkId) {
    const park = JOHOR_INDUSTRIAL_PARKS.find((p) => p.id === canonicalParkId);
    if (park) return { id: park.id, label: park.name, kind: 'park', geometry: park.geometry };
  }

  const ring = opts?.sitePolygon && opts.sitePolygon.length >= 3 ? opts.sitePolygon : null;
  const anchor = opts?.anchor ?? (ring ? centroid(ring) : null);
  if (anchor) {
    const park = JOHOR_INDUSTRIAL_PARKS.find((p) => pointInGeoPolygon(anchor, p.geometry));
    if (park) return { id: park.id, label: park.name, kind: 'park', geometry: park.geometry };
  }

  if (ring) {
    const first = ring[0];
    const last = ring[ring.length - 1];
    const closed = first[0] === last[0] && first[1] === last[1] ? ring : [...ring, first];
    return {
      id: projectId,
      label: 'Project site boundary',
      kind: 'site',
      geometry: { type: 'Polygon', coordinates: [closed] },
    };
  }
  return null;
}
