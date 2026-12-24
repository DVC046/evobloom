# Compendium · UI pictures and sounds

The interface's look is docs/game/13-ui-ux.md and ADR 0011 (membrane and abyss); this file holds what is drawn or heard
for it, with a redesign and a prompt for each, so a detailed pass can start from here.

## Icons

- **Now:** line icons drawn as SVG in `apps/client/src/ui/kit/icons.tsx`: 24 × 24, a 2 px rounded stroke, `currentColor`;
  families: mobility, defense, absorption, sensory, energy, symbiosis; the HUD's health, evolution, insight, discovery,
  warning, objective; menus: archive, research, biomes, collection, play, pause, settings, back, info; each mutation by its id
  (M2.B2): the tail on a body, the hexagon plates, a cell with pores, a cell with a plus, a cell with a spark, a half-dashed spotted
  cell. One icon per meaning;
  a family's icon is the same on its cards, in the Archive and in research.
- **Redesign:** the same shapes as soft filled glyphs with an inner glow in the family colour, like cells under a
  microscope: rounded, a little organic, never mechanical except the energy family.
- **Image prompt:** A set of soft rounded game icons that look like glowing cells under a microscope, one per category:
  a tail for movement, a shell for defence, pores for absorption, an eye for senses, a spark for energy, two linked cells
  for symbiosis; dark teal background, consistent style, no text.

## Mutation cards

- **Now:** the kit's `MutationCard`: a rounded panel, a family-coloured edge, the family icon, the name, one line, a rarity
  chip, the rank as dots, and since M2.B2 a 64 px slide lit in the family's colour with a still of the part at rank III on a pale
  Blob silhouette (rendered by the pipeline: docs/systems/assets.md#the-stills); upright, the slide stands beside the words.
  Since M4.C5 the still gives way to a portrait: the part, close, on the creature as it is in the run.
- **Redesign:** the slide's frame and light.
- **Image prompt:** A collectible card design for an evolution game, a rounded translucent frame like a microscope slide, a
  glowing family colour along its edge, a small illustration of a creature part in the centre, dark teal background.

## Pictures

| Id | Where | Now | Card |
| -- | ----- | --- | ---- |
| `pic_title` | Title background | the live pool diorama (`TitleCanvas`) | bootstrap |
| `pic_biome_pools` | Biomes (the results keep their stage, M4.C1) | two pool modules from the game's angle, a garden opening onto the Node's chamber (assets.md#the-pictures) | M4.B2 |
| `pic_biome_locked` | Biomes (×4) | flat outlines of the four later biomes (shards, caps, chimneys, cogs), SVG in `kit/pictures/biomes.tsx` | M4.B2 |
| `pic_genesis_awake` | Results on success | live: the result's stage, the creature before the Node playing `awake` | M4.B1 |
| `pic_archive_empty` | Archive, an undiscovered entry | the organism's silhouette from its portrait's angle, `--eb-abyss-950` filled with a faint foam rim (`Silhouette`) | M4.B2 |

- **Redesign:** painted keyframes in the style of the image style line, one per biome with its mood: the Primordial Pools
  warm and shallow; Crystal Reaches cold and faceted; Mycelium Depths dim with glowing threads; Thermal Veins orange and
  steaming; Mechanical Bloom teal metal grown with moss.
- **Image prompt (pools):** A wide view of a warm shallow alien pool from above, soft sandy silt, rounded porous rocks, glowing
  algae gardens, tiny creatures, honey-yellow crystals, an ancient shell-and-machine structure half buried at the far end,
  soft light from the surface.

## Sounds

Recipes are data (`packages/game-data/data/sounds`, card M5.B1), synthesised in the browser (docs/game/12-audio.md).

| Id | When | Now (recipe) | Redesign |
| -- | ---- | ------------ | -------- |
| `sfx_feed` | `fed` | a short sine blip, pitch by size class, a little random per bite | a wet soft "plip" with a bubble |
| `sfx_grow` | `grew` | a rising filtered swell, 0.4 s | a warm organic stretch and a breath |
| `sfx_mutation` | `mutated` | a bell-like FM chime, 3 notes, timbre by family | the signature: a glassy bloom with a heartbeat under it |
| `sfx_energy` | `energy_collected` | a bright pluck through a short delay | a crystal ting with a soft electric tail |
| `sfx_hurt` | `damaged` | a low thump with noise | a muffled squelch, never gory |
| `sfx_warn` | `warning_started` | a rising two-tone, panned to its source | a creature's hiss with a rising pitch |
| `sfx_discovery` | `discovered` | an arpeggio of four soft notes | a choir-like shimmer |
| `sfx_event` | `event_warned` | a slow horn-like pad, by the event's kind, from its place | a distant whale-like call |
| `sfx_event_begin` | `event_started` | the horn's pad swelling once, shorter | the call answered, nearer |
| `sfx_event_end` | `event_ended` | a soft falling pad | the water settling |
| `sfx_pulse` | `pulse_fired` | a filtered noise zap | a crackle and a deep pop |
| `sfx_ui_tap` | any button | a soft click | a bubble pop |
| `amb_pools` | in a run | brown noise through a slow filter, random soft clicks | a recorded bed of water and small life |
| `mus_pools` | title, run | two generative pads in a calm mode, ducking under `sfx_mutation` | a composed ambient piece |

- **Prompt for a sound tool (mutation):** A short magical evolution chime for a cute underwater creature game: a glassy,
  organic bloom of three rising bell-like notes over a soft heartbeat, warm and satisfying, 1.2 seconds, no voice.
- **Prompt for music:** Calm ambient underwater music for a creature evolution game: warm pads, slow gentle arpeggios like
  bubbles, a sense of curiosity and early life, loopable, 2 minutes, no drums, no vocals.
