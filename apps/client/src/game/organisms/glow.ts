// A glow per instance (docs/systems/client.md#organisms-and-food): the library's glow slots share one level, so
// one hunter's warning would light them all. These materials look like the library's and take their level
// from the instance's own `instanceGlow`, an attribute each instanced geometry carries.
import { attribute, color } from 'three/tsl';
import * as THREE from 'three/webgpu';
import { GLOW_SLOTS, type GlowSlot, LOOKS } from '../../rendering/materials/looks';

/** The instanced attribute that holds each instance's level, 0 (dark) to 1 (full). */
export const GLOW_ATTRIBUTE = 'instanceGlow';

export type InstanceGlow = Record<GlowSlot, THREE.MeshStandardNodeMaterial> & { dispose(): void };

export function isGlowSlot(slot: string): slot is GlowSlot {
  return (GLOW_SLOTS as readonly string[]).includes(slot);
}

export function createInstanceGlow(): InstanceGlow {
  const level = attribute(GLOW_ATTRIBUTE, 'float');
  const materials = Object.fromEntries(
    GLOW_SLOTS.map((slot) => {
      const look = LOOKS[slot];
      const material = new THREE.MeshStandardNodeMaterial({
        color: look.color,
        roughness: look.roughness,
        metalness: look.metalness,
        flatShading: true,
      });
      material.name = slot;
      if (look.shade !== undefined) material.color.multiplyScalar(look.shade);
      const e = look.emissive;
      if (e) material.emissiveNode = color(e.color).mul(e.strength).mul(level);
      return [slot, material];
    }),
  ) as Record<GlowSlot, THREE.MeshStandardNodeMaterial>;
  return Object.assign(materials, {
    dispose: () => {
      for (const slot of GLOW_SLOTS) materials[slot].dispose();
    },
  });
}
