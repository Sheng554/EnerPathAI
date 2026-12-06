/**
 * Pitch deck 3D viewer: shows the Hi3D factory (factory-a-v2.glb) slowly
 * turning in any element with [data-factory3d]. Bundled to
 * presentation/assets/factory-viewer.js with:
 *   npx esbuild presentation/src/factory-viewer.js --bundle --minify --format=iife --outfile=presentation/assets/factory-viewer.js
 * The model is loaded from the repo first, then from the live site, so the
 * deck works both when served from the repo and when opened as a file.
 */
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';

const SOURCES = [
  '../public/models/factory-a-v2.glb',
  'https://ener-path-ai.vercel.app/models/factory-a-v2.glb',
];

function mount(el) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.35;
  el.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 5000);
  scene.add(new THREE.HemisphereLight(0xfff4dd, 0x1a2a20, 1.8));
  scene.add(new THREE.AmbientLight(0xffffff, 0.6));
  const sun = new THREE.DirectionalLight(0xffe2a8, 3.2);
  sun.position.set(60, 160, 40);
  scene.add(sun);

  const pivot = new THREE.Group();
  scene.add(pivot);
  let radius = 50;

  function resize() {
    const w = el.clientWidth || 1;
    const h = el.clientHeight || 1;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  new ResizeObserver(resize).observe(el);
  resize();

  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const tryLoad = (i) => {
    if (i >= SOURCES.length) {
      el.classList.add('failed');
      return;
    }
    loader.load(
      SOURCES[i],
      (gltf) => {
        const model = gltf.scene;
        model.traverse((o) => { if (o.isMesh) o.material.side = THREE.DoubleSide; });
        const box = new THREE.Box3().setFromObject(model);
        const size = box.getSize(new THREE.Vector3());
        const center = box.getCenter(new THREE.Vector3());
        model.position.sub(center);
        pivot.add(model);
        radius = Math.max(size.x, size.y, size.z);
        camera.position.set(radius * 1.25, radius * 1.05, radius * 1.25);
        camera.lookAt(0, 0, 0);
        el.classList.add('loaded');
      },
      undefined,
      () => tryLoad(i + 1),
    );
  };
  tryLoad(0);

  const clock = new THREE.Clock();
  renderer.setAnimationLoop(() => {
    const slide = el.closest('.slide');
    if (slide && !slide.classList.contains('active')) return;
    pivot.rotation.y += clock.getDelta() * 0.18;
    renderer.render(scene, camera);
  });
}

document.querySelectorAll('[data-factory3d]').forEach(mount);
