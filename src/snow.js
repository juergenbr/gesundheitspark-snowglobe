import * as THREE from 'three';
import { GLOBE } from './globe.js';

const COUNT = 2600;
const GRAVITY = 1.4;
const TERMINAL = 0.38;
const CONTAINER_R = GLOBE.radius * 0.96;
const RELEASE_SPREAD = 2.2;

export class SnowSystem {
  constructor() {
    this.count = COUNT;
    this.positions = new Float32Array(COUNT * 3);
    this.velocities = new Float32Array(COUNT * 3);
    this.scales = new Float32Array(COUNT);
    this.phases = new Float32Array(COUNT);
    this.speeds = new Float32Array(COUNT);
    this.settled = new Uint8Array(COUNT);
    this.delays = new Float32Array(COUNT).fill(-1);

    for (let i = 0; i < COUNT; i++) {
      this.spawnAtTop(i);
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute(
      'position',
      new THREE.BufferAttribute(this.positions, 3).setUsage(THREE.DynamicDrawUsage),
    );
    geometry.setAttribute('aScale', new THREE.BufferAttribute(this.scales, 1));
    geometry.setAttribute('aPhase', new THREE.BufferAttribute(this.phases, 1));

    this.material = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: {
        uTime: { value: 0 },
        uScale: { value: 500 },
      },
      vertexShader: /* glsl */ `
        attribute float aScale;
        attribute float aPhase;
        uniform float uTime;
        uniform float uScale;
        varying float vTwinkle;
        void main() {
          vTwinkle = 0.78 + 0.22 * sin(uTime * 2.2 + aPhase * 11.0);
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = aScale * uScale / max(0.1, -mv.z);
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: /* glsl */ `
        varying float vTwinkle;
        void main() {
          float d = length(gl_PointCoord - 0.5);
          float alpha = smoothstep(0.5, 0.12, d) * vTwinkle;
          if (alpha < 0.01) discard;
          gl_FragColor = vec4(0.96, 0.98, 1.0, alpha);
        }
      `,
    });

    this.points = new THREE.Points(geometry, this.material);
    this.points.frustumCulled = false;
  }

  spawnAtTop(i) {
    const r = Math.sqrt(Math.random()) * CONTAINER_R * 0.7;
    const theta = Math.random() * Math.PI * 2;
    this.positions[i * 3] = r * Math.cos(theta);
    this.positions[i * 3 + 1] =
      GLOBE.centerY + CONTAINER_R * (0.62 + Math.random() * 0.3);
    this.positions[i * 3 + 2] = r * Math.sin(theta);
    this.velocities[i * 3] = (Math.random() - 0.5) * 0.12;
    this.velocities[i * 3 + 1] = -(0.02 + Math.random() * 0.1);
    this.velocities[i * 3 + 2] = (Math.random() - 0.5) * 0.12;
    this.scales[i] = 0.016 + Math.random() * 0.034;
    this.phases[i] = Math.random() * Math.PI * 2;
    this.speeds[i] = 0.6 + Math.random() * 0.7;
    this.settled[i] = 0;
    this.delays[i] = -1;
  }

  shake() {
    for (let i = 0; i < this.count; i++) {
      this.delays[i] = Math.random() * RELEASE_SPREAD;
      if (!this.settled[i]) {
        const i3 = i * 3;
        this.velocities[i3] += (Math.random() - 0.5) * 0.3;
        this.velocities[i3 + 1] += Math.random() * 0.25;
        this.velocities[i3 + 2] += (Math.random() - 0.5) * 0.3;
      }
    }
  }

  update(dt, time) {
    this.material.uniforms.uTime.value = time;
    const { positions, velocities, speeds, settled, delays } = this;
    const bedY = GLOBE.bedY + 0.012;

    for (let i = 0; i < this.count; i++) {
      const i3 = i * 3;

      if (delays[i] >= 0) {
        delays[i] -= dt;
        if (settled[i] && delays[i] <= 0) this.spawnAtTop(i);
      }

      if (settled[i]) {
        if (delays[i] < 0 && i % 17 === 0 && Math.random() < dt * 0.8) {
          this.spawnAtTop(i);
        }
        continue;
      }

      let vx = velocities[i3];
      let vy = velocities[i3 + 1];
      let vz = velocities[i3 + 2];

      vy = Math.max(vy - GRAVITY * dt * speeds[i], -TERMINAL * speeds[i]);

      const phase = this.phases[i];
      const x = positions[i3] + (vx + Math.sin(time * 1.1 + phase) * 0.35) * dt;
      const z = positions[i3 + 2] + (vz + Math.cos(time * 0.9 + phase) * 0.28) * dt;
      const y = positions[i3 + 1] + vy * dt;

      const dx = x;
      const dy = y - GLOBE.centerY;
      const dz = z;
      const distSq = dx * dx + dy * dy + dz * dz;
      if (distSq > CONTAINER_R * CONTAINER_R) {
        const dist = Math.sqrt(distSq);
        const nx = dx / dist;
        const ny = dy / dist;
        const nz = dz / dist;
        positions[i3] = nx * CONTAINER_R;
        positions[i3 + 1] = GLOBE.centerY + ny * CONTAINER_R;
        positions[i3 + 2] = nz * CONTAINER_R;
        const dot = vx * nx + vy * ny + vz * nz;
        if (dot > 0) {
          vx -= dot * nx * 1.4;
          vy -= dot * ny * 1.4;
          vz -= dot * nz * 1.4;
        }
      } else {
        positions[i3] = x;
        positions[i3 + 1] = y;
        positions[i3 + 2] = z;
      }

      let px = positions[i3];
      let pz = positions[i3 + 2];
      const d = Math.hypot(px, pz);
      if (d > CONTAINER_R * 0.985) {
        px *= (CONTAINER_R * 0.985) / d;
        pz *= (CONTAINER_R * 0.985) / d;
        positions[i3] = px;
        positions[i3 + 2] = pz;
      }
      const dc = Math.min(d, CONTAINER_R * 0.985);
      const dome = 0.05 * Math.max(0, 1 - (dc / 1.26) ** 2);
      const sphereFloor =
        GLOBE.centerY -
        Math.sqrt(Math.max(CONTAINER_R * CONTAINER_R - dc * dc, 0));
      const floorY = Math.max(bedY + dome, sphereFloor) + 0.008;

      if (positions[i3 + 1] <= floorY) {
        positions[i3 + 1] = floorY;
        velocities[i3] = 0;
        velocities[i3 + 1] = 0;
        velocities[i3 + 2] = 0;
        settled[i] = 1;
      } else {
        velocities[i3] = vx;
        velocities[i3 + 1] = vy;
        velocities[i3 + 2] = vz;
      }
    }

    this.points.geometry.attributes.position.needsUpdate = true;
  }

  setViewport(heightPx, fovDeg) {
    const fovRad = (fovDeg * Math.PI) / 180;
    this.material.uniforms.uScale.value = heightPx / (2 * Math.tan(fovRad / 2));
  }
}
