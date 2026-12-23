// A window through a model that would hide the creature (docs/systems/pool-scene.md#organisms-and-food): what stands
// between the camera and the creature is not drawn, in a circle a little wider than its body. It asks nothing of
// the model, so a rework keeps it.
import type { MaterialSlot } from '@eb/shared/rules/assets';
import { positionWorld, uniform } from 'three/tsl';
import * as THREE from 'three/webgpu';
import type { MaterialLibrary } from '../../rendering/materials/library';

/** The window's radius, and the height of the creature's middle, in its radii. */
const WINDOW = 1.2;
const MIDDLE = 0.6;

type Materials = MaterialLibrary['slots'];

export interface Cutaway {
  readonly slots: Materials;
  /** Keeps the window on a creature of `radius` at (x, z), seen from `camera`. */
  look(x: number, z: number, radius: number, camera: THREE.Vector3): void;
  dispose(): void;
}

/** Materials that look like `from`, with the window. */
export function createCutaway(from: Materials): Cutaway {
  const middle = uniform(new THREE.Vector3());
  const toward = uniform(new THREE.Vector3(0, 1, 0));
  const reach = uniform(0);
  const off = positionWorld.sub(middle);
  const along = off.dot(toward);
  const aside = off.sub(toward.mul(along)).length();
  const seen = along.lessThan(0).or(aside.greaterThan(reach));
  const slots = Object.fromEntries(
    Object.entries(from).map(([slot, material]) => {
      const own = material.clone();
      own.name = slot;
      own.maskNode = seen;
      return [slot, own];
    }),
  ) as Record<MaterialSlot, THREE.MeshStandardNodeMaterial>;
  return {
    slots,
    look(x, z, radius, camera) {
      middle.value.set(x, radius * MIDDLE, z);
      toward.value.copy(camera).sub(middle.value).normalize();
      reach.value = radius * WINDOW;
    },
    dispose() {
      for (const material of Object.values(slots)) material.dispose();
    },
  };
}
