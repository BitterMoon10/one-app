import * as THREE from 'three';
import { getChairDragTarget } from './chairDrag';

export function createChairMotion(chair: THREE.Object3D) {
  const target = chair.position.clone();
  const previous = chair.position.clone();
  const displacement = new THREE.Vector3();
  const casters: THREE.Object3D[] = [];
  chair.traverse((object) => {
    if (object.name === 'caster') casters.push(object);
  });
  let active = false;

  const setTargetFromGround = (position: THREE.Vector3, offset: THREE.Vector3) => {
    const next = getChairDragTarget(position, offset);
    target.set(next.x, 0, next.z);
    active = true;
  };

  const update = (delta: number) => {
    if (!active) return false;
    const safeDelta = Math.min(delta, 0.05);
    const alpha = 1 - Math.exp(-9 * safeDelta);
    previous.copy(chair.position);
    chair.position.lerp(target, alpha);
    displacement.copy(chair.position).sub(previous);
    const distance = displacement.length();

    if (distance > 0.000001) {
      casters.forEach((caster) => {
        caster.rotation.z -= distance / 0.052;
      });
      const targetYaw = Math.atan2(displacement.x, displacement.z);
      const yawDelta = Math.atan2(
        Math.sin(targetYaw - chair.rotation.y),
        Math.cos(targetYaw - chair.rotation.y)
      );
      chair.rotation.y += yawDelta * alpha;
    }

    if (chair.position.distanceTo(target) < 0.002 && distance < 0.001) {
      chair.position.copy(target);
      active = false;
    }
    return active;
  };

  const snapshot = () => ({
    x: chair.position.x,
    z: chair.position.z,
    targetX: target.x,
    targetZ: target.z,
    casterAngles: casters.map((caster) => caster.rotation.z),
    moving: active,
  });

  return {
    setTargetFromGround,
    update,
    snapshot,
    isActive: () => active,
  };
}
