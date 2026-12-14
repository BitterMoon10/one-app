import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

function mesh(geometry: THREE.BufferGeometry, material: THREE.Material) {
  const object = new THREE.Mesh(geometry, material);
  object.castShadow = true;
  object.receiveShadow = true;
  return object;
}

function markAction(root: THREE.Object3D, action: string) {
  root.traverse((object) => {
    object.userData.action = action;
  });
}

export function createCurtains() {
  const root = new THREE.Group();
  root.name = 'Eight-shaped parted curtains with central city opening';
  const material = new THREE.MeshStandardMaterial({
    color: 0xded8cc,
    roughness: 0.94,
    side: THREE.DoubleSide,
  });
  const topWidth = 0.55;
  const bottomWidth = 1.8;
  for (const side of [-1, 1]) {
    const geometry = new THREE.PlaneGeometry(1, 5.6, 28, 36);
    const positions = geometry.getAttribute('position');
    for (let index = 0; index < positions.count; index += 1) {
      const localX = positions.getX(index);
      const localY = positions.getY(index);
      const tie = THREE.MathUtils.clamp(0.5 - localY / 5.6, 0, 1);
      const width = THREE.MathUtils.lerp(topWidth, bottomWidth, tie);
      const center = side * (3 + tie * 1.05);
      const fold = Math.sin(localX * 15 + localY * 0.7) * 0.16 + Math.cos(localX * 31) * 0.035;
      positions.setX(index, center + localX * width);
      positions.setY(index, localY + 4.45);
      positions.setZ(index, fold);
    }
    geometry.computeVertexNormals();
    const curtain = mesh(geometry, material);
    curtain.name = side < 0 ? 'Left eight-shaped curtain' : 'Right eight-shaped curtain';
    curtain.position.z = -3.15;
    root.add(curtain);
  }
  const rod = mesh(
    new THREE.CylinderGeometry(0.035, 0.035, 7.8, 12),
    new THREE.MeshStandardMaterial({ color: 0x4d4035, roughness: 0.5, metalness: 0.35 })
  );
  rod.rotation.z = Math.PI / 2;
  rod.position.set(0, 7.22, -3.05);
  root.add(rod);
  return root;
}

export function createComputerTower() {
  const root = new THREE.Group();
  root.name = 'Transparent RGB computer tower with visible internal hardware';
  const frameMaterial = new THREE.MeshStandardMaterial({
    color: 0x24292e,
    emissive: 0x000000,
    emissiveIntensity: 0,
    roughness: 0.38,
    metalness: 0.62,
  });
  for (const x of [-0.32, 0.32]) {
    for (const z of [-0.36, 0.36]) {
      const post = mesh(new RoundedBoxGeometry(0.035, 1.05, 0.035, 2, 0.008), frameMaterial);
      post.position.set(x, 0.525, z);
      root.add(post);
    }
  }
  for (const y of [0.025, 1.025]) {
    const panel = mesh(new RoundedBoxGeometry(0.68, 0.05, 0.76, 2, 0.012), frameMaterial);
    panel.position.y = y;
    root.add(panel);
  }
  const back = mesh(new THREE.BoxGeometry(0.035, 0.96, 0.68), frameMaterial);
  back.position.set(-0.32, 0.53, 0);
  root.add(back);

  const glass = mesh(
    new THREE.PlaneGeometry(0.68, 0.9),
    new THREE.MeshPhysicalMaterial({
      color: 0xcce9f5,
      transparent: true,
      opacity: 0.2,
      transmission: 0.35,
      roughness: 0.08,
      metalness: 0.05,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );
  glass.name = 'transparent glass side panel';
  glass.rotation.y = Math.PI / 2;
  glass.position.set(0.336, 0.55, 0);
  glass.castShadow = false;
  root.add(glass);

  const board = mesh(
    new RoundedBoxGeometry(0.045, 0.78, 0.58, 2, 0.008),
    new THREE.MeshStandardMaterial({ color: 0x173e35, roughness: 0.58, metalness: 0.22 })
  );
  board.name = 'motherboard';
  board.position.set(-0.27, 0.55, 0);
  root.add(board);
  const circuitMaterial = new THREE.MeshStandardMaterial({ color: 0xb7a86a, roughness: 0.35, metalness: 0.68 });
  for (let index = 0; index < 8; index += 1) {
    const circuit = mesh(new THREE.BoxGeometry(0.025, 0.055, 0.09), circuitMaterial);
    circuit.position.set(-0.238, 0.28 + (index % 4) * 0.17, -0.18 + Math.floor(index / 4) * 0.34);
    root.add(circuit);
  }
  const gpu = mesh(
    new RoundedBoxGeometry(0.42, 0.12, 0.48, 2, 0.015),
    new THREE.MeshStandardMaterial({ color: 0x3c454e, roughness: 0.32, metalness: 0.7 })
  );
  gpu.name = 'GPU';
  gpu.position.set(0.02, 0.43, 0.02);
  root.add(gpu);
  const gpuStrip = mesh(
    new THREE.BoxGeometry(0.42, 0.018, 0.49),
    new THREE.MeshStandardMaterial({ color: 0x78e8ff, emissive: 0x36c9ff, emissiveIntensity: 2 })
  );
  gpuStrip.position.set(0.02, 0.5, 0.02);
  root.add(gpuStrip);

  const rgbFanMaterials: THREE.MeshStandardMaterial[] = [];
  for (let index = 0; index < 3; index += 1) {
    const material = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0xffffff,
      emissiveIntensity: 2.4,
      roughness: 0.24,
      metalness: 0.25,
    });
    rgbFanMaterials.push(material);
    const ring = mesh(new THREE.TorusGeometry(0.115, 0.014, 8, 40), material);
    ring.name = `RGB fan ring ${index + 1}`;
    ring.position.set(0, 0.23 + index * 0.27, 0.389);
    root.add(ring);
    const rotor = mesh(
      new THREE.CylinderGeometry(0.092, 0.092, 0.018, 24),
      new THREE.MeshStandardMaterial({ color: 0x11171d, roughness: 0.46, metalness: 0.36 })
    );
    rotor.rotation.x = Math.PI / 2;
    rotor.position.set(0, 0.23 + index * 0.27, 0.382);
    root.add(rotor);
    const hub = mesh(new THREE.SphereGeometry(0.026, 12, 8), material);
    hub.position.set(0, 0.23 + index * 0.27, 0.402);
    root.add(hub);
  }

  return {
    root,
    update: (time: number) => {
      const pulse = (Math.sin(time * 0.004) + 1) / 2;
      rgbFanMaterials.forEach((material, index) => {
        const hue = (time * 0.00012 + index / 3) % 1;
        material.color.setHSL(hue, 0.92, 0.56);
        material.emissive.setHSL(hue, 0.95, 0.52);
        material.emissiveIntensity = 1.5 + pulse * 1.3;
      });
    },
  };
}

function createSideTableWoodTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Side table wood canvas is unavailable');
  context.fillStyle = '#87674a';
  context.fillRect(0, 0, 512, 512);
  for (let index = 0; index < 86; index += 1) {
    const y = index * 6;
    context.beginPath();
    context.moveTo(0, y);
    for (let x = 0; x <= 512; x += 32) {
      context.lineTo(x, y + Math.sin(x * 0.035 + index * 0.8) * (1.2 + index % 3));
    }
    context.strokeStyle = index % 3 === 0 ? 'rgba(226, 196, 151, 0.13)' : 'rgba(63, 42, 27, 0.12)';
    context.lineWidth = index % 5 === 0 ? 1.2 : 0.65;
    context.stroke();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(2, 1);
  texture.anisotropy = 8;
  return texture;
}

export function createSideTable(height: number) {
  const root = new THREE.Group();
  root.name = 'European walnut and mahogany carved side table';
  const wood = new THREE.MeshStandardMaterial({
    map: createSideTableWoodTexture(),
    color: 0x9a6a55,
    roughness: 0.38,
    metalness: 0.03,
  });
  const darkWood = new THREE.MeshStandardMaterial({ color: 0x402219, roughness: 0.42, metalness: 0.03 });
  const carvingWood = new THREE.MeshStandardMaterial({ color: 0x74452e, roughness: 0.36, metalness: 0.04 });
  const brass = new THREE.MeshStandardMaterial({ color: 0xc6a15a, roughness: 0.24, metalness: 0.82 });
  const top = mesh(new RoundedBoxGeometry(1.9, 0.12, 1.7, 5, 0.065), wood);
  top.name = 'rounded walnut mahogany tabletop';
  top.position.y = height - 0.06;
  root.add(top);

  for (const z of [-0.68, 0.68]) {
    const inlay = mesh(new RoundedBoxGeometry(1.62, 0.008, 0.018, 2, 0.004), brass);
    inlay.name = 'decorative gold inlay';
    inlay.position.set(0, height + 0.004, z);
    root.add(inlay);
  }
  for (const x of [-0.79, 0.79]) {
    const inlay = mesh(new RoundedBoxGeometry(0.018, 0.008, 1.34, 2, 0.004), brass);
    inlay.name = 'decorative gold inlay';
    inlay.position.set(x, height + 0.004, 0);
    root.add(inlay);
  }

  for (const z of [-0.68, 0.68]) {
    const apron = mesh(new RoundedBoxGeometry(1.58, 0.22, 0.08, 3, 0.025), darkWood);
    apron.name = 'carved apron';
    apron.position.set(0, height - 0.23, z);
    root.add(apron);
  }
  for (const x of [-0.79, 0.79]) {
    const apron = mesh(new RoundedBoxGeometry(0.08, 0.22, 1.28, 3, 0.025), darkWood);
    apron.name = 'carved apron';
    apron.position.set(x, height - 0.23, 0);
    root.add(apron);
  }

  const addApronScroll = (axis: 'x' | 'z', fixed: number) => {
    const points: THREE.Vector3[] = [];
    for (let index = 0; index <= 16; index += 1) {
      const along = -0.62 + index * 0.0775;
      const y = height - 0.24 + Math.sin(index * Math.PI / 4) * 0.035;
      points.push(axis === 'x'
        ? new THREE.Vector3(along, y, fixed)
        : new THREE.Vector3(fixed, y, along));
    }
    const scroll = mesh(
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 40, 0.012, 7, false),
      carvingWood
    );
    scroll.name = 'carved apron scrollwork';
    root.add(scroll);
  };
  addApronScroll('x', -0.727);
  addApronScroll('x', 0.727);
  addApronScroll('z', -0.837);
  addApronScroll('z', 0.837);

  for (const x of [-1, 1]) {
    for (const z of [-1, 1]) {
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(x * 0.68, height - 0.28, z * 0.58),
        new THREE.Vector3(x * 0.82, height * 0.66, z * 0.72),
        new THREE.Vector3(x * 0.72, height * 0.4, z * 0.63),
        new THREE.Vector3(x * 0.61, 0.18, z * 0.52),
        new THREE.Vector3(x * 0.72, 0.08, z * 0.65),
      ]);
      const leg = mesh(new THREE.TubeGeometry(curve, 36, 0.055, 12, false), darkWood);
      leg.name = 'cabriole leg';
      root.add(leg);
      const knee = mesh(new THREE.SphereGeometry(0.082, 16, 12), carvingWood);
      knee.name = 'carved cabriole knee';
      knee.position.set(x * 0.82, height * 0.66, z * 0.72);
      knee.scale.set(1, 1.25, 1);
      root.add(knee);
      const foot = mesh(new THREE.SphereGeometry(0.095, 16, 12), darkWood);
      foot.name = 'claw foot';
      foot.position.set(x * 0.72, 0.075, z * 0.65);
      foot.scale.set(1.25, 0.58, 1.42);
      root.add(foot);
      for (const offset of [-0.035, 0, 0.035]) {
        const toe = mesh(new THREE.SphereGeometry(0.032, 10, 8), carvingWood);
        toe.name = 'claw foot toe';
        toe.position.set(x * 0.75 + offset, 0.055, z * 0.72);
        root.add(toe);
      }
    }
  }

  const shelf = mesh(new RoundedBoxGeometry(1.4, 0.06, 1.04, 3, 0.025), wood);
  shelf.name = 'open shelf';
  shelf.position.y = height * 0.23;
  root.add(shelf);
  return root;
}

function createCurvedBackGeometry(width: number, height: number) {
  const geometry = new THREE.PlaneGeometry(width, height, 28, 20);
  const positions = geometry.getAttribute('position');
  for (let index = 0; index < positions.count; index += 1) {
    const normalizedX = positions.getX(index) / (width / 2);
    const normalizedY = positions.getY(index) / (height / 2);
    const curve = 0.12 * (1 - normalizedX * normalizedX) + normalizedY * 0.06;
    positions.setZ(index, curve);
  }
  geometry.computeVertexNormals();
  return geometry;
}

const BACK_RECLINE = 0.22;

function createErgonomicBackFrame(material: THREE.Material) {
  const outline = new THREE.Shape();
  outline.moveTo(-0.52, -0.5);
  outline.bezierCurveTo(-0.58, -0.2, -0.56, 0.2, -0.43, 0.48);
  outline.bezierCurveTo(-0.32, 0.66, -0.16, 0.76, 0, 0.78);
  outline.bezierCurveTo(0.16, 0.76, 0.32, 0.66, 0.43, 0.48);
  outline.bezierCurveTo(0.56, 0.2, 0.58, -0.2, 0.52, -0.5);
  outline.bezierCurveTo(0.32, -0.6, -0.32, -0.6, -0.52, -0.5);

  const opening = new THREE.Path();
  opening.moveTo(0.4, -0.39);
  opening.bezierCurveTo(0.46, -0.14, 0.44, 0.13, 0.34, 0.34);
  opening.bezierCurveTo(0.25, 0.49, 0.12, 0.58, 0, 0.6);
  opening.bezierCurveTo(-0.12, 0.58, -0.25, 0.49, -0.34, 0.34);
  opening.bezierCurveTo(-0.44, 0.13, -0.46, -0.14, -0.4, -0.39);
  opening.bezierCurveTo(-0.24, -0.47, 0.24, -0.47, 0.4, -0.39);
  outline.holes.push(opening);

  const geometry = new THREE.ExtrudeGeometry(outline, {
    depth: 0.04,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.01,
    bevelSegments: 2,
    curveSegments: 16,
  });
  const frame = mesh(geometry, material);
  frame.name = 'continuous rounded ergonomic back frame';
  frame.position.set(0, 0.34, 0.09);
  return frame;
}

export function createWhiteTDesk(height: number) {
  const root = new THREE.Group();
  root.name = 'White minimalist T leg desk';
  const white = new THREE.MeshStandardMaterial({ color: 0xf0f3f4, roughness: 0.56, metalness: 0.12 });
  const top = mesh(new RoundedBoxGeometry(6.1, 0.12, 2.15, 3, 0.025), white);
  top.position.y = height - 0.06;
  root.add(top);
  for (const x of [-2.55, 2.55]) {
    const post = mesh(new RoundedBoxGeometry(0.14, height - 0.18, 0.14, 2, 0.018), white);
    post.position.set(x, (height - 0.18) / 2, 0);
    root.add(post);
    const foot = mesh(new RoundedBoxGeometry(0.28, 0.12, 1.55, 2, 0.018), white);
    foot.position.set(x, 0.06, 0);
    root.add(foot);
    const upper = mesh(new RoundedBoxGeometry(0.2, 0.1, 1.4, 2, 0.015), white);
    upper.position.set(x, height - 0.17, 0);
    root.add(upper);
  }
  const crossbar = mesh(new RoundedBoxGeometry(5.1, 0.12, 0.12, 2, 0.015), white);
  crossbar.position.set(0, height - 0.42, 0);
  root.add(crossbar);
  return root;
}

export function createModernOfficeChair() {
  const root = new THREE.Group();
  root.name = 'White ergonomic office chair with curved back and headrest';
  const white = new THREE.MeshStandardMaterial({ color: 0xe2e8eb, roughness: 0.58, metalness: 0.08 });
  const cushion = new THREE.MeshStandardMaterial({ color: 0xcbd4d9, roughness: 0.78, metalness: 0.02 });
  const silver = new THREE.MeshStandardMaterial({ color: 0xc4ced4, roughness: 0.22, metalness: 0.9 });
  const black = new THREE.MeshStandardMaterial({ color: 0x171b1e, roughness: 0.66, metalness: 0.08 });
  const seat = mesh(new RoundedBoxGeometry(1.08, 0.16, 0.94, 5, 0.16), cushion);
  seat.name = 'large rounded square seat cushion';
  seat.position.set(0, 0.61, 0);
  root.add(seat);
  const lever = mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.24, 8), silver);
  lever.rotation.z = Math.PI / 2;
  lever.position.set(0.4, 0.53, 0.06);
  root.add(lever);

  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Office chair mesh canvas is unavailable');
  context.clearRect(0, 0, 128, 128);
  context.strokeStyle = 'rgba(190, 202, 208, 0.88)';
  context.lineWidth = 0.7;
  for (let index = 0; index <= 128; index += 4) {
    context.beginPath();
    context.moveTo(index, 0);
    context.lineTo(index, 128);
    context.stroke();
    context.beginPath();
    context.moveTo(0, index);
    context.lineTo(128, index);
    context.stroke();
  }
  const netTexture = new THREE.CanvasTexture(canvas);
  netTexture.wrapS = THREE.RepeatWrapping;
  netTexture.wrapT = THREE.RepeatWrapping;
  netTexture.repeat.set(3, 3);
  const net = mesh(
    createCurvedBackGeometry(1.02, 0.72),
    new THREE.MeshStandardMaterial({ map: netTexture, transparent: true, alphaTest: 0.08, side: THREE.DoubleSide, roughness: 0.82 })
  );
  const backAssembly = new THREE.Group();
  backAssembly.name = 'reclined ergonomic back assembly';
  backAssembly.position.set(0, 0.8, 0.16);
  backAssembly.rotation.x = BACK_RECLINE;
  root.add(backAssembly);

  net.name = 'curved wide white mesh back';
  net.position.set(0, 0.34, 0.11);
  backAssembly.add(net);
  backAssembly.add(createErgonomicBackFrame(white));
  const lumbar = mesh(new RoundedBoxGeometry(0.48, 0.12, 0.09, 3, 0.03), cushion);
  lumbar.name = 'lumbar support';
  lumbar.position.set(0, 0.12, 0.07);
  backAssembly.add(lumbar);
  const headrestSupport = mesh(new RoundedBoxGeometry(0.07, 0.2, 0.07, 2, 0.015), silver);
  headrestSupport.name = 'independent headrest support';
  headrestSupport.position.set(0, 0.8, 0.09);
  backAssembly.add(headrestSupport);
  const headrest = mesh(new RoundedBoxGeometry(0.68, 0.24, 0.18, 4, 0.055), cushion);
  headrest.name = 'headrest';
  headrest.position.set(0, 0.92, 0.12);
  backAssembly.add(headrest);

  for (const x of [-0.47, 0.47]) {
    const support = mesh(new RoundedBoxGeometry(0.045, 0.3, 0.045, 2, 0.01), white);
    support.position.set(x, 0.77, 0);
    root.add(support);
    const armrest = mesh(new RoundedBoxGeometry(0.11, 0.055, 0.46, 3, 0.02), cushion);
    armrest.name = 'light gray armrest';
    armrest.position.set(x, 0.94, 0);
    root.add(armrest);
  }
  const gasLift = mesh(new THREE.CylinderGeometry(0.045, 0.055, 0.42, 20), silver);
  gasLift.name = 'silver gas lift';
  gasLift.position.y = 0.34;
  root.add(gasLift);

  const link = (start: THREE.Vector3, end: THREE.Vector3, radius: number, name: string) => {
    const direction = end.clone().sub(start);
    const rod = mesh(new THREE.CylinderGeometry(radius, radius, direction.length(), 12), silver);
    rod.name = name;
    rod.position.copy(start).add(end).multiplyScalar(0.5);
    rod.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize());
    root.add(rod);
  };
  for (let index = 0; index < 5; index += 1) {
    const angle = index * Math.PI * 2 / 5;
    const end = new THREE.Vector3(Math.sin(angle) * 0.52, 0.1, Math.cos(angle) * 0.52);
    link(new THREE.Vector3(0, 0.18, 0), end, 0.025, 'silver five star base');
    for (const offset of [-0.035, 0.035]) {
      const caster = mesh(new THREE.TorusGeometry(0.052, 0.017, 6, 14), black);
      caster.name = 'caster';
      caster.position.set(end.x, 0.062, end.z + offset);
      caster.rotation.y = angle;
      root.add(caster);
    }
  }
  return root;
}

export function createModernDisplay(material: THREE.MeshStandardMaterial) {
  const root = new THREE.Group();
  root.name = 'Modern 16:9 thin bezel display';
  const frameMaterial = new THREE.MeshStandardMaterial({ color: 0x171b20, roughness: 0.34, metalness: 0.5 });
  const frame = mesh(new RoundedBoxGeometry(1.86, 1.06, 0.075, 3, 0.025), frameMaterial);
  frame.position.set(0, 0.92, 0);
  root.add(frame);
  const screenMesh = mesh(new THREE.PlaneGeometry(1.76, 0.99), material);
  screenMesh.name = 'Modern 16:9 thin bezel display screen';
  screenMesh.position.set(0, 0.92, 0.041);
  screenMesh.castShadow = false;
  root.add(screenMesh);
  const stem = mesh(new RoundedBoxGeometry(0.1, 0.38, 0.08, 2, 0.015), frameMaterial);
  stem.position.set(0, 0.25, -0.02);
  root.add(stem);
  const base = mesh(new RoundedBoxGeometry(0.64, 0.045, 0.38, 3, 0.02), frameMaterial);
  base.position.set(0, 0.035, 0.06);
  root.add(base);
  return { root, screenMesh };
}

export function createTurntable() {
  const root = new THREE.Group();
  root.name = 'Premium vinyl turntable with metal platter and detailed controls';
  const base = mesh(
    new RoundedBoxGeometry(1.08, 0.18, 0.78, 3, 0.025),
    new THREE.MeshStandardMaterial({ map: createSideTableWoodTexture(), roughness: 0.58 })
  );
  base.position.y = 0.09;
  root.add(base);

  const metal = new THREE.MeshStandardMaterial({ color: 0xb8c1c8, roughness: 0.2, metalness: 0.88 });
  const darkMetal = new THREE.MeshStandardMaterial({ color: 0x30383f, roughness: 0.28, metalness: 0.72 });
  for (const x of [-0.4, 0.4]) {
    for (const z of [-0.27, 0.27]) {
      const foot = mesh(new THREE.CylinderGeometry(0.06, 0.065, 0.04, 18), darkMetal);
      foot.name = 'rubber feet';
      foot.position.set(x, 0.012, z);
      root.add(foot);
    }
  }

  const rim = mesh(new THREE.TorusGeometry(0.368, 0.009, 12, 72), metal);
  rim.name = 'metal platter rim';
  rim.rotation.x = Math.PI / 2;
  rim.position.set(-0.12, 0.211, 0);
  root.add(rim);
  const vinyl = mesh(
    new THREE.CylinderGeometry(0.35, 0.35, 0.022, 64),
    new THREE.MeshPhysicalMaterial({ color: 0x07090c, roughness: 0.16, metalness: 0.32, clearcoat: 1, clearcoatRoughness: 0.08 })
  );
  vinyl.name = 'glossy vinyl';
  vinyl.position.set(-0.12, 0.198, 0);
  root.add(vinyl);
  for (let index = 0; index < 18; index += 1) {
    const groove = mesh(
      new THREE.TorusGeometry(0.095 + index * 0.0135, 0.0012, 5, 64),
      new THREE.MeshStandardMaterial({ color: 0x343a40, roughness: 0.24, metalness: 0.42 })
    );
    groove.rotation.x = Math.PI / 2;
    groove.position.set(-0.12, 0.213 + index * 0.00035, 0);
    root.add(groove);
  }
  const label = mesh(
    new THREE.CylinderGeometry(0.082, 0.082, 0.024, 48),
    new THREE.MeshStandardMaterial({ color: 0x9c4e42, roughness: 0.54, metalness: 0.08 })
  );
  label.name = 'central label';
  label.position.set(-0.12, 0.215, 0);
  root.add(label);
  const spindle = mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.035, 16), metal);
  spindle.position.set(-0.12, 0.234, 0);
  root.add(spindle);

  const rod = (start: number[], end: number[], radius: number, name: string) => {
    const from = new THREE.Vector3(...start);
    const to = new THREE.Vector3(...end);
    const direction = to.clone().sub(from);
    const segment = mesh(new THREE.CylinderGeometry(radius, radius, direction.length(), 14), metal);
    segment.name = name;
    segment.position.copy(from).add(to).multiplyScalar(0.5);
    segment.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize());
    root.add(segment);
  };
  rod([0.34, 0.24, -0.27], [0.34, 0.31, -0.27], 0.026, 'tonearm pivot');
  rod([0.34, 0.31, -0.27], [0.24, 0.32, -0.08], 0.012, 'segmented tonearm rear');
  rod([0.24, 0.32, -0.08], [0.03, 0.285, 0.15], 0.011, 'segmented tonearm front');
  const counterweight = mesh(new THREE.CylinderGeometry(0.038, 0.038, 0.075, 18), darkMetal);
  counterweight.position.set(0.37, 0.315, -0.3);
  counterweight.rotation.x = 0.35;
  root.add(counterweight);
  const headshell = mesh(new RoundedBoxGeometry(0.065, 0.025, 0.075, 2, 0.008), darkMetal);
  headshell.position.set(0.03, 0.285, 0.15);
  root.add(headshell);
  const cartridge = mesh(
    new RoundedBoxGeometry(0.036, 0.018, 0.045, 2, 0.005),
    new THREE.MeshStandardMaterial({ color: 0xa77b46, roughness: 0.32, metalness: 0.52 })
  );
  cartridge.position.set(0.03, 0.267, 0.17);
  root.add(cartridge);

  const controlPanel = mesh(new RoundedBoxGeometry(0.22, 0.035, 0.3, 2, 0.01), darkMetal);
  controlPanel.position.set(0.38, 0.195, 0.18);
  root.add(controlPanel);
  const knob = mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.04, 24), metal);
  knob.name = 'start knob';
  knob.position.set(0.37, 0.23, 0.25);
  root.add(knob);
  for (const [index, z] of [0.08, 0.17].entries()) {
    const button = mesh(new RoundedBoxGeometry(0.065, 0.026, 0.05, 2, 0.006), metal);
    button.name = 'speed buttons';
    button.position.set(0.29 + index * 0.1, 0.218, z);
    root.add(button);
  }
  const led = mesh(
    new THREE.SphereGeometry(0.016, 12, 8),
    new THREE.MeshStandardMaterial({ color: 0x8cf0c0, emissive: 0x4bd99c, emissiveIntensity: 1.8 })
  );
  led.position.set(0.43, 0.225, 0.05);
  root.add(led);
  markAction(root, 'radio');
  return root;
}

export function createBookSpineTexture(title: string, coverColor = 0xe8dfca) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 96;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Book spine canvas is unavailable');
  context.fillStyle = `#${coverColor.toString(16).padStart(6, '0')}`;
  context.fillRect(0, 0, 512, 96);
  context.fillStyle = '#f5ead5';
  context.font = '34px Kaiti, STKaiti, "Kaiti SC", serif';
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.fillText(title, 256, 48, 480);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}
