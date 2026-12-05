/**
 * MapLibre custom layer: 3D vegetation for the whole view in the 3D
 * environment. Oil palms stand on OSM orchard/plantation polygons, trees on
 * OSM wood, park and grass, using Hi3D props. Rebuilt when the camera settles
 * (zoom ≥ SITE_MIN_ZOOM), within a radius of the view centre.
 *
 * The polygons are real OSM data; individual tree positions are generated.
 */
import * as THREE from 'three';
import type { CustomLayerInterface, Map as MLMap, MapGeoJSONFeature } from 'maplibre-gl';
import type { LonLat } from '@/domain/geometry/polygon';
import { pointInRings, roadVehicles, scatterVegetation, streetTrees, vegetationKind, type VegetationArea } from './scenery';
import { disposeObject, instancedProps, loadProps } from './sceneryProps';
import { buildingIndex, buildingPlacements, BUILDINGS_URL, decodeBuildings, inCoverage, type Building, type BuildingData } from './buildings';

/** Real footprints (Overture) loaded once per session. */
let buildingsPromise: Promise<{ data: BuildingData; list: Building[]; index: ReturnType<typeof buildingIndex> } | null> | null = null;
function loadBuildings() {
  buildingsPromise ??= fetch(BUILDINGS_URL)
    .then((r) => (r.ok ? (r.json() as Promise<BuildingData>) : null))
    .then((data) => {
      if (!data) return null;
      const list = decodeBuildings(data);
      return { data, list, index: buildingIndex(list) };
    })
    .catch(() => null);
  return buildingsPromise;
}
import { localToMercator, SITE_MIN_ZOOM } from './siteLayer';

export const ENV_LAYER_ID = 'ep-env-3d';
/** Half-size (m) of the square around the view centre that gets trees. */
const RADIUS_M = 900;
const MAX_TREES = 7000;

type Box = [number, number, number, number]; // west, south, east, north

function areasOf(features: MapGeoJSONFeature[], sourceLayer: string): VegetationArea[] {
  const out: VegetationArea[] = [];
  for (const f of features) {
    const kind = vegetationKind(sourceLayer, f.properties?.class, f.properties?.subclass);
    if (!kind) continue;
    const g = f.geometry;
    if (g.type === 'Polygon') out.push({ kind, rings: g.coordinates as LonLat[][] });
    else if (g.type === 'MultiPolygon') for (const poly of g.coordinates) out.push({ kind, rings: poly as LonLat[][] });
  }
  return out;
}

export class EnvLayer implements CustomLayerInterface {
  id = ENV_LAYER_ID;
  type = 'custom' as const;
  renderingMode = '3d' as const;
  private map: MLMap | null = null;
  private renderer: THREE.WebGLRenderer | null = null;
  private camera = new THREE.Camera();
  private scene = new THREE.Scene();
  private group = new THREE.Group();
  private transform = new THREE.Matrix4();
  private enabled = true;
  private avoid: Box[] = [];
  private timer: ReturnType<typeof setTimeout> | null = null;
  private version = 0;
  /** Trees currently drawn (for the UI/legend). */
  count = 0;
  onCount: ((n: number) => void) | null = null;
  /** True when the view centre is inside the real-footprint coverage (Hi3D buildings replace flat OSM extrusions). */
  onCoverage: ((covered: boolean) => void) | null = null;
  private covered = false;

  constructor() {
    this.scene.add(new THREE.HemisphereLight('#ffffff', '#8a948c', 1.7));
    const sun = new THREE.DirectionalLight('#fffaf0', 2.0);
    sun.position.set(-60, 120, 90);
    this.scene.add(sun, this.group);
  }

  private schedule = () => {
    if (this.timer) clearTimeout(this.timer);
    this.timer = setTimeout(() => void this.rebuild(), 250);
  };

  onAdd(map: MLMap, gl: WebGLRenderingContext | WebGL2RenderingContext) {
    this.map = map;
    this.renderer = new THREE.WebGLRenderer({ canvas: map.getCanvas(), context: gl, antialias: true });
    this.renderer.autoClear = false;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    map.on('moveend', this.schedule);
    map.on('sourcedata', this.onSource);
    this.schedule();
  }

  private onSource = (e: { sourceId?: string; isSourceLoaded?: boolean }) => {
    if (e.sourceId === 'osm3d' && e.isSourceLoaded) this.schedule();
  };

  onRemove() {
    if (this.timer) clearTimeout(this.timer);
    this.map?.off('moveend', this.schedule);
    this.map?.off('sourcedata', this.onSource);
    disposeObject(this.group);
    this.renderer?.dispose();
    this.renderer = null;
    this.map = null;
  }

  setEnabled(on: boolean) {
    if (this.enabled === on) return;
    this.enabled = on;
    this.map?.triggerRepaint();
    if (on) this.schedule();
  }

  /** Lon/lat boxes (factory yards) where no generated vegetation should stand. */
  setAvoid(boxes: Box[]) {
    this.avoid = boxes;
    this.schedule();
  }

  private clear() {
    this.scene.remove(this.group);
    disposeObject(this.group);
    this.group = new THREE.Group();
    this.scene.add(this.group);
    this.setCount(0);
  }

  private setCount(n: number) {
    if (n === this.count) return;
    this.count = n;
    this.onCount?.(n);
  }

  private async rebuild() {
    const map = this.map;
    const v = ++this.version;
    let ready = false;
    try {
      // The style can be swapped or the map removed while the debounce was pending.
      ready = !!map && !!map.style && !!map.getSource('osm3d');
    } catch {
      ready = false;
    }
    if (!map || !this.enabled || !ready || map.getZoom() < SITE_MIN_ZOOM) {
      if (map && map.getZoom() < SITE_MIN_ZOOM) this.clear();
      return;
    }
    const c = map.getCenter();
    const origin: LonLat = [c.lng, c.lat];
    const dLat = RADIUS_M / 110_574;
    const dLon = RADIUS_M / (111_320 * Math.cos((c.lat * Math.PI) / 180));
    const b = map.getBounds();
    const win = { west: Math.max(b.getWest(), c.lng - dLon), east: Math.min(b.getEast(), c.lng + dLon), south: Math.max(b.getSouth(), c.lat - dLat), north: Math.min(b.getNorth(), c.lat + dLat) };
    // A pitched view sees well past the bounds' near edge: widen to the full radius.
    if (map.getPitch() > 30) Object.assign(win, { west: c.lng - dLon, east: c.lng + dLon, south: c.lat - dLat, north: c.lat + dLat });
    let areas: VegetationArea[] = [];
    try {
      areas = [...areasOf(map.querySourceFeatures('osm3d', { sourceLayer: 'landcover' }), 'landcover'), ...areasOf(map.querySourceFeatures('osm3d', { sourceLayer: 'park' }), 'park')];
    } catch {
      return;
    }
    const avoidBoxes = this.avoid;
    // Not inside factory yards, and not inside OSM buildings.
    const buildings: LonLat[][][] = [];
    try {
      for (const f of map.querySourceFeatures('osm3d', { sourceLayer: 'building' })) {
        if (f.geometry.type === 'Polygon') buildings.push(f.geometry.coordinates as LonLat[][]);
        else if (f.geometry.type === 'MultiPolygon') for (const poly of f.geometry.coordinates) buildings.push(poly as LonLat[][]);
      }
    } catch {
      /* no building layer */
    }
    const avoidBase = (p: LonLat) => avoidBoxes.some(([w, s, e, n]) => p[0] >= w && p[0] <= e && p[1] >= s && p[1] <= n) || buildings.some((rings) => pointInRings(p, rings));
    const roads: { cls: string; line: LonLat[] }[] = [];
    try {
      for (const f of map.querySourceFeatures('osm3d', { sourceLayer: 'transportation' })) {
        const cls = String(f.properties?.class ?? '');
        if (f.properties?.brunnel === 'tunnel') continue;
        if (f.geometry.type === 'LineString') roads.push({ cls, line: f.geometry.coordinates as LonLat[] });
        else if (f.geometry.type === 'MultiLineString') for (const l of f.geometry.coordinates) roads.push({ cls, line: l as LonLat[] });
      }
    } catch {
      /* no roads */
    }
    // Generate widely, then keep the trees nearest the view centre (the cap must not fill from far away).
    const avoid = (p: LonLat) => avoidBase(p) || inBuilding(p);
    const bld = await loadBuildings();
    if (v !== this.version || !this.map) return;
    const covered = !!bld && inCoverage(bld.data, origin);
    if (covered !== this.covered) {
      this.covered = covered;
      this.onCoverage?.(covered);
    }
    const inBuilding = (p: LonLat) => !!bld && bld.index.contains(p, 1.5);
    const placements = [...scatterVegetation(areas, win, origin, { max: 60_000, avoid }), ...streetTrees(roads, win, origin, { max: 8000, avoid })]
      .sort((p, q) => p.x * p.x + p.z * p.z - (q.x * q.x + q.z * q.z))
      .slice(0, MAX_TREES);
    const vehicles = roadVehicles(roads, win, origin, { avoid })
      .sort((p, q) => p.x * p.x + p.z * p.z - (q.x * q.x + q.z * q.z))
      .slice(0, 400);
    placements.push(...vehicles);
    // Real footprints as Hi3D buildings (not inside the factories' own yards).
    if (bld) {
      const inYard = (p: LonLat) => avoidBoxes.some(([w, s2, e, n]) => p[0] >= w && p[0] <= e && p[1] >= s2 && p[1] <= n);
      placements.push(...buildingPlacements(bld.list, origin, { radiusM: 1500, max: 5000, avoid: inYard }));
    }
    const props = await loadProps(placements.map((p) => p.kind));
    if (v !== this.version || !this.map) return;
    this.scene.remove(this.group);
    disposeObject(this.group);
    this.group = instancedProps(placements, props);
    this.scene.add(this.group);
    this.transform = localToMercator(origin);
    this.setCount(placements.length);
    this.map.triggerRepaint();
  }

  render(_gl: WebGLRenderingContext | WebGL2RenderingContext, matrix: ArrayLike<number>) {
    const r = this.renderer;
    const map = this.map;
    if (!r || !map || !this.enabled || map.getZoom() < SITE_MIN_ZOOM || !this.count) return;
    this.camera.projectionMatrix = new THREE.Matrix4().fromArray(Array.from(matrix)).multiply(this.transform);
    r.resetState();
    r.render(this.scene, this.camera);
  }
}
