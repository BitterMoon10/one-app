import * as THREE from 'three';

export const CHAIR_GROUND_PLANE = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);

export const CHAIR_DRAG_BOUNDS = {
  minX: -3.9,
  maxX: 3.3,
  minZ: 1.35,
  maxZ: 3.2,
} as const;

export function getChairDragTarget(position: THREE.Vector3, offset: THREE.Vector3) {
  return {
    x: THREE.MathUtils.clamp(position.x - offset.x, CHAIR_DRAG_BOUNDS.minX, CHAIR_DRAG_BOUNDS.maxX),
    z: THREE.MathUtils.clamp(position.z - offset.z, CHAIR_DRAG_BOUNDS.minZ, CHAIR_DRAG_BOUNDS.maxZ),
  };
}

export function moveChairToGroundPoint(
  chair: THREE.Object3D,
  position: THREE.Vector3,
  offset: THREE.Vector3
) {
  const target = getChairDragTarget(position, offset);
  chair.position.set(target.x, 0, target.z);
}
