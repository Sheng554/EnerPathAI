/**
 * MapLibre custom layer that places each factory's Hi3D model on the 3D map
 * and draws the roof design overlay (usable zone, modelled solar access,
 * panels, plant, dimensions) in three.js.
 *
 * Each site has a local frame in metres (x east, y up, z south) whose origin
 * is the north-west corner of the building footprint feature. The local →
 * Mercator transform is built in float64 per site and multiplied into the
 * projection matrix, so geometry stays precise at building scale.
 */
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import maplibregl, { type CustomLayerInterface, type Map as MLMap } from 'maplibre-gl';
import type { LonLat } from '@/domain/geometry/polygon';
import type { Rect } from '@/features/studio/layout';
import { accessColor, PARAPET_HEIGHT_M, PLANT_HEIGHT_M, type AccessGrid, type DimensionLine } from './siteDesign';
import type { Placement, Yard } from './scenery';
import { disposeObject, instancedProps, loadProps, propKey } from './sceneryProps';

export interface SiteDesignSpec {
  roofRect: Rect;
  roofY: number;
  grid: AccessGrid | null;
  panels: Rect[];
  obstacles: Rect[];
  dimensions: DimensionLine[];
  neighbour: { x0: number; z0: number; x1: number; z1: number; height: number } | null;
}

export interface SiteSpec {
  id: string;
  /** Local (0, 0) = north-west corner of the footprint. */
  origin: LonLat;
  width: number;
  depth: number;
  modelUrl: string | null;
  /** Where the model's own origin sits in the local frame. */
  modelOffset: [number, number];
  /** Factory A: the mesh roof is cut, so a procedural deck is drawn from cutHeight to roofY. */
  roofCap: { cutHeight: number; annex: Rect | null } | null;
  design: SiteDesignSpec | null;
  /** Illustrative yard, planting and vehicles around the building. */
  dressing: { yard: Yard; props: Placement[] } | null;
  dimmed: boolean;
}

export interface SiteLayerOptions {
  models: boolean;
  solarAccess: boolean;
  panels: boolean;
  dimensions: boolean;
  scenery: boolean;
}

export const SITE_LAYER_ID = 'ep-sites-3d';
/** Below this zoom (the whole multi-factory area in view) the map stays flat; above it everything is 3D. */
export const SITE_MIN_ZOOM = 12.5;

const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const modelCache = new Map<string, Promise<THREE.Group>>();
function loadModel(url: string): Promise<THREE.Group> {
  let p = modelCache.get(url);
  if (!p) {
    p = loader.loadAsync(url).then((g) => g.scene);
    modelCache.set(url, p);
    p.catch(() => modelCache.delete(url));
  }
  return p;
}

interface SiteEntry {
  spec: SiteSpec;
  scene: THREE.Scene;
  transform: THREE.Matrix4;
  model: THREE.Object3D | null;
  design: THREE.Group;
  dressing: THREE.Group;
  dressingKey: string;
}

export function localToMercator(origin: LonLat): THREE.Matrix4 {
  const mc = maplibregl.MercatorCoordinate.fromLngLat(origin, 0);
  const s = mc.meterInMercatorCoordinateUnits();
  // (x east, y up, z south) → (mercX + s·x, mercY + s·z, alt + s·y)
  return new THREE.Matrix4().makeTranslation(mc.x, mc.y, mc.z).scale(new THREE.Vector3(s, -s, s)).multiply(new THREE.Matrix4().makeRotationX(Math.PI / 2));
}

function box(x0: number, z0: number, x1: number, z1: number, y0: number, y1: number, mat: THREE.Material): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), mat);
  m.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  return m;
}

/** Flat text label lying on the roof, readable from above (north-up), like painted dimensions. */
function flatLabel(text: string, worldHeight: number): THREE.Mesh {
  const pad = 10;
  const font = '600 40px Inter, system-ui, sans-serif';
  const c = document.createElement('canvas');
  const ctx = c.getContext('2d')!;
  ctx.font = font;
  const w = Math.ceil(ctx.measureText(text).width) + pad * 2;
  c.width = w;
  c.height = 56;
  ctx.font = font;
  ctx.fillStyle = 'rgba(12,17,15,0.85)';
  ctx.beginPath();
  ctx.roundRect(0, 0, w, 56, 12);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, pad, 30);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry((worldHeight * w) / 56, worldHeight), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false }));
  mesh.rotation.x = -Math.PI / 2;
  mesh.renderOrder = 10;
  return mesh;
}

function heatTexture(g: AccessGrid): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = g.cols;
  c.height = g.rows;
  const ctx = c.getContext('2d')!;
  for (let r = 0; r < g.rows; r++) {
    for (let col = 0; col < g.cols; col++) {
      const v = g.values[r * g.cols + col];
      if (v <= 0) continue;
      ctx.fillStyle = accessColor(v);
      ctx.fillRect(col, r, 1, 1);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.NearestFilter;
  return tex;
}

function buildDesign(spec: SiteSpec, opt: SiteLayerOptions): THREE.Group {
  const group = new THREE.Group();
  const d = spec.design;
  const dim = spec.dimmed;

  // Factory A: procedural roof deck, parapet and annex cap over the cut mesh.
  if (spec.roofCap && d && opt.models) {
    const deck = new THREE.MeshStandardMaterial({ color: dim ? '#8f969b' : '#c9ced3', roughness: 0.8 });
    const trim = new THREE.MeshStandardMaterial({ color: dim ? '#5c6670' : '#2f5d9e', roughness: 0.6 });
    group.add(box(0, 0, spec.width, spec.depth, spec.roofCap.cutHeight, d.roofY, deck));
    const t = 0.25;
    const y0 = d.roofY;
    const y1 = d.roofY + PARAPET_HEIGHT_M;
    group.add(box(0, 0, spec.width, t, y0, y1, trim), box(0, spec.depth - t, spec.width, spec.depth, y0, y1, trim));
    group.add(box(0, 0, t, spec.depth, y0, y1, trim), box(spec.width - t, 0, spec.width, spec.depth, y0, y1, trim));
    if (spec.roofCap.annex) {
      const [ax0, az0, ax1, az1] = spec.roofCap.annex;
      group.add(box(ax0, az0, ax1, az1, spec.roofCap.cutHeight, d.roofY, new THREE.MeshStandardMaterial({ color: '#3a4048', roughness: 0.6 })));
    }
    const plant = new THREE.MeshStandardMaterial({ color: '#aab1b7', roughness: 0.5, metalness: 0.3 });
    for (const [x0, z0, x1, z1] of d.obstacles) group.add(box(x0, z0, x1, z1, d.roofY, d.roofY + PLANT_HEIGHT_M, plant));
  }
  if (!d || dim) return group;

  if (d.neighbour) {
    const n = d.neighbour;
    const ghost = new THREE.MeshStandardMaterial({ color: '#9aa3ab', transparent: true, opacity: 0.45, depthWrite: false });
    group.add(box(n.x0, n.z0, n.x1, n.z1, 0, n.height, ghost));
  }

  const [rx0, rz0, rx1, rz1] = d.roofRect;
  // Usable zone outline (always, when designing).
  const zone = new THREE.LineLoop(
    new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(rx0, d.roofY + 0.12, rz0), new THREE.Vector3(rx1, d.roofY + 0.12, rz0), new THREE.Vector3(rx1, d.roofY + 0.12, rz1), new THREE.Vector3(rx0, d.roofY + 0.12, rz1)]),
    new THREE.LineBasicMaterial({ color: '#f59e0b' }),
  );
  group.add(zone);

  if (opt.solarAccess && d.grid) {
    const g = d.grid;
    const plane = new THREE.Mesh(
      new THREE.PlaneGeometry(g.cols * g.cellM, g.rows * g.cellM),
      new THREE.MeshBasicMaterial({ map: heatTexture(g), transparent: true, opacity: 0.85, depthWrite: false, side: THREE.DoubleSide }),
    );
    plane.rotation.x = -Math.PI / 2;
    plane.position.set(g.x0 + (g.cols * g.cellM) / 2, d.roofY + 0.08, g.z0 + (g.rows * g.cellM) / 2);
    group.add(plane);
  }

  if (opt.panels && d.panels.length) {
    const [px0, pz0, px1, pz1] = d.panels[0];
    const geom = new THREE.BoxGeometry(px1 - px0, 0.06, pz1 - pz0);
    const mat = new THREE.MeshStandardMaterial({ color: '#16264a', roughness: 0.35, metalness: 0.4, emissive: '#0b1a3a', emissiveIntensity: 0.25 });
    const inst = new THREE.InstancedMesh(geom, mat, d.panels.length);
    const m = new THREE.Matrix4();
    d.panels.forEach(([x0, z0, x1, z1], i) => {
      m.makeTranslation((x0 + x1) / 2, d.roofY + 0.3, (z0 + z1) / 2);
      inst.setMatrixAt(i, m);
    });
    group.add(inst);
  }

  if (opt.dimensions) {
    const lineMat = new THREE.LineBasicMaterial({ color: '#ffffff' });
    for (const ln of d.dimensions) {
      const y = ln.kind === 'building' ? d.roofY + PARAPET_HEIGHT_M + 0.4 : d.roofY + 0.4;
      const a = new THREE.Vector3(ln.a[0], y, ln.a[1]);
      const b = new THREE.Vector3(ln.b[0], y, ln.b[1]);
      group.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([a, b]), lineMat));
      const label = flatLabel(ln.label, 3.6);
      const mid = a.clone().add(b).multiplyScalar(0.5);
      // Vertical edges (along z): turn the label to run along the edge.
      if (Math.abs(ln.b[1] - ln.a[1]) > Math.abs(ln.b[0] - ln.a[0])) label.rotation.z = Math.PI / 2;
      label.position.set(mid.x, y + 0.05, mid.z);
      group.add(label);
    }
  }
  return group;
}

const disposeGroup = disposeObject;

/** Flat ground plane (x0..x1, z0..z1) slightly above the basemap. */
function groundPlane(r: Rect, y: number, color: string, order: number): THREE.Mesh {
  const [x0, z0, x1, z1] = r;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, z1 - z0), new THREE.MeshStandardMaterial({ color, roughness: 0.95, polygonOffset: true, polygonOffsetFactor: -order, polygonOffsetUnits: -order }));
  m.rotation.x = -Math.PI / 2;
  m.position.set((x0 + x1) / 2, y, (z0 + z1) / 2);
  m.renderOrder = order;
  return m;
}

/** Yard surface, parking strip with bay lines, then instanced Hi3D props. */
function buildDressing(d: NonNullable<SiteSpec['dressing']>, props: Awaited<ReturnType<typeof loadProps>>): THREE.Group {
  const g = new THREE.Group();
  const [x0, z0, x1, z1] = d.yard.rect;
  g.add(groundPlane([x0, z0, x1, z1], 0.02, '#cfd1cc', 1));
  // Grass verge just inside the yard edge (planting strip).
  const v = 4;
  for (const r of [[x0, z0, x1, z0 + v], [x0, z1 - v, x1, z1], [x0, z0 + v, x0 + v, z1 - v], [x1 - v, z0 + v, x1, z1 - v]] as Rect[]) g.add(groundPlane(r, 0.04, '#9cc47e', 2));
  const [gx0, gz0, gx1, gz1] = d.yard.gate;
  g.add(groundPlane([gx0, gz0, gx1, gz1], 0.06, '#b9bcb7', 3));
  if (d.yard.parking) {
    const [px0, pz0, px1, pz1] = d.yard.parking;
    g.add(groundPlane(d.yard.parking, 0.06, '#6f7479', 3));
    const along = px1 - px0 > pz1 - pz0;
    const pts: THREE.Vector3[] = [];
    if (along) for (let x = px0; x <= px1 + 0.01; x += 2.6) pts.push(new THREE.Vector3(x, 0.09, pz0 + 0.3), new THREE.Vector3(x, 0.09, pz1 - 0.3));
    else for (let z = pz0; z <= pz1 + 0.01; z += 2.6) pts.push(new THREE.Vector3(px0 + 0.3, 0.09, z), new THREE.Vector3(px1 - 0.3, 0.09, z));
    g.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: '#f4f4f0' })));
  }
  g.add(instancedProps(d.props.map((p) => ({ ...p, hi: true })), props, 0.05));
  return g;
}

export class SiteLayer implements CustomLayerInterface {
  id = SITE_LAYER_ID;
  type = 'custom' as const;
  renderingMode = '3d' as const;
  private map: MLMap | null = null;
  private renderer: THREE.WebGLRenderer | null = null;
  private camera = new THREE.Camera();
  private sites = new Map<string, SiteEntry>();
  private specs: SiteSpec[] = [];
  private options: SiteLayerOptions = { models: true, solarAccess: true, panels: true, dimensions: true, scenery: true };
  /** Called when a model fails to load, so the UI can say so. */
  onModelError: ((id: string) => void) | null = null;

  onAdd(map: MLMap, gl: WebGLRenderingContext | WebGL2RenderingContext) {
    this.map = map;
    this.renderer = new THREE.WebGLRenderer({ canvas: map.getCanvas(), context: gl, antialias: true });
    this.renderer.autoClear = false;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.rebuild();
  }

  onRemove() {
    for (const e of this.sites.values()) {
      disposeGroup(e.design);
      disposeGroup(e.dressing);
    }
    this.sites.clear();
    this.renderer?.dispose();
    this.renderer = null;
    this.map = null;
  }

  update(specs: SiteSpec[], options: SiteLayerOptions) {
    this.specs = specs;
    this.options = options;
    if (this.map) this.rebuild();
  }

  private rebuild() {
    const keep = new Set(this.specs.map((s) => s.id));
    for (const [id, e] of this.sites) {
      if (!keep.has(id)) {
        disposeGroup(e.design);
        disposeGroup(e.dressing);
        this.sites.delete(id);
      }
    }
    for (const spec of this.specs) {
      let e = this.sites.get(spec.id);
      if (!e) {
        const scene = new THREE.Scene();
        scene.add(new THREE.HemisphereLight('#ffffff', '#8a948c', 1.6));
        const sun = new THREE.DirectionalLight('#ffffff', 2.2);
        sun.position.set(-60, 120, 90);
        scene.add(sun);
        e = { spec, scene, transform: localToMercator(spec.origin), model: null, design: new THREE.Group(), dressing: new THREE.Group(), dressingKey: '' };
        scene.add(e.dressing);
        this.sites.set(spec.id, e);
      }
      const prevUrl = e.spec.modelUrl;
      e.spec = spec;
      e.transform = localToMercator(spec.origin);
      e.scene.remove(e.design);
      disposeGroup(e.design);
      e.design = buildDesign(spec, this.options);
      e.scene.add(e.design);
      if (spec.modelUrl && (!e.model || prevUrl !== spec.modelUrl)) this.attachModel(e, spec.modelUrl);
      this.syncDressing(e);
      if (e.model) {
        e.model.visible = this.options.models;
        e.model.position.set(spec.modelOffset[0], 0, spec.modelOffset[1]);
      }
    }
    this.map?.triggerRepaint();
  }

  /** Build the (async-loaded) dressing once per distinct layout; toggle with the scenery option. */
  private syncDressing(e: SiteEntry) {
    const d = e.spec.dressing;
    e.dressing.visible = this.options.scenery && !!d;
    const key = d ? JSON.stringify([d.yard, d.props.length, d.props[0]]) : '';
    if (!d || key === e.dressingKey) return;
    e.dressingKey = key;
    void loadProps(d.props.map((p) => propKey({ ...p, hi: true }))).then((props) => {
      if (this.sites.get(e.spec.id) !== e || e.dressingKey !== key) return;
      e.scene.remove(e.dressing);
      disposeGroup(e.dressing);
      e.dressing = buildDressing(d, props);
      e.dressing.visible = this.options.scenery;
      e.scene.add(e.dressing);
      this.map?.triggerRepaint();
    });
  }

  private attachModel(e: SiteEntry, url: string) {
    loadModel(url)
      .then((src) => {
        if (this.sites.get(e.spec.id) !== e || e.spec.modelUrl !== url) return;
        if (e.model) e.scene.remove(e.model);
        e.model = src.clone(true);
        e.model.position.set(e.spec.modelOffset[0], 0, e.spec.modelOffset[1]);
        e.model.visible = this.options.models;
        e.scene.add(e.model);
        this.map?.triggerRepaint();
      })
      .catch(() => this.onModelError?.(e.spec.id));
  }

  render(_gl: WebGLRenderingContext | WebGL2RenderingContext, matrix: ArrayLike<number>) {
    const r = this.renderer;
    const map = this.map;
    if (!r || !map || map.getZoom() < SITE_MIN_ZOOM) return;
    const proj = new THREE.Matrix4().fromArray(Array.from(matrix));
    for (const e of this.sites.values()) {
      if (!this.options.models && !e.spec.design && !(this.options.scenery && e.spec.dressing)) continue;
      this.camera.projectionMatrix = proj.clone().multiply(e.transform);
      r.resetState();
      r.render(e.scene, this.camera);
    }
  }
}
