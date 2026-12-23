// Camouflage on the skin (docs/game/compendium/effects.md#mutations-fx_pulse-fx_spore_cloud-camouflage): no effect
// object, two uniforms on the creature's own membrane. The deeper the veil (body.ts: as `detection` falls), the
// less the skin hides, down to `VEIL.opacity` of itself, with slow bands of light sliding over it.
import { float, materialColor, positionLocal, sin, uniform } from 'three/tsl';
import type * as THREE from 'three/webgpu';

export const VEIL = {
  /** The skin's opacity under a full veil, as a share of its own. */
  opacity: 0.35,
  /** How far the shimmer moves the opacity, and how bright its bands are, at a full veil. */
  shimmer: 0.35,
  light: 0.25,
  /** The bands' frequency across the model (radians a unit of its own size). */
  bands: 14,
} as const;

/** What the frame sets: `level` the veil (0 to 1), `phase` the shimmer (radians). */
export interface Veil {
  level: { value: number };
  phase: { value: number };
}

/** The veil of this skin, made once: the skin is the creature's own (game/creature/model.ts). */
export function veilSkin(skin: THREE.MeshStandardNodeMaterial): Veil {
  const had = skin.userData.veil as Veil | undefined;
  if (had) return had;
  const level = uniform(0);
  const phase = uniform(0);
  const p = positionLocal;
  const band = sin(
    p.x
      .mul(VEIL.bands)
      .add(p.z.mul(VEIL.bands * 0.6))
      .add(phase),
  )
    .mul(0.5)
    .add(0.5);
  const hide = level.mul(VEIL.opacity - 1).add(1);
  const shimmer = band
    .sub(0.5)
    .mul(level)
    .mul(VEIL.shimmer * 2)
    .add(1);
  const opacity = (skin.opacityNode as ReturnType<typeof float> | null) ?? float(skin.opacity);
  skin.opacityNode = opacity.mul(hide).mul(shimmer);
  const glow = materialColor.mul(band).mul(level).mul(VEIL.light);
  skin.emissiveNode = skin.emissiveNode ? glow.add(skin.emissiveNode as typeof glow) : glow;
  skin.needsUpdate = true;
  const veil: Veil = { level, phase };
  skin.userData.veil = veil;
  return veil;
}
