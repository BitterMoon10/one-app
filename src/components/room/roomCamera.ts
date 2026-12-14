import * as THREE from 'three';

export const HOME_OFFSET = new THREE.Vector3(3.2, 1.85, 7.5);

export function getHomeFov(aspect: number) {
  return aspect < 0.85 ? 50 : 38;
}

export function getHomeComposition(aspect: number) {
  const narrow = aspect < 0.85;
  if (narrow) {
    return {
      targetX: -0.85,
      targetY: 1.65,
      fitScale: 1.3,
    };
  }
  return {
    targetX: -1.5,
    targetY: 1.85,
    fitScale: Math.max(1.18, 1.12 / aspect),
  };
}
