// The material library (docs/game/11-art-direction.md#the-material-slots): one node material per slot,
// built from looks.ts and shared by everything on a canvas. TSL compiles for WebGPU and WebGL 2 alike
// (ADR 0007). A glow slot's light is a uniform; the membrane is translucent with a fresnel rim in the
// creature's own colour (`slots.membrane.color`).
import { MATERIAL_SLOTS, type MaterialSlot } from '@eb/shared/rules/assets';
import { createContext, useContext } from 'react';
import { color, materialColor, mix, normalView, positionViewDirection, uniform } from 'three/tsl';
import * as THREE from 'three/webgpu';
import { GLOW_REST, GLOW_SLOTS, type GlowSlot, LOOKS } from './looks';

/** A glow's level, 0 (dark) to 1 (full): set `.value` from a frame, never through React. */
export interface GlowLevel {
  value: number;
}

export interface MaterialLibrary {
  slots: Record<MaterialSlot, THREE.MeshStandardNodeMaterial>;
  glow: Record<GlowSlot, GlowLevel>;
  dispose(): void;
}

export function createMaterialLibrary(): MaterialLibrary {
  const level = (slot: GlowSlot) => uniform(GLOW_REST[slot]);
  const glow = Object.fromEntries(GLOW_SLOTS.map((g) => [g, level(g)])) as Record<
    GlowSlot,
    ReturnType<typeof level>
  >;
  const slots = {} as Record<MaterialSlot, THREE.MeshStandardNodeMaterial>;
  for (const slot of MATERIAL_SLOTS) {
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
    if (e) {
      const light = color(e.color).mul(e.strength);
      material.emissiveNode = e.glow ? light.mul(glow[e.glow]) : light;
    }
    const s = look.skin;
    if (s) {
      // 0 where the skin faces the camera, 1 where it turns away.
      const rim = normalView.dot(positionViewDirection).saturate().oneMinus().pow(s.rimPower);
      material.transparent = true;
      material.depthWrite = false;
      material.opacityNode = mix(s.opacity, s.rimOpacity, rim);
      material.emissiveNode = materialColor.mul(rim).mul(s.rimLight);
    }
    slots[slot] = material;
  }
  return {
    slots,
    glow,
    dispose: () => {
      for (const m of Object.values(slots)) m.dispose();
    },
  };
}

export const MaterialsContext = createContext<MaterialLibrary | null>(null);

/** The canvas's library; only inside a GameCanvas. */
export function useMaterials(): MaterialLibrary {
  const lib = useContext(MaterialsContext);
  if (!lib) throw new Error('useMaterials outside a GameCanvas');
  return lib;
}
