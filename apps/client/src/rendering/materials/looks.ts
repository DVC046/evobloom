// How each material slot looks (docs/game/11-art-direction.md#the-material-slots): a model names slots,
// never colours, and the client owns one material per slot. Plain numbers, no three here: library.ts
// turns them into materials, and the asset sheets (tools/pipeline/src/looks.ts) draw with the same ones.
import type { MaterialSlot } from '@eb/shared/rules/assets';
import { SCENE } from '../palette';

/** The slots whose light the game drives through a uniform, 0 (dark) to 1 (full). */
export const GLOW_SLOTS = ['glow_bio', 'glow_energy', 'glow_danger', 'glow_rare'] as const;
export type GlowSlot = (typeof GLOW_SLOTS)[number];

/** Each glow's level when nothing drives it: food shines, a danger stays dark until something warns. */
export const GLOW_REST: Record<GlowSlot, number> = {
  glow_bio: 1,
  glow_energy: 1,
  glow_danger: 0,
  glow_rare: 1,
};

export interface Look {
  color: number;
  roughness: number;
  metalness: number;
  /** Light of its own: steady, or scaled by the slot's glow uniform. */
  emissive?: { color: number; strength: number; glow?: GlowSlot };
  /** Base colour as a share of `color`, so that a glow slot is dark at level 0. */
  shade?: number;
  /** Translucent: how much it hides seen face on and at its rim, and how brightly the rim shines. */
  skin?: { opacity: number; rimOpacity: number; rimLight: number; rimPower: number };
}

const matte = (color: number, roughness = 0.95): Look => ({ color, roughness, metalness: 0 });
const driven = (color: number, glow: GlowSlot): Look => ({
  color,
  roughness: 0.5,
  metalness: 0,
  shade: 0.35,
  emissive: { color, strength: 0.9, glow },
});

export const LOOKS: Record<MaterialSlot, Look> = {
  membrane: {
    color: SCENE.membrane,
    roughness: 0.25,
    metalness: 0,
    skin: { opacity: 0.45, rimOpacity: 0.95, rimLight: 0.9, rimPower: 2.2 },
  },
  core: {
    color: SCENE.core,
    roughness: 0.5,
    metalness: 0,
    emissive: { color: SCENE.energy, strength: 0.7 },
  },
  shell: matte(SCENE.shell, 0.8),
  flesh: matte(SCENE.flesh, 0.85),
  eye: { color: SCENE.surface, roughness: 0.15, metalness: 0 },
  eye_dark: { color: SCENE.eye, roughness: 0.15, metalness: 0 },
  silt: matte(SCENE.silt, 1),
  rock: matte(SCENE.rock),
  rock_dark: matte(SCENE.rockDark),
  algae: matte(SCENE.algae, 0.8),
  crystal: {
    color: SCENE.crystal,
    roughness: 0.2,
    metalness: 0,
    emissive: { color: SCENE.energy, strength: 0.25 },
  },
  spore: matte(SCENE.spore, 1),
  biomech: {
    color: SCENE.biomech,
    roughness: 0.5,
    metalness: 0.5,
    emissive: { color: SCENE.glowBio, strength: 0.15 },
  },
  glow_bio: driven(SCENE.glowBio, 'glow_bio'),
  glow_energy: driven(SCENE.energy, 'glow_energy'),
  glow_danger: driven(SCENE.danger, 'glow_danger'),
  glow_rare: driven(SCENE.rare, 'glow_rare'),
};
