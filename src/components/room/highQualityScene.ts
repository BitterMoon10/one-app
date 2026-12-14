import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { RGBELoader } from 'three/examples/jsm/loaders/RGBELoader.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { ROOM_ASSETS } from './sceneAssets';
import { BOOK_LIST } from '../pirate/data';
import { createCurtains, createComputerTower, createTurntable, createBookSpineTexture, createSideTable, createModernOfficeChair, createModernDisplay, createWhiteTDesk } from './pureObjects';
import { MOVIE_LIST } from '../pirate/data';
import { createRetroComputerScreen } from './retroScreen';
import { ensureRoomHandwritingFont } from './handwriting';
import { createSpaceEnvironment } from './deepSpaceScene';
import type { RoomAction, RoomChannel } from './types';

const TABLE_HEIGHT = 1.65;
const SIDE_TABLE_HEIGHT = 1.95;

type NormalizeOptions = {
  width?: number;
  height?: number;
  depth?: number;
  rotationY?: number;
};

export type HighQualityScene = {
  root: THREE.Group;
  interactive: THREE.Object3D[];
  chair: THREE.Group;
  catPhoto: THREE.Group;
  background: THREE.Texture;
  environment: THREE.Texture;
  setLamp: (level: number) => void;
  setWindowOpen: (progress: number) => void;
  setHovered: (target: THREE.Object3D | null) => void;
  setChannel: (channel: RoomChannel) => void;
  update: (time: number, delta: number) => void;
  dispose: () => void;
};

function disposeObjectGraph(root: THREE.Object3D) {
  const geometries = new Set<THREE.BufferGeometry>();
  const materials = new Set<THREE.Material>();
  const textures = new Set<THREE.Texture>();

  root.traverse((object) => {
    if (!(object instanceof THREE.Mesh || object instanceof THREE.Line || object instanceof THREE.Points)) return;
    geometries.add(object.geometry);
    const objectMaterials = Array.isArray(object.material) ? object.material : [object.material];
    objectMaterials.forEach((surface) => {
      materials.add(surface);
      Object.values(surface).forEach((value) => {
        if (value instanceof THREE.Texture) textures.add(value);
      });
    });
  });

  geometries.forEach((geometry) => geometry.dispose());
  textures.forEach((texture) => texture.dispose());
  materials.forEach((surface) => surface.dispose());
}

export function normalizeModel(source: THREE.Object3D, options: NormalizeOptions) {
  source.rotation.y = options.rotationY ?? 0;
  source.updateWorldMatrix(true, true);
  const initialBox = new THREE.Box3().setFromObject(source);
  const initialSize = initialBox.getSize(new THREE.Vector3());
  const exactDimensions = options.width !== undefined && options.height !== undefined && options.depth !== undefined;

  if (exactDimensions) {
    source.scale.multiply(
      new THREE.Vector3(
        options.width! / initialSize.x,
        options.height! / initialSize.y,
        options.depth! / initialSize.z
      )
    );
  } else {
    const target = options.height ?? options.width ?? options.depth;
    if (target === undefined) throw new Error('A normalized model dimension is required');
    const current = options.height !== undefined
      ? initialSize.y
      : options.width !== undefined
        ? initialSize.x
        : initialSize.z;
    source.scale.multiplyScalar(target / current);
  }

  source.updateWorldMatrix(true, true);
  const scaledBox = new THREE.Box3().setFromObject(source);
  const center = scaledBox.getCenter(new THREE.Vector3());
  const size = scaledBox.getSize(new THREE.Vector3());
  source.position.x -= center.x;
  source.position.y -= scaledBox.min.y;
  source.position.z -= center.z;

  const root = new THREE.Group();
  root.add(source);
  return { root, size };
}

function markAction(root: THREE.Object3D, action: RoomAction) {
  root.userData.action = action;
  root.traverse((object) => {
    object.userData.action = action;
  });
}

function prepareModel(root: THREE.Object3D, mobile: boolean) {
  root.traverse((object) => {
    if (!(object instanceof THREE.Mesh)) return;
    object.castShadow = !mobile;
    object.receiveShadow = true;
    const materials = Array.isArray(object.material) ? object.material : [object.material];
    materials.forEach((material) => {
      if (material instanceof THREE.MeshStandardMaterial) material.envMapIntensity = 0.72;
    });
  });
}

function architecturalMesh(geometry: THREE.BufferGeometry, material: THREE.Material) {
  const object = new THREE.Mesh(geometry, material);
  object.castShadow = true;
  object.receiveShadow = true;
  return object;
}

function createWoodFloorTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 1024;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Canvas 2D context is unavailable');
  const palette = ['#c9b89d', '#c4b298', '#d0c1a8', '#bcae97', '#d4c6ae'];
  const plankHeight = 128;
  const plankWidth = 512;
  context.fillStyle = '#c4b298';
  context.fillRect(0, 0, 1024, 1024);

  for (let row = 0; row < 8; row += 1) {
    const offset = row % 2 === 0 ? 0 : -plankWidth / 2;
    for (let column = -1; column < 3; column += 1) {
      const x = offset + column * plankWidth;
      const y = row * plankHeight;
      context.fillStyle = palette[(row * 3 + column + 8) % palette.length];
      context.fillRect(x + 1, y + 1, plankWidth - 2, plankHeight - 2);
      context.strokeStyle = 'rgba(80, 48, 23, 0.22)';
      context.lineWidth = 2;
      context.strokeRect(x + 1, y + 1, plankWidth - 2, plankHeight - 2);

      for (let grain = 0; grain < 42; grain += 1) {
        const grainY = y + 5 + ((grain * 29 + row * 17 + column * 11 + 80) % 118);
        const phase = grain * 0.73 + row * 0.41;
        context.beginPath();
        context.moveTo(x + 4, grainY);
        for (let step = 0; step <= 16; step += 1) {
          const grainX = x + 4 + step * 31.5;
          context.lineTo(grainX, grainY + Math.sin(step * 0.72 + phase) * (1.2 + grain % 3));
        }
        context.strokeStyle = grain % 4 === 0
          ? 'rgba(255, 236, 190, 0.12)'
          : 'rgba(86, 48, 20, 0.075)';
        context.lineWidth = grain % 5 === 0 ? 1.4 : 0.7;
        context.stroke();
      }
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(5, 5);
  texture.anisotropy = 8;
  return texture;
}

function createArchitecture(mobile: boolean) {
  const root = new THREE.Group();
  root.name = 'Cool white modern study architecture';
  const wallMaterial = new THREE.MeshStandardMaterial({ color: 0xe6edf2, roughness: 0.9 });
  const floorMaterial = new THREE.MeshStandardMaterial({
    map: createWoodFloorTexture(),
    color: 0xffffff,
    roughness: 0.68,
    metalness: 0,
  });
  const frameMaterial = new THREE.MeshStandardMaterial({ color: 0x27282a, roughness: 0.48, metalness: 0.28 });
  const trimMaterial = new THREE.MeshStandardMaterial({ color: 0x8b8175, roughness: 0.72 });

  const floor = architecturalMesh(new THREE.PlaneGeometry(40, 40), floorMaterial);
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(0, 0, 2.2);
  floor.castShadow = false;
  root.add(floor);

  const backZ = -3.5;
  const wallDepth = 0.18;
  const leftWall = architecturalMesh(new THREE.BoxGeometry(3.35, 14, wallDepth), wallMaterial);
  leftWall.position.set(-5.325, 7, backZ);
  const rightWall = leftWall.clone();
  rightWall.position.x = 5.325;
  const lowerWall = architecturalMesh(new THREE.BoxGeometry(7.3, 1.65, wallDepth), wallMaterial);
  lowerWall.position.set(0, 0.825, backZ);
  const upperWall = architecturalMesh(new THREE.BoxGeometry(7.3, 8.8, wallDepth), wallMaterial);
  upperWall.position.set(0, 9.6, backZ);
  root.add(leftWall, rightWall, lowerWall, upperWall);

  const sideWall = architecturalMesh(new THREE.BoxGeometry(0.18, 14, 12), wallMaterial);
  sideWall.position.set(-7, 7, 2.4);
  const otherSideWall = sideWall.clone();
  otherSideWall.position.x = 5.35;
  otherSideWall.visible = !mobile;
  root.add(sideWall, otherSideWall);

  const baseboard = architecturalMesh(new THREE.BoxGeometry(14, 0.18, 0.12), trimMaterial);
  baseboard.position.set(0, 0.09, -3.34);
  root.add(baseboard);

  const addFrame = (width: number, height: number, x: number, y: number) => {
    const frame = architecturalMesh(new THREE.BoxGeometry(width, height, 0.2), frameMaterial);
    frame.position.set(x, y, -3.34);
    root.add(frame);
  };
  addFrame(7.58, 0.14, 0, 1.65);
  addFrame(7.58, 0.14, 0, 5.2);
  addFrame(0.14, 3.68, -3.72, 3.425);
  addFrame(0.14, 3.68, 3.72, 3.425);
  const sill = architecturalMesh(new THREE.BoxGeometry(7.76, 0.13, 0.52), trimMaterial);
  sill.position.set(0, 1.59, -3.22);
  root.add(sill);

  const glassMaterial = new THREE.MeshPhysicalMaterial({
    color: 0x91b7d2,
    transparent: true,
    opacity: 0.1,
    roughness: 0.12,
    metalness: 0.08,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const paneMaterial = new THREE.MeshBasicMaterial({
    transparent: true,
    opacity: 0,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const windowPortal: THREE.Object3D[] = [];

  const createSash = (direction: 1 | -1) => {
    const sash = new THREE.Group();
    sash.name = direction > 0 ? 'Left outward-opening window sash' : 'Right outward-opening window sash';
    sash.position.set(direction * -3.65, 3.425, -3.34);

    const addBar = (width: number, height: number, localX: number, localY: number) => {
      const bar = architecturalMesh(new THREE.BoxGeometry(width, height, 0.14), frameMaterial);
      bar.position.set(direction * localX, localY, 0);
      sash.add(bar);
    };
    addBar(0.09, 3.44, 0.045, 0);
    addBar(0.09, 3.44, 3.605, 0);
    addBar(3.65, 0.09, 1.825, 1.675);
    addBar(3.65, 0.09, 1.825, -1.675);
    addBar(3.56, 0.09, 1.825, 0.015);

    const handle = architecturalMesh(new THREE.BoxGeometry(0.03, 0.22, 0.05), trimMaterial);
    handle.position.set(direction * 3.48, -0.12, 0.1);
    sash.add(handle);

    [-0.835, 0.855].forEach((centerY) => {
      const pane = new THREE.Mesh(new THREE.PlaneGeometry(3.5, 1.58), glassMaterial);
      pane.position.set(direction * 1.825, centerY, -0.04);
      sash.add(pane);

      const target = new THREE.Mesh(new THREE.PlaneGeometry(3.5, 1.58), paneMaterial);
      target.name = 'Clickable window pane';
      target.position.set(direction * 1.825, centerY, -0.06);
      markAction(target, 'space');
      sash.add(target);
      windowPortal.push(target);
    });

    root.add(sash);
    return sash;
  };

  const leftSash = createSash(1);
  const rightSash = createSash(-1);
  const setWindowOpen = (progress: number) => {
    const angle = THREE.MathUtils.smootherstep(progress, 0.14, 0.68) * 1.25;
    leftSash.rotation.y = angle;
    rightSash.rotation.y = -angle;
  };

  return { root, glass: windowPortal, setWindowOpen, rain: createRain(mobile ? 42 : 84) };
}

function createRain(dropCount: number) {
  const positions = new Float32Array(dropCount * 6);
  const speeds = new Float32Array(dropCount);
  for (let index = 0; index < dropCount; index += 1) {
    const offset = index * 6;
    const x = -3.55 + ((index * 1.731) % 7.1);
    const y = 1.72 + ((index * 0.913) % 3.35);
    positions[offset] = x;
    positions[offset + 1] = y;
    positions[offset + 2] = -3.39;
    positions[offset + 3] = x + 0.025;
    positions[offset + 4] = y - 0.13;
    positions[offset + 5] = -3.39;
    speeds[index] = 0.65 + (index % 7) * 0.08;
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const rain = new THREE.LineSegments(
    geometry,
    new THREE.LineBasicMaterial({ color: 0xa7c9df, transparent: true, opacity: 0.2, depthWrite: false })
  );
  const update = (delta: number) => {
    for (let index = 0; index < dropCount; index += 1) {
      const offset = index * 6;
      positions[offset + 1] -= speeds[index] * delta;
      positions[offset + 4] -= speeds[index] * delta;
      if (positions[offset + 1] < 1.72) {
        positions[offset + 1] += 3.35;
        positions[offset + 4] += 3.35;
      }
    }
    geometry.getAttribute('position').needsUpdate = true;
  };
  return { rain, update };
}

function createRealTraffic(carScene: THREE.Group) {
  const root = new THREE.Group();
  root.name = 'Real CarConcept two-way window traffic';
  const road = architecturalMesh(
    new THREE.PlaneGeometry(15, 3.2),
    new THREE.MeshStandardMaterial({ color: 0x171b21, roughness: 0.92, metalness: 0.04 })
  );
  road.name = 'Exterior asphalt road';
  road.rotation.x = -Math.PI / 2;
  road.position.set(0, 1.66, -4.85);
  road.castShadow = false;
  road.receiveShadow = false;
  root.add(road);

  const normalizedCar = normalizeModel(carScene, { width: 1.3, rotationY: Math.PI / 2 });
  const configs = [
    { direction: 1, startX: -2.6, speed: 0.54, z: -3.95 },
    { direction: -1, startX: 1.75, speed: 0.66, z: -4.75 },
  ];
  const vehicles = configs.map((config, index) => {
    const vehicle = normalizedCar.root.clone(true);
    vehicle.name = `CarConcept ${index + 1} ${config.direction > 0 ? 'eastbound' : 'westbound'}`;
    vehicle.position.set(config.startX, 1.665, config.z);
    vehicle.rotation.y = config.direction > 0 ? 0 : Math.PI;
    vehicle.traverse((object) => {
      if (!(object instanceof THREE.Mesh)) return;
      object.castShadow = false;
      object.receiveShadow = false;
      const materials = Array.isArray(object.material) ? object.material : [object.material];
      materials.forEach((material) => {
        if (material instanceof THREE.MeshStandardMaterial) material.envMapIntensity = 0.68;
      });
    });
    root.add(vehicle);
    return { vehicle, ...config };
  });

  const update = (delta: number) => {
    vehicles.forEach(({ vehicle, direction, speed }) => {
      vehicle.position.x += direction * speed * delta;
      if (direction > 0 && vehicle.position.x > 5.6) vehicle.position.x = -5.6 - speed * 2;
      if (direction < 0 && vehicle.position.x < -5.6) vehicle.position.x = 5.6 + speed * 2;
    });
  };
  return { root, update };
}

function createModernKeyboard() {
  const root = new THREE.Group();
  root.name = 'Modern low profile keyboard in front of display';
  const base = architecturalMesh(
    new RoundedBoxGeometry(1.48, 0.07, 0.48, 2, 0.02),
    new THREE.MeshStandardMaterial({ color: 0x343a40, roughness: 0.46, metalness: 0.34 })
  );
  base.position.y = 0.035;
  root.add(base);
  const keyGeometry = new RoundedBoxGeometry(0.082, 0.032, 0.062, 1, 0.007);
  const keyMaterial = new THREE.MeshStandardMaterial({ color: 0x737d86, roughness: 0.54, metalness: 0.16 });
  const keys = new THREE.InstancedMesh(keyGeometry, keyMaterial, 70);
  const transform = new THREE.Object3D();
  for (let row = 0; row < 5; row += 1) {
    for (let column = 0; column < 14; column += 1) {
      transform.position.set((column - 6.5) * 0.096, 0.088, (row - 2) * 0.079);
      transform.updateMatrix();
      keys.setMatrixAt(row * 14 + column, transform.matrix);
    }
  }
  keys.instanceMatrix.needsUpdate = true;
  keys.castShadow = true;
  keys.receiveShadow = true;
  root.add(keys);
  return root;
}

function createWallPosters() {
  const root = new THREE.Group();
  root.name = 'Five taped official movie posters on the left side wall';
  const loader = new THREE.TextureLoader();
  let disposed = false;
  const posterLayout = [
    { y: 4.1, z: -3.2 }, { y: 4.1, z: -2.1 }, { y: 4.1, z: -1 },
    { y: 2.45, z: -2.65 }, { y: 2.45, z: -1.55 },
  ];
  MOVIE_LIST.items.forEach((movie, index) => {
    const poster = new THREE.Group();
    poster.name = `${movie.name} poster with four tape corners`;
    poster.position.set(-6.88, posterLayout[index].y, posterLayout[index].z);
    poster.rotation.y = Math.PI / 2;
    poster.rotation.z = (index - 2) * 0.018;
    poster.scale.setScalar(1.6);
    poster.userData.quote = { type: 'movie', index };
    const paper = architecturalMesh(
      new THREE.BoxGeometry(0.58, 0.84, 0.014),
      new THREE.MeshStandardMaterial({ color: 0xf0e7d7, roughness: 0.94 })
    );
    const coverMaterial = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.82 });
    const cover = architecturalMesh(new THREE.PlaneGeometry(0.52, 0.78), coverMaterial);
    cover.position.z = 0.008;
    cover.castShadow = false;
    loader.load(movie.cover, (texture) => {
      if (disposed) {
        texture.dispose();
        return;
      }
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.anisotropy = 4;
      coverMaterial.map = texture;
      coverMaterial.needsUpdate = true;
    });
    poster.add(paper, cover);
    const tapeMaterial = new THREE.MeshStandardMaterial({ color: 0xe3d8b7, roughness: 0.76 });
    for (const x of [-0.24, 0.24]) {
      for (const y of [-0.37, 0.37]) {
        const tape = architecturalMesh(new THREE.BoxGeometry(0.11, 0.035, 0.012), tapeMaterial);
        tape.name = 'tape corner';
        tape.position.set(x, y, 0.017);
        tape.rotation.z = x * y > 0 ? 0.22 : -0.22;
        poster.add(tape);
      }
    }
    root.add(poster);
  });
  markAction(root, 'media');
  return {
    root,
    dispose: () => {
      disposed = true;
    },
  };
}

function createStackedBooks() {
  const root = new THREE.Group();
  root.name = 'Horizontal stacked books with individual covers and page blocks';
  const palette = [0x32453f, 0x713d32, 0x2d3f5c, 0x795b32, 0x49384f, 0x3e5660, 0x695044];
  const stacks = [
    { x: 1.95, z: -0.35, count: 5 },
  ];
  let bookIndex = 0;
  stacks.forEach((stack, stackIndex) => {
    for (let index = 0; index < stack.count; index += 1) {
      const book = new THREE.Group();
      book.name = `Flat book ${bookIndex + 1} with page thickness`;
      const width = 1.08 + (bookIndex % 3) * 0.07;
      const depth = 0.72 + (bookIndex % 2) * 0.08;
      const pages = architecturalMesh(
        new RoundedBoxGeometry(width - 0.035, 0.105, depth - 0.025, 1, 0.006),
        new THREE.MeshStandardMaterial({ color: 0xe4d9bd, roughness: 0.9 })
      );
      pages.position.y = 0.066;
      const coverMaterial = new THREE.MeshStandardMaterial({ color: palette[bookIndex], roughness: 0.72 });
      const lower = architecturalMesh(new RoundedBoxGeometry(width, 0.022, depth, 1, 0.005), coverMaterial);
      lower.position.y = 0.011;
      const upper = architecturalMesh(new RoundedBoxGeometry(width, 0.022, depth, 1, 0.005), coverMaterial);
      upper.position.y = 0.122;
      const listIndex = bookIndex % BOOK_LIST.items.length;
      const spine = architecturalMesh(
        new THREE.PlaneGeometry(width * 0.94, 0.105),
        new THREE.MeshBasicMaterial({ map: createBookSpineTexture(BOOK_LIST.items[listIndex].name, palette[bookIndex]) })
      );
      spine.name = 'Book spine with actual title';
      spine.rotation.y = 0;
      spine.position.set(0, 0.066, depth / 2 + 0.003);
      book.add(pages, lower, upper, spine);
      book.userData.quote = { type: 'book', index: listIndex };
      book.position.set(stack.x + (index % 2) * 0.035, TABLE_HEIGHT + index * 0.145, stack.z);
      book.rotation.y = 0.08 + stackIndex * 0.02;
      root.add(book);
      bookIndex += 1;
    }
  });
  markAction(root, 'media');
  return root;
}

function createNotebookTextTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 640;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Notebook handwriting canvas is unavailable');
  context.fillStyle = '#eee2c5';
  context.fillRect(0, 0, 512, 640);
  context.strokeStyle = 'rgba(118, 137, 145, 0.3)';
  context.lineWidth = 2;
  for (let y = 92; y < 620; y += 64) {
    context.beginPath();
    context.moveTo(28, y);
    context.lineTo(484, y);
    context.stroke();
  }
  context.fillStyle = '#3d3328';
  context.font = '42px "Ma Shan Zheng"';
  context.fillText('歌词手记', 42, 62);
  context.font = '34px "Ma Shan Zheng"';
  const lines = ['那是⼀个炎热的夏天', '河⽔在城中缓缓流过', '⾏⼈在桥下往来穿梭', '当我站在桥头 望向天边', '才发现 ⽉亮已经若隐若现'];
  lines.forEach((line, index) => context.fillText(line, 42, 142 + index * 82, 450));
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

function createNotebook() {
  const root = new THREE.Group();
  root.name = 'Handwritten lyrics notebook beside cassette';
  const cover = architecturalMesh(
    new RoundedBoxGeometry(0.58, 0.045, 0.76, 2, 0.012),
    new THREE.MeshStandardMaterial({ color: 0x5b3d2e, roughness: 0.82 })
  );
  cover.position.y = 0.0225;
  const paper = architecturalMesh(
    new THREE.PlaneGeometry(0.53, 0.7),
    new THREE.MeshStandardMaterial({ map: createNotebookTextTexture(), roughness: 0.94 })
  );
  paper.rotation.x = -Math.PI / 2;
  paper.position.y = 0.052;
  root.add(cover, paper);
  const pencil = architecturalMesh(
    new THREE.CylinderGeometry(0.012, 0.012, 0.48, 8),
    new THREE.MeshStandardMaterial({ color: 0x2c3032, roughness: 0.5 })
  );
  pencil.rotation.z = Math.PI / 2;
  pencil.position.set(0, 0.045, -0.46);
  root.add(pencil);
  root.position.set(-5.8, SIDE_TABLE_HEIGHT, 1.9);
  root.rotation.y = -0.14;
  markAction(root, 'lyrics');
  return root;
}

function createPhotoFrame(texture: THREE.Texture, action: 'personalPhoto' | 'catPhoto') {
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  const root = new THREE.Group();
  root.name = action === 'personalPhoto' ? 'Personal portrait frame' : 'American shorthair portrait frame';
  const frame = architecturalMesh(
    new THREE.BoxGeometry(0.46, 0.82, 0.055),
    new THREE.MeshStandardMaterial({ color: 0x5b4434, roughness: 0.42, metalness: 0.12 })
  );
  frame.position.set(0, 0.41, 0);
  const photo = architecturalMesh(
    new THREE.PlaneGeometry(0.38, 0.7),
    new THREE.MeshStandardMaterial({ map: texture, roughness: 0.56, metalness: 0 })
  );
  photo.position.set(0, 0.41, 0.029);
  photo.castShadow = false;
  root.add(frame, photo);
  root.scale.setScalar(0.85);
  root.rotation.y = action === 'personalPhoto' ? -0.12 : 0.16;
  markAction(root, action);
  return root;
}

function createDeskEnvelope() {
  const root = new THREE.Group();
  root.name = 'Sealed letter envelope on desk';

  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 352;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Canvas 2D context is unavailable');
  context.fillStyle = '#f3ecdc';
  context.fillRect(0, 0, 512, 352);
  context.strokeStyle = 'rgba(148, 126, 96, 0.38)';
  context.lineWidth = 2;
  context.beginPath();
  context.moveTo(0, 0);
  context.lineTo(256, 196);
  context.lineTo(512, 0);
  context.moveTo(0, 352);
  context.lineTo(206, 168);
  context.moveTo(512, 352);
  context.lineTo(306, 168);
  context.stroke();
  context.fillStyle = '#4a3b2c';
  context.font = '42px "Ma Shan Zheng", "Kaiti SC", Kaiti, serif';
  context.fillText('For You', 42, 306);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;

  const body = architecturalMesh(
    new RoundedBoxGeometry(0.66, 0.014, 0.44, 2, 0.004),
    new THREE.MeshStandardMaterial({ color: 0xe6dcc8, roughness: 0.86 })
  );
  body.position.y = 0.007;

  const top = architecturalMesh(
    new THREE.PlaneGeometry(0.655, 0.435),
    new THREE.MeshStandardMaterial({ map: texture, roughness: 0.88 })
  );
  top.rotation.x = -Math.PI / 2;
  top.position.y = 0.0145;
  top.castShadow = false;

  const flapShape = new THREE.Shape();
  flapShape.moveTo(-0.325, -0.215);
  flapShape.lineTo(0.325, -0.215);
  flapShape.lineTo(0, 0.03);
  flapShape.closePath();
  const flap = architecturalMesh(
    new THREE.ShapeGeometry(flapShape),
    new THREE.MeshStandardMaterial({ color: 0xf7f0e2, roughness: 0.84, side: THREE.DoubleSide })
  );
  flap.rotation.x = -Math.PI / 2;
  flap.position.y = 0.016;

  const waxMaterial = new THREE.MeshStandardMaterial({ color: 0x8c2626, roughness: 0.42, metalness: 0.08 });
  const seal = architecturalMesh(new THREE.CylinderGeometry(0.046, 0.052, 0.012, 24), waxMaterial);
  seal.position.set(0, 0.021, 0.02);
  const stamp = architecturalMesh(new THREE.TorusGeometry(0.028, 0.0035, 6, 20), waxMaterial);
  stamp.rotation.x = Math.PI / 2;
  stamp.position.set(0, 0.0275, 0.02);

  const hitBox = new THREE.Mesh(
    new THREE.BoxGeometry(0.74, 0.09, 0.52),
    new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })
  );
  hitBox.position.y = 0.04;

  root.add(body, top, flap, seal, stamp, hitBox);
  markAction(root, 'letter');
  return root;
}

export async function loadHighQualityScene(
  renderer: THREE.WebGLRenderer,
  mobile: boolean,
  isActive: () => boolean = () => true,
  onProgress?: (progress: number) => void
): Promise<HighQualityScene> {
  await ensureRoomHandwritingFont();
  if (!isActive()) {
    const cancellation = new Error('High quality scene build was cancelled');
    cancellation.name = 'AbortError';
    throw cancellation;
  }
  const gltfLoader = new GLTFLoader();
  const rgbeLoader = new RGBELoader();
  const textureLoader = new THREE.TextureLoader();
  const requests = [
    gltfLoader.loadAsync(ROOM_ASSETS.models.car),
    gltfLoader.loadAsync(ROOM_ASSETS.models.lamp),
    gltfLoader.loadAsync(ROOM_ASSETS.models.plant),
    rgbeLoader.loadAsync(ROOM_ASSETS.hdr.city),
    rgbeLoader.loadAsync(ROOM_ASSETS.hdr.studio),
    textureLoader.loadAsync('/images/personal-photo-1600.jpg'),
    textureLoader.loadAsync('/images/cat-photo-1600.jpg'),
  ] as const;
  let completed = 0;
  const trackedRequests = requests.map((request) => request.then((value) => {
    completed += 1;
    if (isActive()) onProgress?.(Math.round((completed / requests.length) * 100));
    return value;
  }));
  const results = await Promise.allSettled(trackedRequests);
  const failure = results.find((result) => result.status === 'rejected');
  if (failure) {
    results.forEach((result) => {
      if (result.status !== 'fulfilled') return;
      const value = result.value;
      if (value instanceof THREE.Texture) value.dispose();
      else disposeObjectGraph(value.scene);
    });
    throw failure.reason;
  }
  const values = results.map((result) => result.status === 'fulfilled' ? result.value : null);
  const carAsset = values[0] as { scene: THREE.Group };
  const lampAsset = values[1] as { scene: THREE.Group };
  const plantAsset = values[2] as { scene: THREE.Group };
  const cityTexture = values[3] as THREE.Texture;
  const studioTexture = values[4] as THREE.Texture;
  const personalPhotoTexture = values[5] as THREE.Texture;
  const catPhotoTexture = values[6] as THREE.Texture;

  if (!isActive()) {
    disposeObjectGraph(carAsset.scene);
    disposeObjectGraph(lampAsset.scene);
    disposeObjectGraph(plantAsset.scene);
    cityTexture.dispose();
    studioTexture.dispose();
    personalPhotoTexture.dispose();
    catPhotoTexture.dispose();
    const cancellation = new Error('High quality scene build was cancelled');
    cancellation.name = 'AbortError';
    throw cancellation;
  }

  const root = new THREE.Group();
  root.name = 'High fidelity modern study';
  const interactive: THREE.Object3D[] = [];
  const architecture = createArchitecture(mobile);
  const traffic = createRealTraffic(carAsset.scene);
  const { group: exteriorSpace, bakedSky } = createSpaceEnvironment(mobile, 1, renderer);
  exteriorSpace.name = 'Exterior space beyond window';
  exteriorSpace.visible = false;
  root.add(architecture.root, architecture.rain.rain, traffic.root, exteriorSpace);
  interactive.push(...architecture.glass);

  const table = createWhiteTDesk(TABLE_HEIGHT);
  prepareModel(table, mobile);
  root.add(table);

  const computerTower = createComputerTower();
  computerTower.root.position.set(-1.95, TABLE_HEIGHT, -0.3);
  root.add(computerTower.root);
  root.add(createCurtains());

  const chair = createModernOfficeChair();
  chair.position.set(-0.4, 0, 1.85);
  chair.rotation.y = -0.45;
  chair.scale.set(1.25, 1.45, 1.25);
  prepareModel(chair, mobile);
  interactive.push(chair);
  root.add(chair);

  const screen = createRetroComputerScreen();
  const modernComputer = createModernDisplay(screen.material);
  modernComputer.root.position.set(-0.45, TABLE_HEIGHT, -0.46);
  prepareModel(modernComputer.root, mobile);
  const screenMesh = modernComputer.screenMesh;
  const keyboard = createModernKeyboard();
  keyboard.position.set(0, 0, 0.82);
  modernComputer.root.add(keyboard);
  markAction(modernComputer.root, 'about');
  interactive.push(modernComputer.root);
  root.add(modernComputer.root);

  const lamp = normalizeModel(lampAsset.scene, { height: 1.65, rotationY: Math.PI / 2 });
  lamp.root.name = 'Real articulated desk lamp';
  lamp.root.position.set(2.85, TABLE_HEIGHT, -0.15);
  prepareModel(lamp.root, mobile);
  const lampMaterials: THREE.MeshStandardMaterial[] = [];
  let bulbMesh: THREE.Mesh | null = null;
  lamp.root.traverse((object) => {
    if (!(object instanceof THREE.Mesh)) return;
    const materials = Array.isArray(object.material) ? object.material : [object.material];
    materials.forEach((material) => {
      if (material.name.includes('desk_lamp_arm_01_light') && material instanceof THREE.MeshStandardMaterial) {
        lampMaterials.push(material);
        bulbMesh = object;
      }
    });
  });
  markAction(lamp.root, 'lamp');
  interactive.push(lamp.root);
  root.add(lamp.root);

  const plant = normalizeModel(plantAsset.scene, { height: 1, rotationY: 0.4 });
  plant.root.name = 'Real potted plant';
  plant.root.position.set(-2.65, TABLE_HEIGHT, -0.42);
  prepareModel(plant.root, mobile);
  root.add(plant.root);

  const largePlant = plant.root.clone(true);
  largePlant.name = 'Large floor plant in the upper right corner';
  largePlant.scale.multiplyScalar(2.6);
  largePlant.position.set(2.75, 0, -2.25);
  largePlant.rotation.y = -0.35;
  prepareModel(largePlant, mobile);
  root.add(largePlant);

  const posters = createWallPosters();
  interactive.push(posters.root);
  root.add(posters.root);

  const stackedBooks = createStackedBooks();
  interactive.push(stackedBooks);
  root.add(stackedBooks);

  const sideTable = createSideTable(SIDE_TABLE_HEIGHT);
  sideTable.position.set(-5.5, 0, 1.45);
  sideTable.rotation.y = 0;
  root.add(sideTable);

  const notebook = createNotebook();
  interactive.push(notebook);
  root.add(notebook);

  const turntable = createTurntable();
  turntable.position.set(-5.8, SIDE_TABLE_HEIGHT, 1);
  interactive.push(turntable);
  root.add(turntable);

  const photo = createPhotoFrame(personalPhotoTexture, 'personalPhoto');
  photo.position.set(0.68, TABLE_HEIGHT, 1.02);
  interactive.push(photo);
  root.add(photo);
  const catPhoto = createPhotoFrame(catPhotoTexture, 'catPhoto');
  catPhoto.position.set(1.14, TABLE_HEIGHT, 0.96);
  interactive.push(catPhoto);
  root.add(catPhoto);

  const envelope = createDeskEnvelope();
  envelope.position.set(-2.42, TABLE_HEIGHT + 0.002, 0.42);
  envelope.rotation.y = 0.18;
  interactive.push(envelope);
  root.add(envelope);

  const hemisphere = new THREE.HemisphereLight(0xb8c7d8, 0x8a7964, 0.68);
  root.add(hemisphere);
  const windowLight = new THREE.DirectionalLight(0xa6c8ec, 1.18);
  windowLight.position.set(-3.5, 5.8, -4.5);
  windowLight.target.position.set(0, 1.1, 0.4);
  windowLight.castShadow = !mobile;
  windowLight.shadow.mapSize.set(1536, 1536);
  windowLight.shadow.camera.left = -5;
  windowLight.shadow.camera.right = 5;
  windowLight.shadow.camera.top = 6;
  windowLight.shadow.camera.bottom = -3;
  windowLight.shadow.camera.near = 0.5;
  windowLight.shadow.camera.far = 18;
  windowLight.shadow.bias = -0.00035;
  windowLight.shadow.normalBias = 0.025;
  root.add(windowLight, windowLight.target);

  const warmFill = new THREE.DirectionalLight(0xffe0bd, 0.42);
  warmFill.position.set(4, 4.5, 6);
  warmFill.target.position.set(0, 1.5, 0);
  root.add(warmFill, warmFill.target);

  lamp.root.updateWorldMatrix(true, true);
  const bulbPosition = bulbMesh
    ? new THREE.Box3().setFromObject(bulbMesh).getCenter(new THREE.Vector3())
    : new THREE.Vector3(-2.58, TABLE_HEIGHT + 1.15, 0.32);
  const lampLight = new THREE.SpotLight(0xffb76b, 0, 7, 0.82, 0.86, 2);
  lampLight.position.copy(bulbPosition);
  lampLight.target.position.set(
    THREE.MathUtils.lerp(bulbPosition.x, 0, 0.75),
    TABLE_HEIGHT + 0.03,
    bulbPosition.z + 0.85
  );
  lampLight.castShadow = !mobile;
  lampLight.shadow.mapSize.set(1024, 1024);
  lampLight.shadow.camera.near = 0.08;
  lampLight.shadow.camera.far = 8;
  lampLight.shadow.bias = -0.00025;
  lampLight.shadow.normalBias = 0.015;
  const bulbLight = new THREE.PointLight(0xffc281, 0, 3.8, 2);
  bulbLight.position.copy(bulbPosition);
  root.add(lampLight, lampLight.target, bulbLight);

  const screenGlow = new THREE.PointLight(0xf0f0e8, 0.42, 2.8, 2);
  screenGlow.position.set(-0.62, TABLE_HEIGHT + 0.86, 0.45);
  root.add(screenGlow);

  const ensureActive = () => {
    if (isActive()) return;
    disposeObjectGraph(root);
    cityTexture.dispose();
    studioTexture.dispose();
    const cancellation = new Error('High quality scene renderer upload was cancelled');
    cancellation.name = 'AbortError';
    throw cancellation;
  };

  ensureActive();
  cityTexture.mapping = THREE.EquirectangularReflectionMapping;
  studioTexture.mapping = THREE.EquirectangularReflectionMapping;
  ensureActive();
  renderer.initTexture(cityTexture);
  ensureActive();
  renderer.initTexture(studioTexture);
  ensureActive();

  const setLamp = (level: number) => {
    lampLight.intensity = THREE.MathUtils.lerp(0, 85, level);
    bulbLight.intensity = THREE.MathUtils.lerp(0, 6, level);
    lampMaterials.forEach((material) => {
      material.emissiveIntensity = THREE.MathUtils.lerp(0.025, 3.8, level);
    });
  };
  setLamp(0);

  let hoveredRoot: THREE.Object3D | null = null;
  const hoverSaved = new Map<THREE.MeshStandardMaterial, { color: number; intensity: number }>();
  const hoverMaterials: THREE.MeshStandardMaterial[] = [];
  const clearHover = () => {
    hoverSaved.forEach((saved, material) => {
      material.emissive.setHex(saved.color);
      material.emissiveIntensity = saved.intensity;
    });
    hoverSaved.clear();
    hoverMaterials.length = 0;
  };
  const setHovered = (target: THREE.Object3D | null) => {
    if (hoveredRoot === target) return;
    clearHover();
    hoveredRoot = target;
    if (!target || target === chair || target === lamp.root) return;
    target.traverse((object) => {
      if (!(object instanceof THREE.Mesh)) return;
      const list = Array.isArray(object.material) ? object.material : [object.material];
      list.forEach((material) => {
        if (!(material instanceof THREE.MeshStandardMaterial)) return;
        if (material.emissiveMap || material.transparent || material.emissiveIntensity > 0.5 || hoverSaved.has(material)) return;
        hoverSaved.set(material, { color: material.emissive.getHex(), intensity: material.emissiveIntensity });
        material.emissive.setHex(0x1d2b3f);
        material.emissiveIntensity = 0.5;
        hoverMaterials.push(material);
      });
    });
  };

  let disposed = false;
  return {
    root,
    interactive,
    chair,
    catPhoto,
    background: cityTexture,
    environment: studioTexture,
    setLamp,
    setHovered,
    setWindowOpen: (progress) => {
      architecture.setWindowOpen(progress);
      exteriorSpace.visible = progress > 0.02;
      traffic.root.visible = progress < 0.06;
      architecture.rain.rain.visible = progress < 0.04;
    },
    setChannel: (channel) => {
      screen.setChannel(channel);
      screenMesh.userData.channel = channel;
    },
    update: (time, delta) => {
      screen.update(time);
      computerTower.update(time);
      architecture.rain.update(delta);
      traffic.update(delta);
      if (hoverMaterials.length > 0) {
        const glow = 0.42 + Math.sin(time * 0.005) * 0.12;
        hoverMaterials.forEach((material) => {
          material.emissiveIntensity = glow;
        });
      }
    },
    dispose: () => {
      if (disposed) return;
      disposed = true;
      clearHover();
      posters.dispose();
      bakedSky?.dispose();
      disposeObjectGraph(root);
      cityTexture.dispose();
      studioTexture.dispose();
    },
  };
}
