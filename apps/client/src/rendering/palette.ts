// The scene's colours (docs/game/11-art-direction.md#palette): the same values as the interface tokens
// in ui/kit/tokens.css where they mean the same thing, as numbers for three. The material library
// (card M0.C1) builds one material per asset slot on these.

export const SCENE = {
  /** The pool's floor and its rocks. */
  silt: 0x5c7f73,
  siltDark: 0x34524d,
  rock: 0x4b5d66,
  rockDark: 0x2e3b44,
  algae: 0x6fcf6a,
  /** The player's creature: its membrane takes the creature's colour; this is the first one. */
  membrane: 0x7ff0d0,
  core: 0xfff3a0,
  eye: 0x0b1a22,
  /** Light the game drives: life, evolution energy, danger, the rare. */
  glowBio: 0x36e0a8,
  energy: 0xffe066,
  danger: 0xff4f7b,
  rare: 0xb48cff,
  /** The light from the surface, and the deep it fades into. */
  surface: 0xbff6ff,
  water: 0x0e3a4a,
  deep: 0x0a1822,
} as const;
