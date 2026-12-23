// A flash per instance (docs/systems/pool-scene.md#organisms-and-food): a hurt organism's body turns to the danger
// colour for a moment, as the creature's does, by its own `instanceFlash`, an attribute like the glow's.
import type { MaterialSlot } from '@eb/shared/rules/assets';
import { attribute, color, materialColor, mix } from 'three/tsl';
import type * as THREE from 'three/webgpu';
import { BODY } from '../../rendering/effects/body';
import type { MaterialLibrary } from '../../rendering/materials/library';
import { SCENE } from '../../rendering/palette';

/** The instanced attribute that holds each instance's flash, 0 (its own colour) to 1 (all danger). */
export const FLASH_ATTRIBUTE = 'instanceFlash';

export interface FlashSlots {
  readonly slots: MaterialLibrary['slots'];
  dispose(): void;
}

/** Materials that look like `from` and flash. Every geometry drawn with them carries the attribute. */
export function createFlashSlots(from: MaterialLibrary['slots']): FlashSlots {
  const level = attribute<'float'>(FLASH_ATTRIBUTE, 'float');
  const slots = Object.fromEntries(
    Object.entries(from).map(([slot, material]) => {
      const own = material.clone();
      own.name = slot;
      own.colorNode = mix(materialColor, color(SCENE.danger), level);
      return [slot, own];
    }),
  ) as Record<MaterialSlot, THREE.MeshStandardNodeMaterial>;
  return {
    slots,
    dispose() {
      for (const material of Object.values(slots)) material.dispose();
    },
  };
}

/** How much of the flash shows `since` seconds after a hit: all at once, then fading. NaN is never hit. */
export function flashOf(since: number): number {
  return since >= 0 && since < BODY.hurt.flash ? 1 - since / BODY.hurt.flash : 0;
}
