import * as THREE from 'three';

export type DeepSpaceOptions = {
  reducedMotion?: boolean;
};

export type DeepSpaceController = {
  dispose: () => void;
};

const SKY_VERTEX = /* glsl */ `
  varying vec3 vDirection;
  void main() {
    vDirection = position;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const SKY_FRAGMENT = /* glsl */ `
  precision highp float;
  varying vec3 vDirection;

  float hash(vec3 p) {
    p = fract(p * 0.3183099 + vec3(0.11, 0.17, 0.23));
    p *= 17.0;
    return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
  }

  float noise(vec3 x) {
    vec3 i = floor(x);
    vec3 f = fract(x);
    f = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
    return mix(
      mix(
        mix(hash(i + vec3(0.0, 0.0, 0.0)), hash(i + vec3(1.0, 0.0, 0.0)), f.x),
        mix(hash(i + vec3(0.0, 1.0, 0.0)), hash(i + vec3(1.0, 1.0, 0.0)), f.x),
        f.y
      ),
      mix(
        mix(hash(i + vec3(0.0, 0.0, 1.0)), hash(i + vec3(1.0, 0.0, 1.0)), f.x),
        mix(hash(i + vec3(0.0, 1.0, 1.0)), hash(i + vec3(1.0, 1.0, 1.0)), f.x),
        f.y
      ),
      f.z
    );
  }

  float fbm(vec3 p) {
    const mat3 rot = mat3(
      0.0, 0.8, 0.6,
      -0.8, 0.36, -0.48,
      -0.6, -0.48, 0.64
    );
    float value = 0.0;
    float amplitude = 0.5;
    for (int i = 0; i < 5; i++) {
      value += amplitude * noise(p);
      p = rot * p * 2.02 + vec3(1.7, 9.2, 3.1);
      amplitude *= 0.5;
    }
    return value;
  }

  void main() {
    vec3 d = normalize(vDirection);
    vec3 gC = normalize(vec3(0.22, -0.04, -1.0));
    vec3 rawNormal = normalize(vec3(-0.55, 0.83, 0.04));
    vec3 gN = normalize(rawNormal - gC * dot(rawNormal, gC));

    float lat = dot(d, gN);
    float core = max(dot(d, gC), 0.0);

    float large = fbm(d * 2.7 + vec3(4.2, 1.3, 7.1));
    float mid = fbm(d * 7.4 + vec3(9.1, 2.4, 1.7));
    float fine = fbm(d * 24.0 + vec3(3.3, 5.5, 8.8));
    float micro = fbm(d * 56.0 + vec3(6.1, 2.8, 1.4));
    float dustNoise = fbm(d * 12.5 + vec3(2.3, 8.8, 4.4));

    float disk = exp(-abs(lat) * 5.6);
    float thinDisk = exp(-lat * lat * 135.0);
    float coreWeight = pow(core, 3.4);

    float dustFilaments = fbm(d * 38.0 + vec3(7.7, 1.9, 5.2));
    float laneWave = (mid - 0.5) * 0.075 + (fine - 0.5) * 0.03;
    float dustLane = exp(-pow((lat - laneWave) * 26.0, 2.0))
      * (0.32 + 0.68 * smoothstep(0.18, 0.68, dustNoise))
      * (0.62 + 0.38 * dustFilaments);

    float starClouds = disk * (0.25 + 0.75 * large) * (0.35 + 0.65 * mid) * (0.55 + 0.45 * fine);
    starClouds *= (1.0 - dustLane * 0.88) * (0.52 + 0.9 * coreWeight);

    vec3 warmCore = vec3(0.62, 0.54, 0.42);
    vec3 coolArm = vec3(0.3, 0.42, 0.66);
    vec3 color = mix(coolArm, warmCore, clamp(coreWeight * 0.9 + large * 0.18, 0.0, 1.0)) * starClouds * 0.95;
    float granulation = smoothstep(0.58, 0.88, micro) * thinDisk * (1.0 - dustLane);
    color += vec3(0.58, 0.65, 0.82) * granulation * 0.08;

    float nebula = smoothstep(0.54, 0.82, fbm(d * 5.2 + vec3(12.0, 3.0, 6.0))) * disk * (1.0 - dustLane * 0.6);
    color += mix(vec3(0.08, 0.24, 0.34), vec3(0.42, 0.12, 0.18), mid) * nebula * 0.2;

    color += vec3(0.0016, 0.0022, 0.0048);
    float grain = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453);
    color += (grain - 0.5) / 255.0;
    gl_FragColor = vec4(max(color, vec3(0.0)), 1.0);
  }
`;

const STAR_VERTEX = /* glsl */ `
  attribute float aSize;
  attribute float aBrightness;
  attribute vec3 aColor;
  uniform float uPixelRatio;
  uniform float uWarp;
  varying vec3 vColor;
  varying float vBrightness;
  varying vec2 vScreenDir;

  void main() {
    vec3 pos = position;
    pos.z += uWarp * uWarp * 92.0;
    vec4 mv = modelViewMatrix * vec4(pos, 1.0);
    gl_Position = projectionMatrix * mv;
    float depth = max(-mv.z, 1.0);
    gl_PointSize = clamp(aSize * uPixelRatio * (85.0 / depth) * (1.0 + uWarp * 4.5), 0.8, 12.0 * uPixelRatio);
    vec2 ndc = gl_Position.xy / max(abs(gl_Position.w), 0.001);
    vScreenDir = normalize(ndc + vec2(0.0001, 0.0001));
    vColor = aColor;
    vBrightness = aBrightness;
  }
`;

const STAR_FRAGMENT = /* glsl */ `
  precision highp float;
  uniform float uWarp;
  varying vec3 vColor;
  varying float vBrightness;
  varying vec2 vScreenDir;

  void main() {
    vec2 p = (gl_PointCoord - vec2(0.5)) * 2.0;
    float radial = dot(p, vScreenDir);
    float tangent = dot(p, vec2(-vScreenDir.y, vScreenDir.x));
    float stretch = 1.0 + uWarp * 6.0;
    float r = length(vec2(radial / stretch, tangent));
    if (r > 1.0) discard;
    float core = exp(-r * r * 11.0);
    float halo = exp(-r * r * 3.2) * 0.14;
    float alpha = clamp((core + halo) * vBrightness, 0.0, 1.0);
    gl_FragColor = vec4(vColor, alpha);
  }
`;

function createRandom(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function gaussian(random: () => number) {
  const u = Math.max(random(), 1e-7);
  const v = random();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(Math.PI * 2 * v);
}

function galacticBasis() {
  const core = new THREE.Vector3(0.22, -0.04, -1.0).normalize();
  const rawNormal = new THREE.Vector3(-0.55, 0.83, 0.04).normalize();
  const normal = rawNormal.clone().sub(core.clone().multiplyScalar(rawNormal.dot(core))).normalize();
  const side = new THREE.Vector3().crossVectors(normal, core).normalize();
  return { normal, core, side };
}

function createGalaxyTexture() {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Canvas 2D context is unavailable');
  const image = context.createImageData(size, size);
  const random = createRandom(41027);

  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const nx = (x / (size - 1) - 0.5) * 2;
      const ny = (y / (size - 1) - 0.5) * 2;
      const r = Math.hypot(nx, ny);
      const index = (y * size + x) * 4;
      if (r >= 1) {
        image.data[index + 3] = 0;
        continue;
      }
      const angle = Math.atan2(ny, nx);
      const arm = Math.pow(0.5 + 0.5 * Math.cos(2 * (angle - 2.9 * Math.log(r + 0.06))), 2.2);
      const core = Math.exp(-r * 8.5);
      const disk = Math.exp(-r * 3.4) * (0.28 + 0.72 * arm) * (1 - r);
      const grain = 0.82 + random() * 0.36;
      const intensity = Math.min(1, (core * 0.95 + disk * 0.48) * grain);
      image.data[index] = Math.round(215 + core * 40);
      image.data[index + 1] = Math.round(205 + core * 35);
      image.data[index + 2] = Math.round(220 - disk * 25);
      image.data[index + 3] = Math.round(intensity * 190);
    }
  }
  context.putImageData(image, 0, 0);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function createFallbackSpace(host: HTMLElement) {
  const canvas = document.createElement('canvas');
  canvas.style.width = '100%';
  canvas.style.height = '100%';
  canvas.style.display = 'block';
  host.appendChild(canvas);
  const context = canvas.getContext('2d');
  const draw = () => {
    if (!context) return;
    const width = Math.max(1, host.clientWidth);
    const height = Math.max(1, host.clientHeight);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    context.setTransform(dpr, 0, 0, dpr, 0, 0);
    context.fillStyle = '#010206';
    context.fillRect(0, 0, width, height);
    const random = createRandom(20261211);
    for (let i = 0; i < 2400; i += 1) {
      const x = random() * width;
      const y = random() * height;
      const band = Math.exp(-Math.pow((y - height * 0.45 - x * 0.45) / (height * 0.22), 2));
      if (i > 900 && random() > band) continue;
      const mag = Math.pow(random(), 4);
      context.globalAlpha = 0.22 + mag * 0.78;
      context.fillStyle = random() > 0.7 ? '#ffe4c4' : '#dfe8ff';
      context.beginPath();
      context.arc(x, y, 0.4 + mag * 1.4, 0, Math.PI * 2);
      context.fill();
    }
    context.globalAlpha = 1;
  };
  draw();
  const observer = new ResizeObserver(draw);
  observer.observe(host);
  return {
    dispose: () => {
      observer.disconnect();
      canvas.remove();
    },
  };
}

export function createSpaceEnvironment(mobile: boolean, pixelRatio = 1, renderer?: THREE.WebGLRenderer) {
  const group = new THREE.Group();
  group.name = 'Procedural Milky Way environment';

  const skyMaterial = new THREE.ShaderMaterial({
    vertexShader: SKY_VERTEX,
    fragmentShader: SKY_FRAGMENT,
    side: THREE.BackSide,
    depthWrite: false,
    depthTest: false,
  });
  let sky = new THREE.Mesh(new THREE.SphereGeometry(115, 48, 32), skyMaterial);
  sky.renderOrder = -2;
  let bakedSky: THREE.WebGLCubeRenderTarget | null = null;

  if (renderer) {
    const bakeScene = new THREE.Scene();
    bakeScene.add(sky);
    bakedSky = new THREE.WebGLCubeRenderTarget(mobile ? 512 : 1024, {
      generateMipmaps: true,
      minFilter: THREE.LinearMipmapLinearFilter,
    });
    const cubeCamera = new THREE.CubeCamera(0.1, 200, bakedSky);
    const previousTarget = renderer.getRenderTarget();
    cubeCamera.update(renderer, bakeScene);
    renderer.setRenderTarget(previousTarget);
    sky.geometry.dispose();
    skyMaterial.dispose();

    const bakedMaterial = new THREE.ShaderMaterial({
      uniforms: { uSky: { value: bakedSky.texture } },
      vertexShader: SKY_VERTEX,
      fragmentShader: /* glsl */ `
        precision highp float;
        uniform samplerCube uSky;
        varying vec3 vDirection;
        void main() {
          gl_FragColor = textureCube(uSky, normalize(vDirection));
        }
      `,
      side: THREE.BackSide,
      depthWrite: false,
      depthTest: false,
    });
    sky = new THREE.Mesh(new THREE.SphereGeometry(115, 24, 16), bakedMaterial);
    sky.renderOrder = -2;
  }
  group.add(sky);

  const random = createRandom(951995);
  const { normal, core, side } = galacticBasis();
  const starCount = mobile ? 10000 : 16000;
  const unresolvedStart = Math.floor(starCount * 0.6);
  const positions = new Float32Array(starCount * 3);
  const colors = new Float32Array(starCount * 3);
  const sizes = new Float32Array(starCount);
  const brightness = new Float32Array(starCount);
  const direction = new THREE.Vector3();
  const palette = [
    [0.72, 0.82, 1.0],
    [0.86, 0.91, 1.0],
    [0.98, 0.98, 1.0],
    [1.0, 0.94, 0.84],
    [1.0, 0.85, 0.68],
    [1.0, 0.74, 0.54],
  ];

  for (let i = 0; i < starCount; i += 1) {
    const unresolved = i >= unresolvedStart;
    if (unresolved || random() < 0.5) {
      const longitude = random() * Math.PI * 2;
      const latitude = gaussian(random) * (unresolved ? 0.075 : 0.095);
      const cosLat = Math.cos(latitude);
      direction
        .copy(core)
        .multiplyScalar(cosLat * Math.cos(longitude))
        .addScaledVector(side, cosLat * Math.sin(longitude))
        .addScaledVector(normal, Math.sin(latitude))
        .normalize();
    } else {
      const z = random() * 2 - 1;
      const theta = random() * Math.PI * 2;
      const radiusXY = Math.sqrt(1 - z * z);
      direction.set(radiusXY * Math.cos(theta), radiusXY * Math.sin(theta), z);
    }
    const radius = 62 + random() * 48;
    positions[i * 3] = direction.x * radius;
    positions[i * 3 + 1] = direction.y * radius;
    positions[i * 3 + 2] = direction.z * radius;

    const magnitude = unresolved ? Math.pow(random(), 3) * 0.16 : Math.pow(random(), 4.2);
    sizes[i] = unresolved ? 0.95 : 1.15 + magnitude * 3.8;
    brightness[i] = unresolved ? 0.22 + random() * 0.22 : 0.28 + magnitude * 0.72;
    const tint = palette[Math.floor(random() * palette.length)];
    colors[i * 3] = tint[0];
    colors[i * 3 + 1] = tint[1];
    colors[i * 3 + 2] = tint[2];
  }

  const starGeometry = new THREE.BufferGeometry();
  starGeometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  starGeometry.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));
  starGeometry.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
  starGeometry.setAttribute('aBrightness', new THREE.BufferAttribute(brightness, 1));
  const starMaterial = new THREE.ShaderMaterial({
    vertexShader: STAR_VERTEX,
    fragmentShader: STAR_FRAGMENT,
    uniforms: {
      uPixelRatio: { value: pixelRatio },
      uWarp: { value: 0 },
    },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const stars = new THREE.Points(starGeometry, starMaterial);
  group.add(stars);

  const galaxyTexture = createGalaxyTexture();
  const galaxyMaterial = new THREE.SpriteMaterial({
    map: galaxyTexture,
    transparent: true,
    opacity: 0.5,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    rotation: 0.52,
  });
  const galaxy = new THREE.Sprite(galaxyMaterial);
  galaxy.position.set(-0.36, 0.24, -0.9).normalize().multiplyScalar(96);
  galaxy.scale.set(10.5, 4.8, 1);
  group.add(galaxy);

  return { group, sky, stars, starMaterial, bakedSky };
}

function disposeSpaceEnvironment(root: THREE.Group) {
  root.traverse((object) => {
    if (!(object instanceof THREE.Mesh || object instanceof THREE.Points || object instanceof THREE.Sprite)) return;
    if ('geometry' in object && object.geometry instanceof THREE.BufferGeometry) object.geometry.dispose();
    const materials = Array.isArray(object.material) ? object.material : [object.material];
    materials.forEach((material) => {
      if (material instanceof THREE.SpriteMaterial && material.map) material.map.dispose();
      material.dispose();
    });
  });
}

export function createDeepSpaceScene(host: HTMLElement, options: DeepSpaceOptions = {}): DeepSpaceController {
  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' });
  } catch {
    return createFallbackSpace(host);
  }

  const reducedMotion = options.reducedMotion ?? false;
  const mobile = window.matchMedia('(max-width: 768px)').matches;
  const pixelRatio = Math.min(window.devicePixelRatio || 1, mobile ? 1.25 : 1.5);
  renderer.setPixelRatio(pixelRatio);
  renderer.setClearColor(0x010206, 1);
  renderer.domElement.style.width = '100%';
  renderer.domElement.style.height = '100%';
  renderer.domElement.style.display = 'block';
  renderer.domElement.setAttribute('aria-hidden', 'true');
  host.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(46, 1, 0.1, 320);
  const { group: spaceGroup, sky, stars, starMaterial, bakedSky } = createSpaceEnvironment(mobile, pixelRatio, renderer);
  scene.add(spaceGroup);

  const pointer = { x: 0, y: 0 };
  const smoothed = { x: 0, y: 0 };
  const startedAt = performance.now();
  let frameId: number | null = null;
  let disposed = false;

  const handlePointerMove = (event: PointerEvent) => {
    pointer.x = (event.clientX / Math.max(window.innerWidth, 1) - 0.5) * 2;
    pointer.y = (event.clientY / Math.max(window.innerHeight, 1) - 0.5) * 2;
  };

  const resize = () => {
    const width = Math.max(1, host.clientWidth);
    const height = Math.max(1, host.clientHeight);
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    if (reducedMotion) renderFrame(performance.now());
  };

  const renderFrame = (now: number) => {
    if (disposed) return;
    const elapsed = Math.max(0, (now - startedAt) / 1000);
    const entry = reducedMotion ? 1 : Math.min(1, elapsed / 2.6);
    const eased = entry * entry * (3 - 2 * entry);

    starMaterial.uniforms.uWarp.value = 0;
    camera.fov = THREE.MathUtils.lerp(46, 50, eased);
    camera.updateProjectionMatrix();

    if (!reducedMotion) {
      smoothed.x += (pointer.x - smoothed.x) * 0.035;
      smoothed.y += (pointer.y - smoothed.y) * 0.035;
      stars.position.z = (elapsed * 0.08) % 24;
    }
    camera.rotation.set(-smoothed.y * 0.05, -smoothed.x * 0.07 + Math.sin(elapsed * 0.06) * 0.012, 0, 'YXZ');
    sky.position.copy(camera.position);
    renderer.render(scene, camera);

    if (!reducedMotion) frameId = window.requestAnimationFrame(renderFrame);
  };

  const observer = new ResizeObserver(resize);
  observer.observe(host);
  if (!reducedMotion) window.addEventListener('pointermove', handlePointerMove, { passive: true });
  resize();
  renderFrame(startedAt);

  return {
    dispose: () => {
      if (disposed) return;
      disposed = true;
      if (frameId !== null) window.cancelAnimationFrame(frameId);
      observer.disconnect();
      window.removeEventListener('pointermove', handlePointerMove);
      bakedSky?.dispose();
      disposeSpaceEnvironment(spaceGroup);
      renderer.dispose();
      renderer.forceContextLoss();
      renderer.domElement.remove();
    },
  };
}
