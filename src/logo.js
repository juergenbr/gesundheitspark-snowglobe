import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { GLOBE } from './globe.js';

const CANDIDATES = ['models/logo.glb', 'models/logo.gltf'];
const TARGET_HEIGHT = 1.9;
const SPHERE_R = GLOBE.radius * 0.96;
const LOGO_OPACITY = 0.78;

function makeLoader() {
  const loader = new GLTFLoader();
  const draco = new DRACOLoader();
  draco.setDecoderPath(`${import.meta.env.BASE_URL}vendor/draco/gltf/`);
  loader.setDRACOLoader(draco);
  return loader;
}

function styleMaterial(material) {
  material.envMapIntensity = 1.2;
  if (material.emissiveIntensity !== undefined) material.emissiveIntensity = 0.22;
  material.transparent = true;
  material.opacity = LOGO_OPACITY;
  material.alphaTest = 0;
  material.depthWrite = true;
  material.side = THREE.DoubleSide;
  material.needsUpdate = true;
}

function mergeLogoMeshes(scene) {
  const meshes = [];
  scene.updateWorldMatrix(true, true);
  scene.traverse((child) => {
    if (child.isMesh) meshes.push(child);
  });
  if (meshes.length < 2) return null;

  const geometries = meshes.map((mesh) => {
    const geo = mesh.geometry.clone();
    geo.applyMatrix4(mesh.matrixWorld);
    return geo;
  });
  const materials = meshes.map((mesh) => {
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    mats.forEach(styleMaterial);
    return mats[0];
  });

  try {
    const merged = mergeGeometries(geometries, true);
    const mesh = new THREE.Mesh(merged, materials);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
  } catch {
    meshes.forEach((mesh) => styleMaterial(mesh.material));
    return null;
  }
}

export async function loadLogo() {
  const loader = makeLoader();
  let gltf = null;

  for (const path of CANDIDATES) {
    const url = `${import.meta.env.BASE_URL}${path}`;
    try {
      gltf = await loader.loadAsync(url);
      console.info(`[snowglobe] logo loaded from ${url}`);
      break;
    } catch (err) {
      console.info(`[snowglobe] no usable model at ${url}:`, err?.message ?? err);
    }
  }

  if (!gltf) {
    console.info(
      '[snowglobe] no logo found — the globe stays empty. ' +
        'Place the logo at public/models/logo.glb (or logo.gltf) and reload. ' +
        'If you serve a production build, re-run `npm run build` so public/ is copied into dist/.',
    );
    return null;
  }

  const model = new THREE.Group();
  const merged = mergeLogoMeshes(gltf.scene);
  if (merged) {
    model.add(merged);
  } else {
    gltf.scene.traverse((child) => {
      if (child.isMesh) {
        child.castShadow = true;
        child.receiveShadow = true;
        if (child.material) styleMaterial(child.material);
      }
    });
    model.add(gltf.scene);
  }

  const box = new THREE.Box3().setFromObject(model);
  const size = box.getSize(new THREE.Vector3());
  const center = box.getCenter(new THREE.Vector3());

  const baseY = GLOBE.bedY + 0.02;
  const fitsInSphere = (s) => {
    for (const cx of [box.min.x, box.max.x]) {
      for (const cy of [box.min.y, box.max.y]) {
        for (const cz of [box.min.z, box.max.z]) {
          const wx = (cx - center.x) * s;
          const wy = baseY + (cy - box.min.y) * s - GLOBE.centerY;
          const wz = (cz - center.z) * s;
          if (wx * wx + wy * wy + wz * wz > SPHERE_R * SPHERE_R) return false;
        }
      }
    }
    return true;
  };

  let scale = TARGET_HEIGHT / Math.max(size.y, 1e-6);
  while (!fitsInSphere(scale) && scale > 0.05) scale *= 0.95;

  model.scale.setScalar(scale);
  model.position.x = -center.x * scale;
  model.position.z = -center.z * scale;
  model.position.y = baseY - box.min.y * scale;

  const spot = new THREE.SpotLight(0xffffff, 14, 10, Math.PI / 4.5, 0.6, 1.8);
  spot.position.set(1.4, GLOBE.centerY + 1.8, 1.4);
  spot.target.position.set(0, GLOBE.bedY + (size.y * scale) / 2, 0);
  model.add(spot, spot.target);

  return model;
}
