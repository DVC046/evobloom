# Compendium · The pool

Style lines: [README](README.md#the-style-lines). Food, terrain, the Genesis Node and props. Terrain is drawn by instances on
the map's cells (card M0.C3): each rock cell takes one `rock_block`, chosen and turned by the cell's seed.

## Nutrient Particle

`nutrient_particle` · resource · radius 0.15 · slots: `glow_bio` · nodes: `root` · clips: — · motion: `root` bob

- **Now:** an icosahedron of radius 0.15, `glow_bio`, bobbing.
- **Redesign:** a glowing mote with a soft halo and a darker speck at its heart, like a firefly in water.
- **Image prompt:** Tiny glowing green motes floating like fireflies in a shallow teal pool, soft halos, seen from above.
- **3D prompt:** A stylized tiny glowing sphere 0.3 units wide with a soft outer halo shell and a darker speck at its centre.
  Under 600 triangles.

## Algae Cluster

`algae_cluster` · resource · radius 0.6 · slots: `algae`, `glow_bio` · nodes: `root`, `frond_1`, `frond_2`, `frond_3`, `frond_4`, `frond_5`, `frond_6` · clips: `sway`, `bitten`

- **Now:** six cone fronds (`algae`) on a low mound, glowing tips (`glow_bio`). Each bite hides one frond (the client hides
  them in order); `sway` moves them gently; `bitten` shakes the cluster once.
- **Redesign:** a little garden of ribbon algae with bead-like glowing tips, growing from a mossy cushion; eaten fronds leave
  short stubs that regrow.
- **Image prompt:** A small cluster of soft green ribbon algae with glowing bead tips growing from a mossy cushion on sandy
  silt, swaying in shallow water, seen from above.
- **3D prompt:** A stylized clump of six separate soft ribbon-like algae fronds, each with a glowing bead at the tip, growing
  from a low mossy cushion 1.2 units wide. Under 600 triangles.

## Energy Crystal

`energy_crystal` · resource · radius 0.3 · slots: `crystal`, `glow_energy` · nodes: `root` · clips: — · motion: `root` pulse

- **Now:** three elongated octahedra in a small cluster, `crystal` with a `glow_energy` core, pulsing.
- **Redesign:** a cluster of honey-yellow crystal points with lightning trapped inside, small biomechanical veins at their
  base where they grew from the rock.
- **Image prompt:** A small cluster of glowing honey-yellow crystal points with trapped lightning inside, growing from dark
  rock in a shallow pool, seen from above.
- **3D prompt:** A stylized cluster of three faceted crystal points, 0.6 units across, honey yellow and translucent, with a
  glowing inner core and small vein-like roots at the base. Under 600 triangles.

## Rare Organic Matter

`rare_matter` · resource · radius 0.3 · slots: `shell`, `glow_rare` · nodes: `root` · clips: — · motion: `root` spin

- **Now:** a small twisted spiral (a lathe of a curling profile), `shell`, with a `glow_rare` seam, slowly turning.
- **Redesign:** a fragment of something ancient: a spiral shell with machine-like grooves and a violet glow leaking from its
  seams, older than anything else in the pool.
- **Image prompt:** A small ancient spiral shell fragment with machine-like grooves, violet light leaking from its seams,
  half buried in silt in a quiet hidden chamber, seen from above.
- **3D prompt:** A stylized small spiral shell fragment 0.6 units wide with fine machine-like grooves along the spiral and
  glowing violet seams. Under 600 triangles.

## Silt Floor

`silt_floor` · terrain · 4 × 4 u tile · slots: `silt` · nodes: `root` · clips: — · variants: `a`, `b`, `c`, `d`

- **Now:** a 4 × 4 grid plane with a low random undulation (a named fork per variant), `silt`, flat-shaded.
  Up to 0.08 high inside, level at 0 along the edges: any variant joins any other, turned any way. `d` is level
  with three wide low humps; ripples are the shoal's alone.
- **Redesign:** soft organic silt with ripples left by currents, small pebbles and the faint tracks of tiny things.
- **Image prompt:** Soft sandy organic silt with gentle current ripples, small pebbles and faint tracks, under shallow glowing
  water, seen from above.
- **3D prompt:** A stylized square ground tile 4 by 4 units of soft sandy silt with gentle ripples and a few small pebbles,
  edges level so tiles join seamlessly. Under 1,200 triangles.

## Silt Shoal

`silt_shoal` · terrain · 1 × 1 u footprint, 0.18 high · slots: `silt`, `rock` · nodes: `root` · clips: — · variants: `a`, `b`

- **Now:** one shallow cell, laid on the silt floor: three ripples of `silt` that thin out toward its sides, three `rock`
  pebbles. Never turned, so a bank of them has one grain.
- **Redesign:** a bank where the current drops its sand: crisp curling ripples, polished pebbles, shell crumbs, and light
  dancing brighter than on the deep floor.
- **Image prompt:** A shallow sand bank with crisp curling ripples, polished pebbles and shell crumbs under bright dancing
  water light in a glowing pool, seen from above.
- **3D prompt:** A stylized 1 by 1 unit patch of rippled sandy silt, 0.18 units high, three soft parallel ripples that thin out
  at the sides, a few polished pebbles. Under 1,200 triangles.

## Rock Block

`rock_block` · terrain · 1 × 1 u footprint, 1.2 high · slots: `rock`, `rock_dark` · nodes: `root` · clips: — · variants: `a`, `b`, `c`, `d`

- **Now:** a lumpy boulder from a squashed, jittered icosphere filling its cell, darker at the bottom (`rock_dark`): a
  foot that covers the whole cell, upright to 0.1, so no silt shows between neighbours; variants so a wall of them never
  repeats; `d` is split, one shoulder half as high as the other.
- **Redesign:** porous volcanic-looking rock with soft rounded edges, small holes where little things hide, patches of moss
  on the tops.
- **Image prompt:** Rounded porous rock boulders with small holes and moss on top forming the walls of a shallow glowing
  pool, seen from above.
- **3D prompt:** A stylized rounded porous rock boulder filling a 1 by 1 unit footprint, 1.2 units high, small holes and moss
  patches on top, sides that join neighbouring boulders. Under 1,200 triangles.

## Genesis Node

`genesis_node` · structure · 3 × 3 u footprint, 1.8 high · slots: `shell`, `biomech`, `glow_energy`, `rock_dark` · nodes: `root`, `base`, `petal_n`, `petal_e`, `petal_s`, `petal_w`, `core` · clips: `dormant`, `waking`, `awake`

- **Now:** a low `rock_dark` ring base, four curved `shell` petals closed over a `glow_energy` core, `biomech` bands round
  the petals. `dormant`: a slow pulse of the core. `waking`, over the hold's steps: a crack of light at
  every seam, then the petals open one by one, north round to west, each swinging a little past open, and the core rises.
  `awake`, a loop: open, the petals breathing one after another, the core turning, bobbing and swelling; it stands behind the
  creature on the result's stage (docs/systems/pool-scene.md#the-result-stage). The game opens a round window through it onto a creature it would hide
  (docs/systems/pool-scene.md#organisms-and-food): the model needs nothing for it.
- **Redesign:** a buried seed of the Network: a flower of pearly shell and dull teal machinery, closed like a bud, with light
  leaking through its seams. It opens petal by petal as the creature waits in its light; inside, a core like a small sun
  rises on a stalk of cables and roots.
- **Image prompt:** An ancient dormant structure half shell half machine buried in silt, a closed flower bud of pearly petals
  with teal metal bands and golden light leaking from its seams, opening as a tiny creature waits in its light, seen from
  above.
- **3D prompt:** A stylized ancient structure 3 units wide and 1.8 units high: a low ring base of dark rock, four separate
  curved pearly shell petals closed into a bud with teal metal bands, a separate glowing golden core inside on a short stalk.
  Under 10,000 triangles.

## Algae Frond

`algae_frond` · prop · 0.3 × 0.3 u, 0.9 high · slots: `algae` · nodes: `root`, `stem` · clips: — · motion: `stem` sway

- **Now:** a tall thin cone, swaying; decoration only, never food, never blocking.
- **Redesign:** a tall kelp-like ribbon with air bladders, swaying in the current.
- **Image prompt:** Tall green kelp-like ribbons with small air bladders swaying in a shallow glowing pool, seen from above.
- **3D prompt:** A stylized tall kelp ribbon 0.9 units high with two small air bladders, rooted in a tiny holdfast. Under
  1,000 triangles.

## Bubble Vent

`bubble_vent` · prop · 0.6 × 0.6 u · slots: `rock_dark`, `glow_bio` · nodes: `root` · clips: —

- **Now:** a small chimney of rock, 0.4 high, with a dark hole and a dim light deep in it, too small to pass for food; stands
  in corners between rocks. Bubbles are an effect.
- **Redesign:** a little chimney of bubbly rock breathing a stream of bubbles that catch the light.
- **Image prompt:** A tiny rock chimney releasing a stream of glowing bubbles in a shallow pool, seen from above.
- **3D prompt:** A stylized small rock chimney 0.6 units wide with a dark opening at the top. Under 1,000 triangles.
