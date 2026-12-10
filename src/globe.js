import * as THREE from 'three';

export const GLOBE = {
  radius: 1.5,
  centerY: 1.55,
  bedY: 0.78,
};

export function buildGlobe() {
  const group = new THREE.Group();

  const glass = new THREE.Mesh(
    new THREE.SphereGeometry(GLOBE.radius, 96, 96),
    new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      metalness: 0,
      roughness: 0.04,
      transmission: 1,
      thickness: 0.45,
      ior: 1.45,
      clearcoat: 1,
      clearcoatRoughness: 0.08,
      specularIntensity: 1,
      envMapIntensity: 1.25,
      attenuationColor: new THREE.Color('#e8f4ff'),
      attenuationDistance: 3.5,
      depthWrite: false,
    }),
  );
  glass.position.y = GLOBE.centerY;
  group.add(glass);

  const profile = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(1.2, 0.0),
    new THREE.Vector2(1.34, 0.1),
    new THREE.Vector2(1.5, 0.3),
    new THREE.Vector2(1.62, 0.5),
    new THREE.Vector2(1.65, 0.6),
    new THREE.Vector2(1.6, 0.68),
    new THREE.Vector2(1.48, 0.72),
    new THREE.Vector2(1.3, 0.68),
    new THREE.Vector2(0.0, 0.76),
  ];
  const base = new THREE.Mesh(
    new THREE.LatheGeometry(profile, 96),
    new THREE.MeshStandardMaterial({
      color: 0xb98a2f,
      metalness: 1.0,
      roughness: 0.28,
      envMapIntensity: 1.1,
    }),
  );
  base.castShadow = true;
  base.receiveShadow = true;
  group.add(base);

  const rim = new THREE.Mesh(
    new THREE.TorusGeometry(1.56, 0.035, 24, 96),
    new THREE.MeshStandardMaterial({
      color: 0xd9b45c,
      metalness: 1.0,
      roughness: 0.18,
      envMapIntensity: 1.4,
    }),
  );
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.66;
  group.add(rim);

  const bedRadius = Math.sqrt(
    GLOBE.radius ** 2 - (GLOBE.centerY - GLOBE.bedY) ** 2,
  );
  const snowBed = new THREE.Mesh(
    new THREE.CircleGeometry(bedRadius * 0.995, 64),
    new THREE.MeshStandardMaterial({
      color: 0xf4f8ff,
      roughness: 0.95,
      metalness: 0,
    }),
  );
  snowBed.rotation.x = -Math.PI / 2;
  snowBed.position.y = GLOBE.bedY;
  snowBed.receiveShadow = true;
  group.add(snowBed);

  const innerGlow = new THREE.PointLight(0xffe9c4, 4, 7, 2);
  innerGlow.position.set(0, GLOBE.centerY + 0.75, 0);
  group.add(innerGlow);

  const bedGlow = new THREE.PointLight(0xfff1d6, 0.8, 6, 2);
  bedGlow.position.set(0, GLOBE.bedY + 0.6, 0);
  group.add(bedGlow);

  return { group, glass, base, snowBed, innerGlow, bedGlow };
}

export function buildNightDome() {
  const uniforms = {
    topColor: { value: new THREE.Color('#16345e') },
    midColor: { value: new THREE.Color('#0b1c38') },
    bottomColor: { value: new THREE.Color('#04060d') },
  };
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(40, 32, 24),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms,
      vertexShader: /* glsl */ `
        varying vec3 vDir;
        void main() {
          vDir = position;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        varying vec3 vDir;
        uniform vec3 topColor;
        uniform vec3 midColor;
        uniform vec3 bottomColor;
        void main() {
          float h = normalize(vDir).y;
          vec3 color = h > 0.0
            ? mix(midColor, topColor, pow(h, 0.7))
            : mix(midColor, bottomColor, pow(-h, 0.8));
          gl_FragColor = vec4(color, 1.0);
        }
      `,
    }),
  );
  return dome;
}

export function buildStars(count = 420) {
  const positions = new Float32Array(count * 3);
  const phases = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    const r = 32 + Math.random() * 6;
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(Math.random() * 0.95);
    positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    positions[i * 3 + 1] = Math.abs(r * Math.cos(phi)) * 0.9 + 1;
    positions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
    phases[i] = Math.random() * Math.PI * 2;
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { uTime: { value: 0 } },
    vertexShader: /* glsl */ `
      attribute float aPhase;
      uniform float uTime;
      varying float vTwinkle;
      void main() {
        vTwinkle = 0.55 + 0.45 * sin(uTime * 1.4 + aPhase * 7.0);
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = (1.6 + 1.4 * sin(aPhase * 13.0)) * vTwinkle * (140.0 / -mv.z);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      varying float vTwinkle;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        float alpha = smoothstep(0.5, 0.05, d) * vTwinkle;
        gl_FragColor = vec4(0.85, 0.92, 1.0, alpha);
      }
    `,
  });
  const stars = new THREE.Points(geometry, material);
  return stars;
}

export function buildMoon() {
  const moon = new THREE.Mesh(
    new THREE.SphereGeometry(0.55, 32, 32),
    new THREE.MeshBasicMaterial({ color: 0xfdf6e3 }),
  );
  moon.position.set(-14, 13, -26);
  return moon;
}
