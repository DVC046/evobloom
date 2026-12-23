# Compendium · The creature

Style lines: [README](README.md#the-style-lines). The body and every part are modelled at size class 1 and scaled with the
creature; a part's origin sits on its socket.

## The Primitive Blob

`primitive_blob` · body · radius 0.5 at class 1 (to 1.6 at class 5, scaled) · slots: `membrane`, `core`, `eye`, `eye_dark` · nodes: `root`, `body`, `core`, `eye_l`, `eye_r` · sockets: `top`, `rear`, `front`, `left`, `right`, `under`, `skin`, `core` · clips: `idle`, `swim`, `feed`, `hurt`, `evolve`, `dissolve`

The player looks at it all run, from above and a little behind: the **round membrane, the bright core and the two eyes**
are the character. Squash and stretch are the client's (ADR 0016); the clips are small.

- **Now:** an icosphere of 1 subdivision, a little flattened (0.5 wide, 0.42 high), `membrane`; a smaller faceted core
  inside, `core`; two eyes at the front-top, `eye` with `eye_dark` pupils. `feed`: the front dimples in and springs back.
  `hurt`: the body shrinks 10 % and the eyes squint. `evolve`: the core flares and the body swells. `dissolve`: the
  membrane sinks and spreads flat, the core dims.
- **Redesign:** a drop of new life, soft as jelly. The membrane is clear with a faint teal tint and a bright rim where it
  catches the light; inside, slow motes drift round a warm golden nucleus that pulses like a heartbeat. Two large, curious
  eyes with glossy dark pupils sit on the front; a tiny fold under them reads as a mouth when it feeds. A few faint vein
  lines run from the core to the skin, where the parts will grow. Charm: a single mote inside that always drifts back to
  the same place, like a favourite toy.
- **Image prompt:** A tiny cute single-celled creature seen from 60 degrees above, a round drop of clear teal jelly with a
  bright rim, a glowing golden nucleus inside with floating motes, two large curious glossy eyes at the front, faint
  veins from core to skin, swimming over soft silt in a glowing shallow pool.
- **3D prompt:** A stylized round single-celled creature, 1 unit wide, slightly flattened like a drop, facing forward. A
  smooth translucent teal membrane with a thicker bright rim, a separate glowing golden nucleus mesh inside the centre,
  two separate large round eyes with dark pupils on the upper front, a small soft mouth fold under them. Faint vein
  grooves from the nucleus to six even places on the surface (top, rear, front, left, right, underside). No limbs. Under
  8,000 triangles.

**Colours for the MVP** (`membrane`, later a cosmetic, docs/game/15-scope.md#after-the-mvp): Bloom Teal (first).

## Propulsion Tail

`propulsion_tail` · part · 0.7 long behind the body at class 1 · slots: `flesh`, `membrane` · nodes: `root`, `segment_1`, `segment_2`, `fin` · sockets: `rear` · clips: `beat`, `burst`

- **Now:** a stub on the rear socket (`root`) and two tapering segments, `flesh`, then a flat diamond fin, `membrane`;
  the clips keep the pieces joined, for their nodes are not nested. `beat`: a side-to-side wave down the
  segments, its speed set by the creature's (the client scales it). `burst`: the tail snaps straight and the fin flares
  wide for the burst's steps.
- **Redesign:** a whip-like tail of three soft segments ending in a translucent fan, with fine ribs that catch the light.
  Rank II adds a second, smaller fan; rank III a ridge of glowing dots along the top. At a burst the fan opens like a
  flower.
- **Image prompt:** A slender whip-like tail for a tiny jelly creature, three soft rounded segments in coral pink ending
  in a translucent ribbed fan, seen from above, motion blur at the tip.
- **3D prompt:** A stylized creature tail, 0.7 units long, three separate soft tapering segments in coral pink joined end
  to end, the last ending in a separate translucent fan fin with fine ribs. The root is flat to attach to a round body.
  Under 2,000 triangles.

## Reinforced Membrane

`reinforced_membrane` · part · a shell over the body at class 1, 0.52 radius · slots: `shell`, `membrane` · nodes: `root`, `plates` · sockets: `skin` · clips: `brace`

- **Now:** six flat hexagonal plates on the upper body (`shell`), slightly raised, gaps between them, their bevelled edges
  `membrane`: two at the sides, three behind, one on top, none over the eyes. Rank II adds two plates at
  the sides, rank III a ridge (the client shows the rank's node set). `brace`: on a hit the plates press in and bounce out.
- **Redesign:** overlapping plates like a pangolin made of mother-of-pearl, grown in the membrane, translucent at the
  edges, lighter where they overlap. Small biomechanical rivets of bone at their corners hint at the Genesis Network.
- **Image prompt:** A round jelly creature armoured with overlapping pearly hexagonal plates grown into its skin,
  translucent plate edges, small bone rivets, seen from above.
- **3D prompt:** A stylized shell of six slightly curved hexagonal plates that fit over the top half of a sphere of radius
  0.5, small gaps between plates, pearl white with translucent edges and small round rivets at the corners. Hollow
  underneath to sit on the body. Under 2,000 triangles.

## Absorption Pores

`absorption_pores` · part · a ring 0.6 wide at the front · slots: `flesh`, `glow_bio` · nodes: `root`, `ring`, `pore_1`, `pore_2`, `pore_3`, `pore_4`, `pore_5`, `pore_6` · sockets: `front` · clips: `drink`

- **Now:** a piece of a ring that hugs the front below the eyes, six small pores fanned out from it and wider at the mouth,
  `flesh`, their mouths `glow_bio`. `drink`:
  the pores open and close in a ripple while food drifts in.
- **Redesign:** a frilled collar of soft tube-like pores, each with a glowing lip, like a sea anemone around the mouth.
  When it drinks, the frill ripples and faint currents swirl inward.
- **Image prompt:** A frilled ring of soft glowing tube pores around the mouth of a tiny jelly creature, like a sea
  anemone collar, lime green with luminous lips, water swirling inward, seen from above.
- **3D prompt:** A stylized ring collar of six soft tube-shaped pores with flared glowing lips, lime green, arranged in an
  arc 0.6 units wide, each pore a separate mesh, the back of the ring curved to fit a sphere of radius 0.5. Under 2,000
  triangles.

## Regenerative Cells

`regenerative_cells` · part · a cluster 0.3 wide around the core · slots: `glow_bio`, `flesh` · nodes: `root`, `cell_1`, `cell_2`, `cell_3`, `cell_4`, `cell_5` · sockets: `core` · clips: `mend`

- **Now:** five small icospheres around the core inside the membrane, `glow_bio`. `mend`: they pulse brighter one after
  another while health returns.
- **Redesign:** a bunch of small eager cells like a bunch of grapes made of light, budding and splitting slowly round the
  nucleus; while it heals, sparks run from them to the skin.
- **Image prompt:** A cluster of small softly glowing green cells budding around the golden nucleus inside a clear jelly
  creature, like a bunch of light grapes, healing sparks running to the skin.
- **3D prompt:** A stylized cluster of five small glowing green spheres of different sizes, grouped like grapes, 0.3 units
  across, each a separate mesh, to sit inside a translucent body around its centre. Under 2,000 triangles.

## Electric Membrane

`electric_membrane` · part · three nodes along the top, 0.6 long · slots: `biomech`, `glow_energy` · nodes: `root`, `node_1`, `node_2`, `node_3`, `arc` · sockets: `top` · clips: `charge`, `discharge`

- **Now:** three small `biomech` cones along the top with `glow_energy` tips; a thin zigzag `arc` between them, hidden
  until `charge`. `charge`: the tips brighten over the charge's steps and the arc flickers. `discharge`: a flash and the
  arc jumps outwards (the effect, effects.md, draws the pulse ring).
- **Redesign:** a row of grown conductor spines, half bone, half dull teal metal, with glass bulbs at their tips where
  lightning gathers. Rank II adds two side spines; rank III a crown of five. Arcs crawl between them as it charges.
- **Image prompt:** A tiny jelly creature with a row of grown conductor spines on its back, half bone and half teal
  metal, glass bulbs at their tips crackling with yellow electricity, seen from above.
- **3D prompt:** A stylized row of three short conductor spines, 0.6 units long overall, each a curved spine of bone and
  dull teal metal ending in a separate small glass bulb, on a shared curved base that fits the top of a sphere of radius
  0.5. Under 2,000 triangles.

## Camouflage Skin

`camouflage_skin` · part · patches over the body at class 1 · slots: `membrane`, `rock_dark` · nodes: `root`, `patches` · sockets: `skin` · clips: `fade`

- **Now:** eight flat irregular patches just above the membrane, in `rock_dark` and a darker `membrane`; the client fades the
  body's membrane towards the pool's colours while camouflaged. `fade`: the patches drift slowly over the skin.
- **Redesign:** chromatophore skin like a cuttlefish: small spots that open and close to match the silt and rock below,
  leaving only a faint outline and the eyes. When the creature feeds, a wave of its own colour sweeps across.
- **Image prompt:** A tiny jelly creature almost invisible against sandy silt, its skin covered in small shifting spots
  like a cuttlefish matching the ground, only its eyes and a faint outline visible, seen from above.
- **3D prompt:** A stylized thin overlay shell for a sphere of radius 0.5, covered in rounded irregular patches of
  different sizes in silt and rock tones, the patches as one mesh slightly raised from the surface. Under 2,000 triangles.
