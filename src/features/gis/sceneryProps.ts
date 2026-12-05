/**
 * Hi3D scenery props (trees, palms, shrubs, cars, trucks) as shared geometry,
 * drawn with InstancedMesh so thousands of trees stay cheap.
 *
 * Each prop GLB is normalised offline: ground at y = 0, centred on x/z, real
 * size in metres; vehicles have their length along z. If a GLB cannot load,
 * a simple procedural stand-in is used so the scene never breaks.
 */
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import type { Placement, PropKind } from './scenery';

export const PROP_URLS: Record<PropKind, string> = {
  rainTree: '/models/scenery/rain-tree.glb',
  palm: '/models/scenery/oil-palm.glb',
  shrub: '/models/scenery/shrubs.glb',
  car: '/models/scenery/car.glb',
  truck: '/models/scenery/container-truck.glb',
  // Buildings: normalised to a 1 × 1 × 1 box, long side along x; scaled per footprint.
  bWarehouse: '/models/scenery/b-warehouse.glb',
  bTerrace: '/models/scenery/b-terrace.glb',
  bShophouse: '/models/scenery/b-shophouse.glb',
  bHouse: '/models/scenery/b-house.glb',
};

export interface PropParts {
  parts: { geometry: THREE.BufferGeometry; material: THREE.Material }[];
  fallback: boolean;
}

const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);

const VEGETATION = new Set<PropKind>(['rainTree', 'palm', 'shrub']);

/**
 * Simplified foliage has rough normals, so lit foliage turns near-black on its
 * shaded side. Lift it with its own texture as a soft emissive term.
 */
function foliage(src: THREE.Material): THREE.Material {
  const m = src as THREE.MeshStandardMaterial;
  if (!m.isMeshStandardMaterial) return src;
  const out = m.clone();
  out.side = THREE.DoubleSide;
  out.roughness = 0.9;
  out.metalness = 0;
  if (m.map) {
    out.emissiveMap = m.map;
    out.emissive = new THREE.Color('#ffffff');
    out.emissiveIntensity = 0.45;
  }
  return out;
}
const cache = new Map<PropKind, Promise<PropParts>>();

/** Plain roof colours for building models (typical Johor roofing: metal deck, clay tile). */
const BUILDING_ROOF: Partial<Record<PropKind, string>> = { bWarehouse: '#a7adb2', bTerrace: '#a85a3c', bShophouse: '#b8b2a6', bHouse: '#9c5236' };

/** Split a geometry into walls and upward-facing roof triangles (non-indexed). */
function splitRoof(g: THREE.BufferGeometry): [THREE.BufferGeometry, THREE.BufferGeometry | null] {
  const src = g.index ? g.toNonIndexed() : g;
  const pos = src.getAttribute('position');
  const names = Object.keys(src.attributes);
  const wallIdx: number[] = [];
  const roofIdx: number[] = [];
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  for (let t = 0; t < pos.count; t += 3) {
    a.fromBufferAttribute(pos, t);
    b.fromBufferAttribute(pos, t + 1);
    c.fromBufferAttribute(pos, t + 2);
    const n = b.sub(a).cross(c.sub(a)).normalize();
    (n.y > 0.6 ? roofIdx : wallIdx).push(t);
  }
  const pick = (tris: number[], keep: string[]) => {
    const out = new THREE.BufferGeometry();
    for (const name of keep) {
      const at = src.getAttribute(name);
      const arr = new Float32Array(tris.length * 3 * at.itemSize);
      let o = 0;
      for (const t of tris) for (let v = 0; v < 3; v++) for (let k = 0; k < at.itemSize; k++) arr[o++] = at.array[(t + v) * at.itemSize + k] as number;
      out.setAttribute(name, new THREE.BufferAttribute(arr, at.itemSize));
    }
    return out;
  };
  const roof = roofIdx.length ? pick(roofIdx, ['position', 'normal'].filter((n) => names.includes(n))) : null;
  return [pick(wallIdx, names), roof];
}

function fallbackProp(kind: PropKind): PropParts {
  const mat = (c: string) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.85 });
  const at = (g: THREE.BufferGeometry, y: number) => g.translate(0, y, 0);
  switch (kind) {
    case 'rainTree':
      return { fallback: true, parts: [{ geometry: at(new THREE.CylinderGeometry(0.35, 0.5, 4, 6), 2), material: mat('#6b5a45') }, { geometry: at(new THREE.SphereGeometry(5, 10, 6).scale(1, 0.55, 1), 6.5), material: mat('#5c8a3f') }] };
    case 'palm':
      return { fallback: true, parts: [{ geometry: at(new THREE.CylinderGeometry(0.3, 0.4, 7, 6), 3.5), material: mat('#5e5040') }, { geometry: at(new THREE.ConeGeometry(3.5, 2.5, 8), 7.8), material: mat('#4f7f3a') }] };
    case 'shrub':
      return { fallback: true, parts: [{ geometry: at(new THREE.SphereGeometry(1, 8, 6).scale(1.1, 0.7, 1.1), 0.6), material: mat('#4f8a3c') }] };
    case 'car':
      return { fallback: true, parts: [{ geometry: at(new THREE.BoxGeometry(1.8, 1.4, 4.5), 0.7), material: mat('#c3c7cc') }] };
    case 'bWarehouse':
    case 'bTerrace':
    case 'bShophouse':
    case 'bHouse': {
      const wall = kind === 'bWarehouse' ? '#d9dcdf' : kind === 'bShophouse' ? '#ece6d6' : '#efe7d4';
      const roof = kind === 'bWarehouse' ? '#9aa3ab' : kind === 'bShophouse' ? '#b9b6ae' : '#c0683f';
      return { fallback: true, parts: [{ geometry: at(new THREE.BoxGeometry(1, 0.75, 1), 0.375), material: mat(wall) }, { geometry: at(new THREE.ConeGeometry(0.72, 0.25, 4).rotateY(Math.PI / 4).scale(1.4, 1, 1.4), 0.875), material: mat(roof) }] };
    }
    case 'truck':
      return { fallback: true, parts: [{ geometry: at(new THREE.BoxGeometry(2.5, 3.9, 16.5), 1.95), material: mat('#3f6fb0') }] };
  }
}

export function loadProp(kind: PropKind): Promise<PropParts> {
  let p = cache.get(kind);
  if (!p) {
    p = loader
      .loadAsync(PROP_URLS[kind])
      .then((g) => {
        const parts: PropParts['parts'] = [];
        g.scene.updateMatrixWorld(true);
        g.scene.traverse((o) => {
          const m = o as THREE.Mesh;
          if (!m.isMesh) return;
          // Meshopt GLBs store quantised (normalised int) attributes with the scale in the node
          // transform: de-quantise to float before baking that transform in.
          const geometry = new THREE.BufferGeometry();
          for (const [name, a] of Object.entries(m.geometry.attributes)) {
            const out = new Float32Array(a.count * a.itemSize);
            const get = [a.getX, a.getY, a.getZ, a.getW];
            for (let i = 0; i < a.count; i++) for (let k = 0; k < a.itemSize; k++) out[i * a.itemSize + k] = get[k].call(a, i);
            geometry.setAttribute(name, new THREE.BufferAttribute(out, a.itemSize));
          }
          if (m.geometry.index) geometry.setIndex(m.geometry.index.clone());
          geometry.applyMatrix4(m.matrixWorld);
          const materials = Array.isArray(m.material) ? m.material : [m.material];
          if (BUILDING_ROOF[kind] && materials.length === 1) {
            // Image-to-3D only sees the façade: its generated roof texture is noise. Draw roof faces plain.
            const [walls, roof] = splitRoof(geometry);
            parts.push({ geometry: walls, material: materials[0] });
            if (roof) parts.push({ geometry: roof, material: new THREE.MeshStandardMaterial({ color: BUILDING_ROOF[kind], roughness: 0.85, metalness: kind === 'bWarehouse' ? 0.2 : 0 }) });
            return;
          }
          for (const material of materials) parts.push({ geometry, material: VEGETATION.has(kind) ? foliage(material) : material });
        });
        return parts.length ? { parts, fallback: false } : fallbackProp(kind);
      })
      .catch(() => fallbackProp(kind));
    cache.set(kind, p);
  }
  return p;
}

export async function loadProps(kinds: Iterable<PropKind>): Promise<Map<PropKind, PropParts>> {
  const list = [...new Set(kinds)];
  const loaded = await Promise.all(list.map(loadProp));
  return new Map(list.map((k, i) => [k, loaded[i]]));
}

/** One InstancedMesh per prop part; geometry/material are shared (userData.shared). */
export function instancedProps(placements: Placement[], props: Map<PropKind, PropParts>, y = 0, tint?: THREE.Color): THREE.Group {
  const group = new THREE.Group();
  const byKind = new Map<PropKind, Placement[]>();
  for (const p of placements) {
    const list = byKind.get(p.kind) ?? [];
    list.push(p);
    byKind.set(p.kind, list);
  }
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  const pos = new THREE.Vector3();
  const scl = new THREE.Vector3();
  for (const [kind, list] of byKind) {
    const prop = props.get(kind);
    if (!prop) continue;
    for (const part of prop.parts) {
      const inst = new THREE.InstancedMesh(part.geometry, part.material, list.length);
      list.forEach((p, i) => {
        q.setFromAxisAngle(up, p.rot);
        if (p.size) scl.set(p.size[0], p.size[1], p.size[2]);
        else scl.set(p.scale, p.scale, p.scale);
        m.compose(pos.set(p.x, y, p.z), q, scl);
        inst.setMatrixAt(i, m);
        if (tint) inst.setColorAt(i, tint);
      });
      inst.instanceMatrix.needsUpdate = true;
      inst.computeBoundingSphere();
      inst.userData.shared = true;
      group.add(inst);
    }
  }
  return group;
}

/** Dispose a group, leaving shared prop geometry/materials alone. */
export function disposeObject(g: THREE.Object3D) {
  g.traverse((o) => {
    if (o.userData.shared) {
      (o as THREE.InstancedMesh).dispose?.();
      return;
    }
    const m = o as THREE.Mesh;
    m.geometry?.dispose?.();
    const mats = Array.isArray(m.material) ? m.material : m.material ? [m.material] : [];
    for (const mat of mats) {
      (mat as THREE.MeshBasicMaterial).map?.dispose();
      mat.dispose();
    }
  });
}
