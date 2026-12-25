// The scene's colours (docs/game/11-art-direction.md#palette): the same values as the interface tokens
// in ui/kit/tokens.css where they mean the same thing, as numbers for three. The material library
// (materials/looks.ts) builds one material per asset slot on these.

export const SCENE = {
  /** The pool's floor and its rocks. */
  silt: 0x506a60,
  siltDark: 0x34524d,
  rock: 0x4b5d66,
  rockDark: 0x2e3b44,
  algae: 0x6fcf6a,
  /** The player's creature: its membrane takes the creature's colour; this is the first one. */
  membrane: 0x7ff0d0,
  core: 0xfff3a0,
  eye: 0x0b1a22,
  /** What grows on bodies: hard plates, inner organic parts. */
  shell: 0x9cccce,
  flesh: 0xd9829b,
  /** Other matter of the pool: energy minerals, spore dust, grown machine parts. */
  crystal: 0xdcecba,
  spore: 0x9a995a,
  biomech: 0x45847a,
  /** Light the game drives: life, evolution energy, danger, the rare. */
  glowBio: 0x36e0a8,
  energy: 0xffe066,
  danger: 0xff4f7b,
  rare: 0xb48cff,
  /** The light from the surface, and the deep it fades into. */
  surface: 0xbff6ff,
  /** The deep's own blue light, which fills the shadows. */
  fill: 0x2f7fb0,
  water: 0x0e3a4a,
  deep: 0x0a1822,
} as const;

/** The mutation families' colours, as --eb-family-* has them. */
export const FAMILY = {
  mobility: 0x52b6ff,
  defense: 0x8bc78a,
  absorption: 0xc4e86b,
  sensory: 0xf08fd0,
  energy: 0xffe066,
  symbiosis: 0xff9f80,
} as const;
