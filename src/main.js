import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { GLOBE, buildGlobe, buildNightDome, buildStars, buildMoon } from './globe.js';
import { SnowSystem } from './snow.js';
import { loadLogo } from './logo.js';
import './style.css';

const canvas = document.getElementById('scene');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;

const scene = new THREE.Scene();
scene.background = new THREE.Color('#05070f');

const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.55;

const camera = new THREE.PerspectiveCamera(
  38,
  window.innerWidth / window.innerHeight,
  0.1,
  100,
);
camera.position.set(0.4, 2.1, 4.8);

const controls = new OrbitControls(camera, canvas);
controls.target.set(0, 1.35, 0);
controls.enableDamping = true;
controls.dampingFactor = 0.06;
controls.enablePan = false;
controls.minDistance = 2.8;
controls.maxDistance = 12;
controls.maxPolarAngle = 1.45;
controls.autoRotate = true;
controls.autoRotateSpeed = 0.35;

scene.add(buildNightDome());
const stars = buildStars();
scene.add(stars);
scene.add(buildMoon());

const hemi = new THREE.HemisphereLight(0xbfd9ff, 0x24344f, 0.6);
scene.add(hemi);
scene.add(new THREE.AmbientLight(0x8899bb, 0.15));

const key = new THREE.DirectionalLight(0xfff1d6, 2.0);
key.position.set(3.5, 6, 2.5);
key.castShadow = true;
key.shadow.mapSize.set(2048, 2048);
key.shadow.camera.left = -4;
key.shadow.camera.right = 4;
key.shadow.camera.top = 4;
key.shadow.camera.bottom = -4;
key.shadow.camera.near = 1;
key.shadow.camera.far = 16;
key.shadow.bias = -0.0004;
scene.add(key);

const rim = new THREE.SpotLight(0x88bbff, 6, 20, Math.PI / 5, 0.5, 1.6);
rim.position.set(-5, 4, -4);
rim.target.position.set(0, 1.4, 0);
scene.add(rim, rim.target);

const shadowCatcher = new THREE.Mesh(
  new THREE.CircleGeometry(7, 48),
  new THREE.ShadowMaterial({ opacity: 0.4 }),
);
shadowCatcher.rotation.x = -Math.PI / 2;
shadowCatcher.position.y = 0.001;
shadowCatcher.receiveShadow = true;
scene.add(shadowCatcher);

const { group: globeGroup, innerGlow, bedGlow } = buildGlobe();
scene.add(globeGroup);

const snow = new SnowSystem();
scene.add(snow.points);

const VERSION = 'v3.0';
const badge = document.getElementById('version-badge');
badge.textContent = `${VERSION} · logo: loading…`;

loadLogo().then((logo) => {
  if (logo) scene.add(logo);
  badge.textContent = `${VERSION} · logo: ${logo ? 'loaded' : 'none (empty globe)'}`;
  console.log(
    `[snowglobe] ${VERSION} ready — ${logo ? 'logo rendered inside globe' : 'no logo found, globe is empty'}`,
  );
});



const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(
  new THREE.Vector2(window.innerWidth, window.innerHeight),
  0.18,
  0.5,
  0.9,
);
composer.addPass(bloom);
composer.addPass(new OutputPass());

let wobbleT = -1;

function shake() {
  snow.shake(1);
  wobbleT = 0;

  const btn = document.getElementById('shake-btn');
  btn.classList.remove('shaking');
  void btn.offsetWidth;
  btn.classList.add('shaking');
}

document.getElementById('shake-btn').addEventListener('click', shake);

window.addEventListener('keydown', (event) => {
  if (event.key === 's' || event.key === 'S') shake();
});

const rotateState = { dir: 0 };
function bindRotateButton(id, dir) {
  const el = document.getElementById(id);
  el.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    rotateState.dir = dir;
  });
  const stop = () => {
    if (rotateState.dir === dir) rotateState.dir = 0;
  };
  el.addEventListener('pointerup', stop);
  el.addEventListener('pointerleave', stop);
  el.addEventListener('pointercancel', stop);
}
bindRotateButton('rotate-left', -1);
bindRotateButton('rotate-right', 1);

const sensorBtn = document.getElementById('sensor-btn');
const isTouch =
  window.matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
const SHAKE_THRESHOLD = 22;
const SHAKE_COOLDOWN_MS = 1500;
let lastMotionShake = 0;

function onDeviceMotion(event) {
  const a = event.accelerationIncludingGravity ?? event.acceleration;
  if (!a || a.x == null || a.y == null || a.z == null) return;
  const mag = Math.sqrt(a.x * a.x + a.y * a.y + a.z * a.z);
  const now = performance.now();
  if (mag > SHAKE_THRESHOLD && now - lastMotionShake > SHAKE_COOLDOWN_MS) {
    lastMotionShake = now;
    shake();
  }
}

async function enableMotionSensor() {
  if (!('DeviceMotionEvent' in window)) {
    sensorBtn.textContent = 'Sensor nicht verfügbar';
    return;
  }
  if (typeof DeviceMotionEvent.requestPermission === 'function') {
    try {
      const res = await DeviceMotionEvent.requestPermission();
      if (res !== 'granted') {
        sensorBtn.textContent = 'Sensor verweigert';
        return;
      }
    } catch {
      sensorBtn.textContent = 'Sensor verweigert';
      return;
    }
  }
  window.addEventListener('devicemotion', onDeviceMotion);
  sensorBtn.textContent = '📱 Schütteln aktiv';
  console.info('[snowglobe] device motion shake enabled');
}

if (isTouch) {
  sensorBtn.hidden = false;
  sensorBtn.addEventListener('click', enableMotionSensor);
  if (
    'DeviceMotionEvent' in window &&
    typeof DeviceMotionEvent.requestPermission !== 'function'
  ) {
    const autoEnable = () => {
      enableMotionSensor();
      window.removeEventListener('pointerdown', autoEnable);
    };
    window.addEventListener('pointerdown', autoEnable);
  }
}

let downX = 0;
let downY = 0;
let downTime = 0;
canvas.addEventListener('pointerdown', (event) => {
  downX = event.clientX;
  downY = event.clientY;
  downTime = performance.now();
});
canvas.addEventListener('pointerup', (event) => {
  const moved = Math.hypot(event.clientX - downX, event.clientY - downY);
  if (moved < 7 && performance.now() - downTime < 450) shake();
});

const GLOBE_BOUND_R = 1.8;

function fitCamera() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  camera.aspect = w / h;
  camera.fov = camera.aspect >= 1 ? 38 : Math.min(62, 38 + (1 - camera.aspect) * 28);
  const halfV = THREE.MathUtils.degToRad(camera.fov / 2);
  const halfH = Math.atan(Math.tan(halfV) * camera.aspect);
  const dist = THREE.MathUtils.clamp(
    (GLOBE_BOUND_R / Math.sin(Math.min(halfV, halfH))) * 1.06,
    4.6,
    11,
  );
  const dir = camera.position.clone().sub(controls.target).normalize();
  camera.position.copy(controls.target).add(dir.multiplyScalar(dist));
  camera.updateProjectionMatrix();
}

function onResize() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  fitCamera();
  renderer.setSize(w, h);
  composer.setSize(w, h);
  bloom.setSize(w, h);
  snow.setViewport(h * renderer.getPixelRatio(), camera.fov);
}
window.addEventListener('resize', onResize);
onResize();

let lastT = performance.now();
let elapsed = 0;

function animate() {
  requestAnimationFrame(animate);
  const now = performance.now();
  const dt = Math.min((now - lastT) / 1000, 0.05);
  lastT = now;
  elapsed += dt;
  const t = elapsed;

  if (wobbleT >= 0) {
    wobbleT += dt;
    const k = Math.exp(-2.8 * wobbleT);
    globeGroup.rotation.z = 0.1 * k * Math.sin(wobbleT * 26);
    globeGroup.rotation.x = 0.05 * k * Math.sin(wobbleT * 31 + 1);
    if (k < 0.012) {
      wobbleT = -1;
      globeGroup.rotation.set(0, 0, 0);
    }
  }

  snow.update(dt, t);
  stars.material.uniforms.uTime.value = t;
  innerGlow.intensity = 3.5 + Math.sin(t * 1.6) * 0.5;
  bedGlow.intensity = 0.8 + Math.sin(t * 1.3 + 2) * 0.15;

  if (rotateState.dir !== 0) {
    controls.autoRotate = true;
    controls.autoRotateSpeed = 2.5 * rotateState.dir;
  } else {
    controls.autoRotate = wobbleT < 0;
    controls.autoRotateSpeed = 0.35;
  }
  controls.update();
  composer.render();
}
animate();

window.snowglobe = { shake, snow, VERSION, scene, camera, renderer, globeGroup, composer, bloom, controls };
