import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/examples/jsm/postprocessing/GTAOPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { loadHighQualityScene } from './highQualityScene';
import type { HighQualityScene } from './highQualityScene';
import { getHomeComposition, getHomeFov, HOME_OFFSET } from './roomCamera';
import { CHAIR_GROUND_PLANE } from './chairDrag';
import { createChairMotion } from './chairMotion';
import type { RoomAction, RoomActionOrigin, RoomChannel, RoomFocusTarget, RoomQuote, RoomChairPosition } from './types';

export type RoomCanvasProps = {
  loFi: boolean;
  lampOn: boolean;
  focusTarget: RoomFocusTarget;
  channel: RoomChannel;
  catPulse: number;
  spaceActive: boolean;
  spaceOrigin: RoomActionOrigin | null;
  onAction: (action: RoomAction, quote?: RoomQuote, origin?: RoomActionOrigin) => void;
  onChairMove?: (position: RoomChairPosition) => void;
  onReady?: () => void;
  onProgress?: (progress: number) => void;
  onError?: () => void;
};

type RoomState = Pick<RoomCanvasProps, 'loFi' | 'lampOn' | 'focusTarget' | 'channel' | 'catPulse' | 'spaceActive' | 'spaceOrigin'>;
type RoomController = { update: (next: RoomState) => void };
type DragState = {
  pointerId: number;
  startX: number;
  startY: number;
  yaw: number;
  pitch: number;
  startHome: THREE.Vector3;
  maxDisplacement: number;
};
type ChairDragState = {
  pointerId: number;
  offset: THREE.Vector3;
};

const LAMP_TRANSITION_MS = 320;
const WINDOW_ENTER_MS = 1750;
const WINDOW_EXIT_MS = 1300;
const actions = new Set<RoomAction>(['about', 'media', 'works', 'thoughts', 'cat', 'lamp', 'zoom', 'lyrics', 'personalPhoto', 'catPhoto', 'radio', 'nextTrack', 'space', 'letter']);

export default function RoomCanvas({
  loFi,
  lampOn,
  focusTarget,
  channel,
  catPulse,
  spaceActive,
  spaceOrigin,
  onAction,
  onChairMove,
  onReady,
  onProgress,
  onError,
}: RoomCanvasProps) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const controllerRef = useRef<RoomController | null>(null);
  const onActionRef = useRef(onAction);
  const onChairMoveRef = useRef(onChairMove);
  const onReadyRef = useRef(onReady);
  const onProgressRef = useRef(onProgress);
  const onErrorRef = useRef(onError);
  const initialStateRef = useRef<RoomState>({ loFi, lampOn, focusTarget, channel, catPulse, spaceActive, spaceOrigin });

  useEffect(() => {
    onActionRef.current = onAction;
  }, [onAction]);

  useEffect(() => {
    onChairMoveRef.current = onChairMove;
  }, [onChairMove]);

  useEffect(() => {
    onReadyRef.current = onReady;
  }, [onReady]);

  useEffect(() => {
    onProgressRef.current = onProgress;
  }, [onProgress]);

  useEffect(() => {
    onErrorRef.current = onError;
  }, [onError]);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    const state: RoomState = { ...initialStateRef.current };
    const orbit = { yaw: 0, pitch: 0 };
    const orbitGoal = { yaw: 0, pitch: 0 };
    const homeBaseTarget = new THREE.Vector3(0.7, 1.85, 0.15);
    const homeTarget = homeBaseTarget.clone();
    const homePan = new THREE.Vector3();
    const panGoal = new THREE.Vector3();
    const panVelocity = new THREE.Vector3();
    let zoomGoal = 0;
    let zoomCurrent = 0;
    let frameDelta = 1 / 60;
    let lastDragAt = 0;
    let hoveredRoot: THREE.Object3D | null = null;
    let lastHoverAt = 0;
    const lastHoverPoint = { x: -100, y: -100 };
    const interactiveSet = new Set<THREE.Object3D>();
    const activePointers = new Map<number, { x: number; y: number }>();
    let pinch: { startDist: number; startZoom: number; startMidX: number; startMidY: number; startPan: THREE.Vector3 } | null = null;
    let multiTouchGesture = false;
    let panBoundsX = 1.8;
    let panBoundsZ = 1.4;
    let baseFov = 38;

    const getZoomLimits = () => (baseFov > 40 ? { min: -0.58, max: 0.75 } : { min: -0.16, max: 0.3 });

    const getWorldPerPixel = () => {
      const distance = camera ? Math.max(2, camera.position.distanceTo(lookTarget)) : 9;
      const height = renderer?.domElement.clientHeight || window.innerHeight || 800;
      const fov = camera?.fov ?? baseFov;
      return (2 * distance * Math.tan(THREE.MathUtils.degToRad(fov * 0.5)) / height) * 0.85;
    };

    const zoomTarget = new THREE.Vector3(-0.45, 2.57, -0.41);
    const cassetteTarget = new THREE.Vector3(-5.8, 2.25, 1);
    const lookTarget = homeTarget.clone();
    const baseOffset = HOME_OFFSET.clone();
    const baseSpherical = new THREE.Spherical().setFromVector3(baseOffset);
    const baseTheta = baseSpherical.theta;
    const basePhi = baseSpherical.phi;
    const workingSpherical = new THREE.Spherical();
    const workingOffset = new THREE.Vector3();
    const desiredHome = new THREE.Vector3();
    const desiredZoom = new THREE.Vector3();
    const desiredCassette = new THREE.Vector3();
    const desiredPosition = new THREE.Vector3();
    const desiredLook = new THREE.Vector3();
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    const cleanupCallbacks: Array<() => void> = [];

    let renderer: THREE.WebGLRenderer | null = null;
    let composer: EffectComposer | null = null;
    let scene: THREE.Scene | null = null;
    let camera: THREE.PerspectiveCamera | null = null;
    let study: HighQualityScene | null = null;
    let resizeObserver: ResizeObserver | null = null;
    let drag: DragState | null = null;
    let chairDrag: ChairDragState | null = null;
    let chairMotion: ReturnType<typeof createChairMotion> | null = null;
    let chairMotionActive = false;
    let motionDatasetFrame = 0;
    let frameId: number | null = null;
    let catTimer: number | null = null;
    let catPulseStarted: number | null = null;
    let queuedCatPulse = false;
    let lampLevel = state.lampOn ? 1 : 0;
    let lampTransition: { startedAt: number; from: number; to: number } | null = null;
    let windowProgress = 0;
    let windowTransition: { startedAt: number; from: number; to: number; duration: number } | null = null;
    let windowPaneX = 0;
    const windowHomePos = new THREE.Vector3();
    const windowHomeLook = new THREE.Vector3();
    const windowMidPos = new THREE.Vector3();
    const windowApproachPos = new THREE.Vector3();
    const windowThroughPos = new THREE.Vector3();
    const windowThroughLook = new THREE.Vector3();
    const windowFlightCurve = new THREE.CatmullRomCurve3(
      [windowHomePos, windowMidPos, windowApproachPos, windowThroughPos],
      false,
      'centripetal'
    );
    let fitScale = 1;
    let lastTime = performance.now();
    let disposed = false;

    const shouldPause = () => (
      (state.loFi || (state.spaceActive && windowProgress >= 1)) &&
      !chairMotionActive &&
      windowTransition === null
    );

    const cleanup = () => {
      if (disposed) return;
      disposed = true;
      if (frameId !== null) {
        window.cancelAnimationFrame(frameId);
        frameId = null;
      }
      if (catTimer !== null) {
        window.clearTimeout(catTimer);
        catTimer = null;
      }
      cleanupCallbacks.splice(0).forEach((remove) => remove());
      resizeObserver?.disconnect();
      resizeObserver = null;
      drag = null;
      chairDrag = null;
      chairMotion = null;
      chairMotionActive = false;
      controllerRef.current = null;
      if (scene) {
        scene.background = null;
        scene.environment = null;
      }
      study?.dispose();
      study = null;
      if (composer) {
        composer.passes.forEach((pass) => pass.dispose());
        composer.dispose();
        composer = null;
      }
      if (renderer) {
        const canvas = renderer.domElement;
        renderer.dispose();
        renderer.forceContextLoss();
        canvas.remove();
      }
      renderer = null;
      scene = null;
      camera = null;
    };

    const updatePhoto = (time: number) => {
      if (!study) return;
      let bounce = 0;
      if (catPulseStarted !== null) {
        const progress = (time - catPulseStarted) / 650;
        if (progress >= 1) {
          catPulseStarted = queuedCatPulse ? time : null;
          queuedCatPulse = false;
        } else {
          bounce = Math.sin(Math.max(0, progress) * Math.PI);
        }
      }
      study.catPhoto.scale.setScalar(1 + bounce * 0.055);
    };

    const updateCamera = (alpha: number) => {
      if (!camera) return;
      if (state.loFi) {
        homePan.copy(panGoal);
        orbit.yaw = orbitGoal.yaw;
        orbit.pitch = orbitGoal.pitch;
        zoomCurrent = zoomGoal;
        panVelocity.set(0, 0, 0);
      } else {
        if (!drag && !pinch && panVelocity.lengthSq() > 1e-7) {
          panGoal.addScaledVector(panVelocity, frameDelta);
          panGoal.x = THREE.MathUtils.clamp(panGoal.x, -panBoundsX, panBoundsX);
          panGoal.z = THREE.MathUtils.clamp(panGoal.z, -panBoundsZ, panBoundsZ);
          panVelocity.multiplyScalar(Math.exp(-7.5 * frameDelta));
          if (panVelocity.lengthSq() < 1e-6) panVelocity.set(0, 0, 0);
        }
        const panEase = 1 - Math.exp(-14 * frameDelta);
        homePan.lerp(panGoal, panEase);
        orbit.yaw += (orbitGoal.yaw - orbit.yaw) * panEase;
        orbit.pitch += (orbitGoal.pitch - orbit.pitch) * panEase;
        zoomCurrent += (zoomGoal - zoomCurrent) * (1 - Math.exp(-9 * frameDelta));
      }
      homeTarget.x = THREE.MathUtils.clamp(homeBaseTarget.x + homePan.x, homeBaseTarget.x - panBoundsX, homeBaseTarget.x + panBoundsX);
      homeTarget.z = THREE.MathUtils.clamp(homeBaseTarget.z + homePan.z, homeBaseTarget.z - panBoundsZ, homeBaseTarget.z + panBoundsZ);
      if (renderer) {
        renderer.domElement.dataset.panX = homePan.x.toFixed(3);
        renderer.domElement.dataset.panZ = homePan.z.toFixed(3);
        renderer.domElement.dataset.zoom = zoomCurrent.toFixed(3);
      }

      workingSpherical.set(
        baseSpherical.radius * fitScale * (1 + zoomCurrent),
        THREE.MathUtils.clamp(basePhi + orbit.pitch, 0.65, 1.42),
        baseTheta + orbit.yaw
      );
      workingOffset.setFromSpherical(workingSpherical);
      workingOffset.y = baseOffset.y + (workingOffset.y - baseOffset.y) / fitScale;
      desiredHome.copy(homeTarget).add(workingOffset);
      const zoomDistance = 4.4 * Math.max(1, 0.78 / camera.aspect) * (1 + zoomCurrent * 0.3);
      const cassetteDistance = 3.5 * Math.max(1, 0.72 / camera.aspect) * (1 + zoomCurrent * 0.3);
      desiredZoom.set(
        zoomTarget.x + homePan.x + 0.35,
        zoomTarget.y + 0.32,
        zoomTarget.z + homePan.z + zoomDistance
      );
      desiredCassette.set(
        cassetteTarget.x + homePan.x + 0.7,
        cassetteTarget.y + 0.65,
        cassetteTarget.z + homePan.z + cassetteDistance
      );

      if (windowTransition) {
        const raw = THREE.MathUtils.clamp((performance.now() - windowTransition.startedAt) / windowTransition.duration, 0, 1);
        const eased = raw * raw * raw * (raw * (raw * 6 - 15) + 10);
        windowProgress = THREE.MathUtils.lerp(windowTransition.from, windowTransition.to, eased);
        if (raw >= 1) windowTransition = null;
      }

      if (windowProgress > 0.0001 || state.spaceActive) {
        study?.setWindowOpen(windowProgress);
        if (scene) scene.backgroundIntensity = THREE.MathUtils.lerp(0.24, 0, THREE.MathUtils.smoothstep(windowProgress, 0, 0.38));
        if (renderer) renderer.domElement.dataset.windowOpen = windowProgress.toFixed(3);
        windowFlightCurve.getPoint(THREE.MathUtils.clamp(windowProgress, 0, 1), camera.position);
        lookTarget.lerpVectors(windowHomeLook, windowThroughLook, THREE.MathUtils.smoothstep(windowProgress, 0, 1));
        const nextFov = THREE.MathUtils.lerp(baseFov, 46, THREE.MathUtils.smoothstep(windowProgress, 0.35, 1));
        if (Math.abs(camera.fov - nextFov) > 0.01) {
          camera.fov = nextFov;
          camera.updateProjectionMatrix();
        }
        camera.lookAt(lookTarget);
        return;
      }

      if (renderer && renderer.domElement.dataset.windowOpen && renderer.domElement.dataset.windowOpen !== '0.000') {
        study?.setWindowOpen(0);
        renderer.domElement.dataset.windowOpen = '0.000';
        camera.fov = state.focusTarget ? baseFov - 3 : baseFov;
        camera.updateProjectionMatrix();
      } else if (!state.loFi) {
        const focusFov = state.focusTarget ? baseFov - 3 : baseFov;
        if (Math.abs(camera.fov - focusFov) > 0.02) {
          camera.fov += (focusFov - camera.fov) * (1 - Math.exp(-6 * frameDelta));
          camera.updateProjectionMatrix();
        }
      }
      if (scene) scene.backgroundIntensity = 0.24;

      if (state.focusTarget === 'crt') {
        desiredPosition.copy(desiredZoom);
        desiredLook.copy(zoomTarget).add(homePan);
      } else if (state.focusTarget === 'cassette') {
        desiredPosition.copy(desiredCassette);
        desiredLook.copy(cassetteTarget).add(homePan);
      } else {
        desiredPosition.copy(desiredHome);
        desiredLook.copy(homeTarget);
      }
      camera.position.lerp(desiredPosition, alpha);
      lookTarget.lerp(desiredLook, alpha);
      camera.lookAt(lookTarget);
    };

    const updateLamp = (time: number) => {
      if (!study || !lampTransition) return;
      const progress = THREE.MathUtils.clamp((time - lampTransition.startedAt) / LAMP_TRANSITION_MS, 0, 1);
      lampLevel = THREE.MathUtils.lerp(
        lampTransition.from,
        lampTransition.to,
        THREE.MathUtils.smoothstep(progress, 0, 1)
      );
      study.setLamp(lampLevel);
      if (progress === 1) lampTransition = null;
    };

    const renderFrame = (time: number, snap: boolean) => {
      if (!renderer || !scene || !camera || !study || disposed) return;
      const delta = snap ? 0 : Math.min(0.05, Math.max(0.001, (time - lastTime) / 1000));
      frameDelta = snap ? 1 : delta;
      lastTime = time;
      updateLamp(time);
      const wasMotionActive = chairMotionActive;
      chairMotionActive = chairMotion?.update(delta) ?? false;
      motionDatasetFrame += 1;
      if (renderer && chairMotion && (motionDatasetFrame % 6 === 0 || (wasMotionActive && !chairMotionActive))) {
        renderer.domElement.dataset.chairMotion = JSON.stringify(chairMotion.snapshot());
        if (wasMotionActive || chairMotionActive) {
          const { x, z } = chairMotion.snapshot();
          onChairMoveRef.current?.({ x, z });
        }
      }
      if (!state.loFi) {
        study.update(time, delta);
        updatePhoto(time);
      }
      updateCamera(snap ? 1 : 1 - Math.exp(-7 * delta));
      if (chairMotionActive || wasMotionActive || lampTransition !== null || windowTransition !== null || catPulseStarted !== null) {
        renderer.shadowMap.needsUpdate = true;
      }
      if (composer) composer.render(delta);
      else renderer.render(scene, camera);
    };

    const tick = (time: number) => {
      frameId = null;
      if (disposed || shouldPause()) return;
      renderFrame(time, false);
      if (!disposed && !shouldPause()) frameId = window.requestAnimationFrame(tick);
    };

    const requestRender = () => {
      if (disposed) return;
      if (shouldPause()) {
        renderFrame(performance.now(), true);
      } else if (frameId === null) {
        lastTime = performance.now();
        frameId = window.requestAnimationFrame(tick);
      }
    };

    const applyLamp = (animate: boolean) => {
      const target = state.lampOn ? 1 : 0;
      if (!study) {
        lampLevel = target;
        return;
      }
      if (!animate) {
        lampTransition = null;
        lampLevel = target;
        study.setLamp(lampLevel);
        return;
      }
      lampTransition = { startedAt: performance.now(), from: lampLevel, to: target };
    };

    const update = (next: RoomState) => {
      const catChanged = next.catPulse !== state.catPulse;
      const loFiChanged = next.loFi !== state.loFi;
      const lampChanged = next.lampOn !== state.lampOn;
      const channelChanged = next.channel !== state.channel;
      const spaceChanged = next.spaceActive !== state.spaceActive;
      Object.assign(state, next);
      if (channelChanged) {
        study?.setChannel(state.channel);
        if (renderer) renderer.domElement.dataset.crtChannel = String(state.channel);
      }
      if (lampChanged || (loFiChanged && state.loFi)) applyLamp(!state.loFi && lampChanged);

      if (spaceChanged && camera && study) {
        if (state.spaceActive) {
          const nx = state.spaceOrigin ? (state.spaceOrigin.x / Math.max(window.innerWidth, 1)) * 2 - 1 : 0;
          windowPaneX = THREE.MathUtils.clamp(nx * 2.0, -1.7, 1.7);
          windowHomePos.copy(camera.position);
          windowHomeLook.copy(lookTarget);
          windowApproachPos.set(windowPaneX * 0.68, 3.34, -1.75);
          windowMidPos.lerpVectors(camera.position, windowApproachPos, 0.52);
          windowMidPos.y = Math.max(windowMidPos.y, 3.25);
          windowThroughPos.set(windowPaneX * 0.5, 3.38, -4.8);
          windowThroughLook.set(windowPaneX * 0.5, 3.38, -14);
          windowTransition = { startedAt: performance.now(), from: windowProgress, to: 1, duration: WINDOW_ENTER_MS };
        } else {
          windowHomePos.copy(desiredHome);
          windowHomeLook.copy(homeTarget);
          windowTransition = { startedAt: performance.now(), from: windowProgress, to: 0, duration: WINDOW_EXIT_MS };
        }
        if (state.loFi && windowTransition) {
          windowProgress = windowTransition.to;
          windowTransition = null;
          study.setWindowOpen(windowProgress);
        }
      }

      if (loFiChanged && catTimer !== null) {
        window.clearTimeout(catTimer);
        catTimer = null;
      }
      if (loFiChanged) {
        catPulseStarted = null;
        queuedCatPulse = false;
        study?.catPhoto.scale.setScalar(1);
        lastTime = performance.now();
      }

      if (catChanged) {
        if (catTimer !== null) window.clearTimeout(catTimer);
        catTimer = null;
        if (state.loFi) {
          queuedCatPulse = false;
          study?.catPhoto.scale.setScalar(1.045);
          catTimer = window.setTimeout(() => {
            catTimer = null;
            if (disposed) return;
            study?.catPhoto.scale.setScalar(1);
            renderFrame(performance.now(), true);
          }, 160);
        } else if (catPulseStarted !== null) {
          queuedCatPulse = true;
        } else {
          catPulseStarted = performance.now();
        }
      }

      if (shouldPause() && frameId !== null) {
        window.cancelAnimationFrame(frameId);
        frameId = null;
      }
      requestRender();
    };

    const pickAction = (event: PointerEvent, nextTrack = false) => {
      if (!renderer || !camera || !study || state.spaceActive || windowProgress > 0.01) return;
      const bounds = renderer.domElement.getBoundingClientRect();
      if (bounds.width === 0 || bounds.height === 0) return;
      pointer.set(
        ((event.clientX - bounds.left) / bounds.width) * 2 - 1,
        -((event.clientY - bounds.top) / bounds.height) * 2 + 1
      );
      raycaster.setFromCamera(pointer, camera);
      const hit = raycaster.intersectObjects(study.interactive, true)[0];
      let object: THREE.Object3D | null = hit?.object ?? null;
      let selectedAction: RoomAction | null = null;
      let selectedQuote: RoomQuote | undefined;
      while (object) {
        const action = object.userData.action as unknown;
        if (!selectedAction && typeof action === 'string' && actions.has(action as RoomAction)) {
          selectedAction = action as RoomAction;
        }
        selectedQuote ??= object.userData.quote as RoomQuote | undefined;
        object = object.parent;
      }
      if (selectedAction) {
        clearHover();
        const action = nextTrack && selectedAction === 'radio' ? 'nextTrack' : selectedAction;
        const origin = { x: event.clientX, y: event.clientY };
        if (event.pointerType === 'touch') {
          // Let the synthesized touch click land on the canvas before opening a dismissible overlay.
          window.setTimeout(() => {
            if (!disposed) onActionRef.current(action, selectedQuote, origin);
          }, 0);
        } else {
          onActionRef.current(action, selectedQuote, origin);
        }
      } else if (event.pointerType === 'touch') {
        window.setTimeout(() => {
          if (!disposed) onActionRef.current('blur');
        }, 0);
      } else {
        onActionRef.current('blur');
      }
    };

    const updateRayFromEvent = (event: PointerEvent) => {
      if (!renderer || !camera) return false;
      const bounds = renderer.domElement.getBoundingClientRect();
      if (bounds.width === 0 || bounds.height === 0) return false;
      pointer.set(
        ((event.clientX - bounds.left) / bounds.width) * 2 - 1,
        -((event.clientY - bounds.top) / bounds.height) * 2 + 1
      );
      raycaster.setFromCamera(pointer, camera);
      return true;
    };

    const clearHover = () => {
      if (!hoveredRoot && !renderer?.domElement.dataset.hoveredAction) return;
      hoveredRoot = null;
      study?.setHovered(null);
      if (renderer) {
        renderer.domElement.style.cursor = 'grab';
        delete renderer.domElement.dataset.hoveredAction;
      }
    };

    const updateHover = (event: PointerEvent) => {
      if (!study || !renderer || event.pointerType !== 'mouse' || state.spaceActive || windowProgress > 0.01) return;
      const now = performance.now();
      const moved = Math.hypot(event.clientX - lastHoverPoint.x, event.clientY - lastHoverPoint.y);
      if (now - lastHoverAt < 32 && moved < 3) return;
      lastHoverAt = now;
      lastHoverPoint.x = event.clientX;
      lastHoverPoint.y = event.clientY;
      if (!updateRayFromEvent(event)) return;
      const hit = raycaster.intersectObjects(study.interactive, true)[0];
      let node: THREE.Object3D | null = hit?.object ?? null;
      let root: THREE.Object3D | null = null;
      let action = '';
      while (node) {
        if (!root && interactiveSet.has(node)) root = node;
        if (!action && typeof node.userData.action === 'string') action = node.userData.action;
        node = node.parent;
      }
      if (root === study.chair) action = 'chair';
      if (root !== hoveredRoot || renderer.domElement.dataset.hoveredAction !== action) {
        hoveredRoot = root;
        study.setHovered(root);
        renderer.domElement.style.cursor = root || action ? 'pointer' : 'grab';
        if (action) renderer.domElement.dataset.hoveredAction = action;
        else delete renderer.domElement.dataset.hoveredAction;
      }
    };

    const handlePointerDown = (event: PointerEvent) => {
      if ((event.pointerType === 'mouse' && event.button !== 0) || !renderer || !study || state.spaceActive || windowProgress > 0.01) return;
      activePointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
      panVelocity.set(0, 0, 0);
      lastDragAt = performance.now();

      if (activePointers.size >= 2) {
        const [p1, p2] = [...activePointers.values()];
        pinch = {
          startDist: Math.max(10, Math.hypot(p2.x - p1.x, p2.y - p1.y)),
          startZoom: zoomGoal,
          startMidX: (p1.x + p2.x) / 2,
          startMidY: (p1.y + p2.y) / 2,
          startPan: panGoal.clone(),
        };
        multiTouchGesture = true;
        drag = null;
        chairDrag = null;
        renderer.domElement.setPointerCapture(event.pointerId);
        return;
      }

      multiTouchGesture = false;
      pinch = null;
      if (!event.isPrimary || !updateRayFromEvent(event)) return;
      const chairHit = raycaster.intersectObject(study.chair, true)[0];
      if (chairHit) {
        const groundPoint = raycaster.ray.intersectPlane(CHAIR_GROUND_PLANE, new THREE.Vector3());
        if (groundPoint) {
          chairDrag = {
            pointerId: event.pointerId,
            offset: groundPoint.clone().sub(study.chair.position),
          };
          drag = null;
          clearHover();
          chairMotion?.setTargetFromGround(groundPoint, chairDrag.offset);
          chairMotionActive = true;
          renderer.domElement.setPointerCapture(event.pointerId);
          renderer.domElement.style.cursor = 'grabbing';
          requestRender();
          onChairMoveRef.current?.({ x: study.chair.position.x, z: study.chair.position.z });
          return;
        }
      }
      drag = {
        pointerId: event.pointerId,
        startX: event.clientX,
        startY: event.clientY,
        yaw: orbitGoal.yaw,
        pitch: orbitGoal.pitch,
        startHome: homeBaseTarget.clone().add(panGoal),
        maxDisplacement: 0,
      };
      clearHover();
      renderer.domElement.style.cursor = 'grabbing';
      renderer.domElement.setPointerCapture(event.pointerId);
    };

    const handlePointerMove = (event: PointerEvent) => {
      if (activePointers.has(event.pointerId)) {
        activePointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
      }

      if (pinch && activePointers.size >= 2) {
        const [p1, p2] = [...activePointers.values()];
        const dist = Math.max(10, Math.hypot(p2.x - p1.x, p2.y - p1.y));
        const midX = (p1.x + p2.x) / 2;
        const midY = (p1.y + p2.y) / 2;
        const limits = getZoomLimits();
        zoomGoal = THREE.MathUtils.clamp(pinch.startZoom - (dist / pinch.startDist - 1) * 1.15, limits.min, limits.max);
        const wpp = getWorldPerPixel();
        const dx = midX - pinch.startMidX;
        const dy = midY - pinch.startMidY;
        const yaw = baseTheta + orbit.yaw;
        panGoal.x = THREE.MathUtils.clamp(pinch.startPan.x - dx * wpp * Math.cos(yaw) - dy * wpp * Math.sin(yaw), -panBoundsX, panBoundsX);
        panGoal.z = THREE.MathUtils.clamp(pinch.startPan.z + dx * wpp * Math.sin(yaw) - dy * wpp * Math.cos(yaw), -panBoundsZ, panBoundsZ);
        if (state.loFi) {
          zoomCurrent = zoomGoal;
          requestRender();
        }
        return;
      }

      if (chairDrag) {
        if (chairDrag.pointerId !== event.pointerId || !study) return;
        if (!updateRayFromEvent(event)) return;
        const groundPoint = raycaster.ray.intersectPlane(CHAIR_GROUND_PLANE, new THREE.Vector3());
        if (groundPoint) {
          chairMotion?.setTargetFromGround(groundPoint, chairDrag.offset);
          chairMotionActive = true;
          requestRender();
        }
        return;
      }
      if (!drag) {
        updateHover(event);
        return;
      }
      if (drag.pointerId !== event.pointerId) return;
      const deltaX = event.clientX - drag.startX;
      const deltaY = event.clientY - drag.startY;
      drag.maxDisplacement = Math.max(drag.maxDisplacement, Math.hypot(deltaX, deltaY));
      const now = performance.now();
      const dt = Math.max(0.008, (now - lastDragAt) / 1000);
      lastDragAt = now;
      orbitGoal.yaw = THREE.MathUtils.clamp(drag.yaw + deltaX * 0.0014, -0.22, 0.22);
      orbitGoal.pitch = THREE.MathUtils.clamp(drag.pitch + deltaY * 0.0014, -0.1, 0.1);
      const wpp = getWorldPerPixel();
      const gx = -deltaX * wpp;
      const gz = -deltaY * wpp;
      const yaw = baseTheta + orbit.yaw;
      const startPanX = drag.startHome.x - homeBaseTarget.x;
      const startPanZ = drag.startHome.z - homeBaseTarget.z;
      const nextX = THREE.MathUtils.clamp(startPanX + gx * Math.cos(yaw) + gz * Math.sin(yaw), -panBoundsX, panBoundsX);
      const nextZ = THREE.MathUtils.clamp(startPanZ - gx * Math.sin(yaw) + gz * Math.cos(yaw), -panBoundsZ, panBoundsZ);
      panVelocity.set(((nextX - panGoal.x) / dt) * 0.32, 0, ((nextZ - panGoal.z) / dt) * 0.32);
      panVelocity.clampLength(0, 4);
      panGoal.set(nextX, 0, nextZ);
      if (state.loFi) requestRender();
    };

    const handlePointerUp = (event: PointerEvent) => {
      activePointers.delete(event.pointerId);
      if (pinch) {
        if (activePointers.size < 2) pinch = null;
        if (activePointers.size === 0) multiTouchGesture = false;
        if (renderer?.domElement.hasPointerCapture(event.pointerId)) {
          renderer.domElement.releasePointerCapture(event.pointerId);
        }
        return;
      }
      if (chairDrag) {
        if (chairDrag.pointerId !== event.pointerId) return;
        chairDrag = null;
        if (renderer?.domElement.hasPointerCapture(event.pointerId)) {
          renderer.domElement.releasePointerCapture(event.pointerId);
        }
        if (renderer) renderer.domElement.style.cursor = 'grab';
        return;
      }
      if (!drag || drag.pointerId !== event.pointerId) return;
      const maxDisplacement = Math.max(
        drag.maxDisplacement,
        Math.hypot(event.clientX - drag.startX, event.clientY - drag.startY)
      );
      const wasMultiTouch = multiTouchGesture;
      drag = null;
      if (activePointers.size === 0) multiTouchGesture = false;
      if (performance.now() - lastDragAt > 90) panVelocity.set(0, 0, 0);
      if (renderer) renderer.domElement.style.cursor = 'grab';
      if (renderer?.domElement.hasPointerCapture(event.pointerId)) {
        renderer.domElement.releasePointerCapture(event.pointerId);
      }
      if (!wasMultiTouch && maxDisplacement < 7) {
        panVelocity.set(0, 0, 0);
        pickAction(event);
      }
    };

    const handlePointerCancel = (event: PointerEvent) => {
      activePointers.delete(event.pointerId);
      if (activePointers.size < 2) pinch = null;
      if (activePointers.size === 0) multiTouchGesture = false;
      if (chairDrag && chairDrag.pointerId === event.pointerId) chairDrag = null;
      if (drag && drag.pointerId === event.pointerId) drag = null;
      panVelocity.set(0, 0, 0);
      if (renderer) renderer.domElement.style.cursor = 'grab';
      if (renderer?.domElement.hasPointerCapture(event.pointerId)) {
        renderer.domElement.releasePointerCapture(event.pointerId);
      }
    };

    const handlePointerLeave = () => {
      if (!drag && !chairDrag) clearHover();
    };

    const handleWheel = (event: WheelEvent) => {
      if (state.spaceActive || windowProgress > 0.01) return;
      const limits = getZoomLimits();
      zoomGoal = THREE.MathUtils.clamp(zoomGoal + event.deltaY * 0.00045, limits.min, limits.max);
      if (state.loFi) {
        zoomCurrent = zoomGoal;
        requestRender();
      }
    };

    const handleDoubleClick = (event: MouseEvent) => {
      pickAction(event as PointerEvent, true);
    };

    const handleResize = () => {
      if (!renderer || !camera || disposed) return;
      const width = Math.max(1, host.clientWidth);
      const height = Math.max(1, host.clientHeight);
      renderer.setSize(width, height, false);
      composer?.setSize(width, height);
      camera.aspect = width / height;
      baseFov = getHomeFov(camera.aspect);
      panBoundsX = baseFov > 40 ? 3.8 : 1.8;
      panBoundsZ = baseFov > 40 ? 2.2 : 1.4;
      const composition = getHomeComposition(camera.aspect);
      homeBaseTarget.x = composition.targetX;
      homeBaseTarget.y = composition.targetY;
      homeTarget.x = homeBaseTarget.x + homePan.x;
      homeTarget.y = homeBaseTarget.y;
      homeTarget.z = homeBaseTarget.z + homePan.z;
      fitScale = composition.fitScale;
      if (!state.spaceActive && windowProgress < 0.01) camera.fov = baseFov;
      camera.updateProjectionMatrix();
      requestRender();
    };

    try {
      const mobile = window.matchMedia('(max-width: 768px), (pointer: coarse)').matches;
      renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
      const canvas = renderer.domElement;
      canvas.setAttribute('data-room-scene', 'true');
      canvas.setAttribute('aria-hidden', 'true');
      canvas.tabIndex = 0;
      canvas.style.display = 'block';
      canvas.style.width = '100%';
      canvas.style.height = '100%';
      canvas.style.touchAction = 'none';
      canvas.style.cursor = 'grab';
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.12;
      renderer.shadowMap.enabled = !mobile;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      renderer.shadowMap.autoUpdate = false;
      renderer.shadowMap.needsUpdate = true;
      renderer.setClearColor(0x0b1017, 1);

      scene = new THREE.Scene();
      scene.background = new THREE.Color(0x0b1017);
      camera = new THREE.PerspectiveCamera(38, 1, 0.08, 240);
      if (!mobile) {
        composer = new EffectComposer(renderer);
        composer.addPass(new RenderPass(scene, camera));
        const aoPass = new GTAOPass(scene, camera, host.clientWidth, host.clientHeight);
        aoPass.updateGtaoMaterial({
          radius: 0.28,
          thickness: 0.7,
          distanceFallOff: 1,
          scale: 1,
          samples: 6,
        });
        aoPass.updatePdMaterial({ lumaPhi: 8, depthPhi: 2.5, normalPhi: 3, radius: 4, rings: 2, samples: 8 });
        aoPass.blendIntensity = 0.32;
        composer.addPass(aoPass);
        composer.addPass(new OutputPass());
      }
      controllerRef.current = { update };
      host.appendChild(canvas);

      canvas.addEventListener('pointerdown', handlePointerDown);
      canvas.addEventListener('pointermove', handlePointerMove);
      canvas.addEventListener('pointerup', handlePointerUp);
      canvas.addEventListener('pointercancel', handlePointerCancel);
      canvas.addEventListener('pointerleave', handlePointerLeave);
      canvas.addEventListener('wheel', handleWheel, { passive: true });
      canvas.addEventListener('dblclick', handleDoubleClick);
      cleanupCallbacks.push(
        () => canvas.removeEventListener('pointerdown', handlePointerDown),
        () => canvas.removeEventListener('pointermove', handlePointerMove),
        () => canvas.removeEventListener('pointerup', handlePointerUp),
        () => canvas.removeEventListener('pointercancel', handlePointerCancel),
        () => canvas.removeEventListener('pointerleave', handlePointerLeave),
        () => canvas.removeEventListener('wheel', handleWheel),
        () => canvas.removeEventListener('dblclick', handleDoubleClick)
      );
      window.addEventListener('resize', handleResize);
      cleanupCallbacks.push(() => window.removeEventListener('resize', handleResize));
      if (typeof ResizeObserver !== 'undefined') {
        resizeObserver = new ResizeObserver(handleResize);
        resizeObserver.observe(host);
      }

      handleResize();
      updateCamera(1);
      const activeRenderer = renderer;
      const activeScene = scene;
      onProgressRef.current?.(0);
      loadHighQualityScene(activeRenderer, mobile, () => !disposed, (value) => {
        onProgressRef.current?.(value);
      })
        .then((loaded) => {
          if (disposed) {
            loaded.dispose();
            return;
          }
          study = loaded;
          interactiveSet.clear();
          loaded.interactive.forEach((object) => interactiveSet.add(object));
          chairMotion = createChairMotion(loaded.chair);
          activeRenderer.domElement.dataset.chairMotion = JSON.stringify(chairMotion.snapshot());
          onChairMoveRef.current?.({ x: loaded.chair.position.x, z: loaded.chair.position.z });
          loaded.setChannel(state.channel);
          activeScene.background = loaded.background;
          activeScene.backgroundIntensity = 0.24;
          activeScene.backgroundRotation.y = 0;
          activeScene.environment = loaded.environment;
          activeScene.environmentIntensity = 0.34;
          activeScene.add(loaded.root);
          activeRenderer.shadowMap.needsUpdate = true;
          applyLamp(false);
          updateCamera(1);
          canvas.dataset.sceneReady = 'true';
          canvas.dataset.crtChannel = String(state.channel);
          requestRender();
          onReadyRef.current?.();
        })
        .catch(() => {
          if (disposed) return;
          cleanup();
          onErrorRef.current?.();
        });
    } catch {
      cleanup();
      onErrorRef.current?.();
    }

    return cleanup;
  }, []);

  useEffect(() => {
    controllerRef.current?.update({ loFi, lampOn, focusTarget, channel, catPulse, spaceActive, spaceOrigin });
  }, [loFi, lampOn, focusTarget, channel, catPulse, spaceActive, spaceOrigin]);

  return (
    <div
      ref={hostRef}
      aria-hidden="true"
      style={{
        position: 'absolute',
        inset: 0,
        width: '100%',
        height: '100%',
        overflow: 'hidden',
      }}
    />
  );
}
