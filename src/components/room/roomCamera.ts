import * as THREE from 'three';

export const HOME_OFFSET = new THREE.Vector3(3.2, 1.85, 7.5);

export function getHomeComposition(aspect: number) {
  const narrow = aspect < 0.85;
  return {
    targetX: narrow ? -2.5 : -1.5,
    targetY: narrow ? 1.3 : 1.85,
    fitScale: Math.max(1.18, (narrow ? 1.7 : 1.12) / aspect),
  };
}
