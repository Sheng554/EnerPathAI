/**
 * Lightweight geometry utilities for map site selection (FR-006).
 * Coordinates are always [longitude, latitude]. Areas use a local
 * equirectangular projection about the ring centroid — adequate for
 * site-scale (<5 km) approximate areas, NOT certified roof or land area.
 */
export type LonLat = [number, number];

const EARTH_RADIUS_M = 6_371_008.8;
const toRad = (d: number) => (d * Math.PI) / 180;

/** Remove a duplicated closing vertex if present. */
export function openRing(ring: LonLat[]): LonLat[] {
  if (ring.length > 1) {
    const a = ring[0];
    const b = ring[ring.length - 1];
    if (a[0] === b[0] && a[1] === b[1]) return ring.slice(0, -1);
  }
  return ring;
}

export function centroid(points: LonLat[]): LonLat {
  const pts = openRing(points);
  const n = pts.length || 1;
  return [pts.reduce((s, p) => s + p[0], 0) / n, pts.reduce((s, p) => s + p[1], 0) / n];
}

/** Project lon/lat to local metres (x east, y north) around an origin. */
export function toLocalMetres(points: LonLat[], origin?: LonLat): [number, number][] {
  const o = origin ?? centroid(points);
  const cosLat = Math.cos(toRad(o[1]));
  return points.map(([lon, lat]) => [
    toRad(lon - o[0]) * EARTH_RADIUS_M * cosLat,
    toRad(lat - o[1]) * EARTH_RADIUS_M,
  ]);
}

/** Inverse of toLocalMetres. */
export function fromLocalMetres(points: [number, number][], origin: LonLat): LonLat[] {
  const cosLat = Math.cos(toRad(origin[1]));
  return points.map(([x, y]) => [
    origin[0] + (x / (EARTH_RADIUS_M * cosLat)) * (180 / Math.PI),
    origin[1] + (y / EARTH_RADIUS_M) * (180 / Math.PI),
  ]);
}

/** Approximate planar area in m² (absolute shoelace in local metres). */
export function ringAreaM2(ring: LonLat[]): number {
  const pts = toLocalMetres(openRing(ring));
  let sum = 0;
  for (let i = 0; i < pts.length; i++) {
    const [x1, y1] = pts[i];
    const [x2, y2] = pts[(i + 1) % pts.length];
    sum += x1 * y2 - x2 * y1;
  }
  return Math.abs(sum) / 2;
}

/** Approximate planar area of a GeoJSON Polygon coordinate array (outer minus holes). */
export function polygonAreaM2(rings: LonLat[][]): number {
  if (!rings.length) return 0;
  const outer = ringAreaM2(rings[0]);
  let holes = 0;
  for (let i = 1; i < rings.length; i++) holes += ringAreaM2(rings[i]);
  return Math.max(0, outer - holes);
}

/** Approximate planar area of a GeoJSON Polygon or MultiPolygon in m². */
export function geometryAreaM2(
  geom: { type: 'Polygon'; coordinates: LonLat[][] } | { type: 'MultiPolygon'; coordinates: LonLat[][][] },
): number {
  if (geom.type === 'Polygon') return polygonAreaM2(geom.coordinates);
  return geom.coordinates.reduce((sum, poly) => sum + polygonAreaM2(poly), 0);
}

/** Return the closed outer ring with the largest approximate area. */
export function largestOuterRing(
  geom: { type: 'Polygon'; coordinates: LonLat[][] } | { type: 'MultiPolygon'; coordinates: LonLat[][][] },
): LonLat[] {
  const polys = geom.type === 'Polygon' ? [geom.coordinates] : geom.coordinates;
  let best: LonLat[] = [];
  let bestArea = -1;
  for (const poly of polys) {
    const outer = poly[0];
    if (!outer?.length) continue;
    const area = ringAreaM2(outer);
    if (area > bestArea) {
      bestArea = area;
      best = outer;
    }
  }
  if (!best.length) return [];
  const first = best[0];
  const last = best[best.length - 1];
  return first[0] === last[0] && first[1] === last[1] ? best : [...best, first];
}

/** Approximate anchor [lon, lat] for a Polygon or MultiPolygon. */
export function geometryAnchor(
  geom: { type: 'Polygon'; coordinates: LonLat[][] } | { type: 'MultiPolygon'; coordinates: LonLat[][][] },
): LonLat {
  const ring = largestOuterRing(geom);
  return ring.length ? centroid(ring) : [0, 0];
}

/** Ray-casting point-in-ring test for [lon, lat]. */
export function pointInRing(pt: LonLat, ring: LonLat[]): boolean {
  const [x, y] = pt;
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    const intersect = yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi || 1e-12) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

/**
 * When a vector tile groups disjoint footprints into a MultiPolygon, isolate
 * the single polygon containing the clicked point (or closest centroid fallback)
 * so unrelated buildings never highlight or inflate footprint area.
 */
export function pickClickedPolygon(
  geom: { type: 'Polygon'; coordinates: LonLat[][] } | { type: 'MultiPolygon'; coordinates: LonLat[][][] },
  clickPt: LonLat,
): { type: 'Polygon'; coordinates: LonLat[][] } {
  if (geom.type === 'Polygon') return geom;
  const polys = geom.coordinates;
  for (const poly of polys) {
    if (!poly[0]?.length) continue;
    if (pointInRing(clickPt, poly[0])) {
      const inHole = poly.slice(1).some((hole) => pointInRing(clickPt, hole));
      if (!inHole) return { type: 'Polygon', coordinates: poly };
    }
  }
  let best = polys[0] ?? [];
  let bestDist = Infinity;
  for (const poly of polys) {
    if (!poly[0]?.length) continue;
    const c = centroid(poly[0]);
    const d = (c[0] - clickPt[0]) ** 2 + (c[1] - clickPt[1]) ** 2;
    if (d < bestDist) {
      bestDist = d;
      best = poly;
    }
  }
  return { type: 'Polygon', coordinates: best };
}

/** Compute [minLon, minLat, maxLon, maxLat] across one or more LonLat rings. */
export function ringsBbox(rings: LonLat[][]): [number, number, number, number] | null {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  let count = 0;
  for (const ring of rings) {
    for (const [x, y] of ring) {
      if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
      count++;
      if (x < minX) minX = x;
      if (y < minY) minY = y;
      if (x > maxX) maxX = x;
      if (y > maxY) maxY = y;
    }
  }
  return count > 0 ? [minX, minY, maxX, maxY] : null;
}

function orient(a: number[], b: number[], c: number[]): number {
  const v = (b[1] - a[1]) * (c[0] - b[0]) - (b[0] - a[0]) * (c[1] - b[1]);
  if (Math.abs(v) < 1e-9) return 0;
  return v > 0 ? 1 : 2;
}

function onSegment(a: number[], b: number[], c: number[]): boolean {
  return (
    Math.min(a[0], c[0]) <= b[0] &&
    b[0] <= Math.max(a[0], c[0]) &&
    Math.min(a[1], c[1]) <= b[1] &&
    b[1] <= Math.max(a[1], c[1])
  );
}

export function segmentsIntersect(p1: number[], q1: number[], p2: number[], q2: number[]): boolean {
  const o1 = orient(p1, q1, p2);
  const o2 = orient(p1, q1, q2);
  const o3 = orient(p2, q2, p1);
  const o4 = orient(p2, q2, q1);
  if (o1 !== o2 && o3 !== o4) return true;
  if (o1 === 0 && onSegment(p1, p2, q1)) return true;
  if (o2 === 0 && onSegment(p1, q2, q1)) return true;
  if (o3 === 0 && onSegment(p2, p1, q2)) return true;
  if (o4 === 0 && onSegment(p2, q1, q2)) return true;
  return false;
}

/** True when any two non-adjacent edges of the ring cross or touch. */
export function isSelfIntersecting(ring: LonLat[]): boolean {
  const pts = toLocalMetres(openRing(ring));
  const n = pts.length;
  for (let i = 0; i < n; i++) {
    const a1 = pts[i];
    const a2 = pts[(i + 1) % n];
    for (let j = i + 1; j < n; j++) {
      // Adjacent edges share a vertex, including the closing pair.
      if ((i + 1) % n === j || (j + 1) % n === i) continue;
      if (segmentsIntersect(a1, a2, pts[j], pts[(j + 1) % n])) return true;
    }
  }
  return false;
}

export type PolygonInvalidReason =
  | 'TOO_FEW_POINTS'
  | 'SELF_INTERSECTING'
  | 'ZERO_AREA'
  | 'INVALID_COORDINATE'
  | 'TOO_LARGE';

export type PolygonValidation =
  | { valid: true; areaM2: number }
  | { valid: false; reason: PolygonInvalidReason; message: string };

/** Maximum polygon area accepted for a single site selection (25 km²). */
export const MAX_SITE_AREA_M2 = 25_000_000;

export function validatePolygon(ring: LonLat[]): PolygonValidation {
  const pts = openRing(ring);
  const badCoordinate = pts.some(
    ([lon, lat]) => !Number.isFinite(lon) || !Number.isFinite(lat) || Math.abs(lat) > 90 || Math.abs(lon) > 180,
  );
  if (badCoordinate) {
    return { valid: false, reason: 'INVALID_COORDINATE', message: 'A vertex is outside valid longitude/latitude bounds.' };
  }
  const unique = new Set(pts.map((p) => p.join(',')));
  if (unique.size < 3) {
    return { valid: false, reason: 'TOO_FEW_POINTS', message: 'Draw at least three distinct points.' };
  }
  if (isSelfIntersecting(pts)) {
    return { valid: false, reason: 'SELF_INTERSECTING', message: 'Edges cross each other. Redraw without overlapping lines.' };
  }
  const areaM2 = ringAreaM2(pts);
  if (areaM2 < 1) return { valid: false, reason: 'ZERO_AREA', message: 'Polygon has no measurable area.' };
  if (areaM2 > MAX_SITE_AREA_M2) {
    return { valid: false, reason: 'TOO_LARGE', message: 'Polygon exceeds 25 km². Select a single site or plot.' };
  }
  return { valid: true, areaM2 };
}

/**
 * Axis-aligned schematic rectangle of width (east-west) x depth (north-south)
 * metres centred on an anchor. Used for synthetic footprints only.
 */
export function rectangleAround(anchor: LonLat, widthM: number, depthM: number): LonLat[] {
  const hw = widthM / 2;
  const hd = depthM / 2;
  const ring = fromLocalMetres(
    [
      [-hw, -hd],
      [hw, -hd],
      [hw, hd],
      [-hw, hd],
    ],
    anchor,
  );
  return [...ring, ring[0]];
}
