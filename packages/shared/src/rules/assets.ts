// The asset contract and budgets (docs/adr/0005-simple-low-poly-assets-on-a-lasting-contract.md).
// The in-house assets are simple on purpose; a detailed rework later replaces the glb behind the same
// id, so what the game relies on (size, front, origin, sockets, node and clip names) is written here and
// in each spec, and never changes with the look.

/** World units (u); +Y up; +Z front; a map cell is 1 u; the origin is the footprint's centre on the floor. */
export const ASSET_CONTRACT = { up: '+Y', front: '+Z', cellSize: 1, rockHeight: 1.2 } as const;

export const ASSET_CATEGORIES = [
  'body',
  'part',
  'organism',
  'resource',
  'terrain',
  'structure',
  'prop',
] as const;
export type AssetCategory = (typeof ASSET_CATEGORIES)[number];

export interface AssetBudget {
  triangles: number;
  /** Material slots used (one draw call each per instanced batch). */
  materials: number;
}

/** The budgets of the simple in-house stage. */
export const ASSET_BUDGET: Record<AssetCategory, AssetBudget> = {
  body: { triangles: 800, materials: 4 },
  part: { triangles: 240, materials: 3 },
  organism: { triangles: 700, materials: 4 },
  resource: { triangles: 120, materials: 2 },
  terrain: { triangles: 200, materials: 2 },
  structure: { triangles: 1_500, materials: 4 },
  prop: { triangles: 200, materials: 2 },
};

/** What a detailed rework may cost: a phone draws a whole pool of them at once. */
export const REWORK_BUDGET: Record<AssetCategory, { triangles: number; texture: 256 | 512 | 1024 | 2048 }> = {
  body: { triangles: 8_000, texture: 1024 },
  part: { triangles: 2_000, texture: 512 },
  organism: { triangles: 5_000, texture: 1024 },
  resource: { triangles: 600, texture: 256 },
  terrain: { triangles: 1_200, texture: 1024 },
  structure: { triangles: 10_000, texture: 2048 },
  prop: { triangles: 1_000, texture: 512 },
};

/**
 * The material library's slots (docs/game/11-art-direction.md#the-material-slots). A part names a
 * slot, never a colour or a shader; the client owns one material per slot. A new slot is agreed
 * between lanes B and C, then added here.
 */
export const MATERIAL_SLOTS = [
  // the player's creature: `membrane` takes the creature's colour
  'membrane',
  'core',
  'shell',
  'flesh',
  'eye',
  'eye_dark',
  // the pool
  'silt',
  'rock',
  'rock_dark',
  'algae',
  'crystal',
  'spore',
  'biomech',
  // light the game drives (emissive, by uniform)
  'glow_bio',
  'glow_energy',
  'glow_danger',
  'glow_rare',
] as const;
export type MaterialSlot = (typeof MATERIAL_SLOTS)[number];

/** Where parts grow on a body (the `Socket` schema; docs/adr/0015-one-modular-creature.md). */
export const BODY_SOCKETS = ['top', 'rear', 'front', 'left', 'right', 'under', 'skin', 'core'] as const;

/** How a named node moves on its own; declared in the spec, played by the client. */
export const MOTION_KINDS = ['spin', 'pulse', 'bob', 'slide', 'sway'] as const;
export type MotionKind = (typeof MOTION_KINDS)[number];

/**
 * A part shows its mutation's rank by count (docs/systems/assets.md#ranks): a node named `rank_<n>` or
 * `rank_<n>_<anything>` holds what grows at rank n and is drawn only from that rank. Every other node is
 * rank I. The highest rank is the content's (three).
 */
export function nodeRank(node: string): number {
  const match = /^rank_(\d+)(?:_|$)/.exec(node);
  return match ? Number(match[1]) : 1;
}
