import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { GLOBE } from './globe.js';

const LOGO_URL = `${import.meta.env.BASE_URL}models/logo.glb`;
const TARGET_HEIGHT = 0.95;

export async function loadLogo() {
  let gltf;
  try {
    gltf = await new GLTFLoader().loadAsync(LOGO_URL);
  } catch {
    console.info(
      `[snowglobe] No logo model at ${LOGO_URL} — the globe stays empty. ` +
        'Export your logo as GLB and place it at public/models/logo.glb.',
    );
    return null;
  }

  const model = gltf.scene;
  const box = new THREE.Box3().setFromObject(model);
  const size = box.getSize(new THREE.Vector3());
  const center = box.getCenter(new THREE.Vector3());

  const scale = TARGET_HEIGHT / Math.max(size.y, 1e-6);
  model.scale.setScalar(scale);
  model.position.x = -center.x * scale;
  model.position.z = -center.z * scale;
  model.position.y = GLOBE.bedY + 0.02 - box.min.y * scale;

  model.traverse((child) => {
    if (child.isMesh) {
      child.castShadow = true;
      child.receiveShadow = true;
    }
  });

  return model;
}
