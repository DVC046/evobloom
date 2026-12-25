# Compendium · Organisms

Style lines: [README](README.md#the-style-lines). Every organism is modelled at its data's radius. A warning reads from the
outline and the motion first; `glow_danger` lights only while it warns or attacks.

## Nutrient Cell

`nutrient_cell` · organism · radius 0.35 · slots: `membrane`, `glow_bio` · nodes: `root`, `body`, `nucleus`, `bud` · clips: `drift`, `divide`

- **Now:** a small low icosphere, `membrane`, with a bright `glow_bio` nucleus. `drift`: a slow wobble. `divide`: it
  stretches into a peanut and pinches in two: the second cell is the `bud`, hidden in the nucleus at rest, which ends full
  size 0.74 u to +X (the client spawns the second there at the end).
- **Redesign:** a bead of light-green jelly with a glowing seed inside and a faint ring like a halo; it slowly turns and,
  when it divides, two seeds pull apart like taffy.
- **Image prompt:** A tiny glowing green bead of jelly with a bright seed inside, drifting in shallow teal water among
  floating motes, seen from above.
- **3D prompt:** A stylized small round jelly cell, 0.7 units wide, translucent light green with a separate bright glowing
  seed mesh in the centre and a faint ring around its middle. Under 5,000 triangles.

## Floating Grazer

`floating_grazer` · organism · radius 1.0 · slots: `membrane`, `flesh`, `eye` · nodes: `root`, `body`, `sail`, `tendrils` · clips: `drift`, `graze`

- **Now:** a broad flattened dome (`membrane`) with a low sail fin on top (`flesh`), four cone tendrils fanned
  out from under its front, past the dome's outline, two small eyes. `drift`: the sail sways. `graze`: the front dips, the
  tendrils sweep and draw in.
- **Redesign:** a gentle giant like a jellyfish crossed with a manatee: a wide translucent dome with soft lavender stripes,
  a sail that catches the current, long tendrils that comb the algae. Slow, calm eyes. Small creatures sometimes hide in its
  shadow.
- **Image prompt:** A large gentle jellyfish-like grazer with a broad translucent lavender-striped dome, a soft sail on
  top and long combing tendrils, calmly grazing algae in a glowing shallow pool, seen from above.
- **3D prompt:** A stylized gentle grazing creature 2 units wide: a broad flattened translucent dome with soft lavender
  stripes, a separate low sail fin on top, four separate soft tendrils hanging from underneath at the front, two small calm
  eyes. Under 5,000 triangles.

## Tiny Swimmer

`tiny_swimmer` · organism · radius 0.3 · slots: `shell`, `eye` · nodes: `root`, `body`, `tail` · clips: `swim`, `flee`

- **Now:** a teardrop in pale `shell` (harmless; the hunters wear `flesh`) with a flat triangle tail and one big eye each side. `swim`: the tail flicks. `flee`: the
  body stretches and the tail flicks fast (a loop: it holds the stretch from end to end).
- **Redesign:** a little darting fish-like cell, sky blue with a white belly, oversized eyes, a tail like a flicked
  brushstroke. They swim in loose schools that burst apart when something big comes.
- **Image prompt:** A school of tiny darting sky-blue teardrop swimmers with big eyes and brushstroke tails, scattering in
  a glowing shallow pool, seen from above.
- **3D prompt:** A stylized tiny teardrop-shaped swimmer 0.6 units long, sky blue with a white belly, two large round eyes,
  a separate flat flicking tail. Under 5,000 triangles.

## Spore Drifter

`spore_drifter` · organism · radius 0.7 · slots: `spore`, `flesh`, `glow_danger` · nodes: `root`, `body`, `cap`, `puffs` · clips: `drift`, `swell`, `burst`, `regrow`

- **Now:** a squat mushroom-like dome (`cap`, `spore`) over a short stalk body (`flesh`) with four small balls (`puffs`)
  standing out round the rim. `swell`: over its warning steps it grows to 1.4×, the puffs are pushed out and light
  `glow_danger`. `burst`, from the pose `swell` ends in: it squashes flat and the puffs vanish (the cloud is an effect). `regrow`, from
  there back to rest as the cloud thins: it rises with a small overshoot and the puffs bud again.
- **Redesign:** a floating puffball with a frilled ochre cap and dusty spots, little stubby legs it never uses. When
  touched it inflates like an offended pufferfish, its spots glowing, then bursts in a soft cloud.
- **Image prompt:** A floating ochre puffball creature with a frilled cap and dusty spots, inflating and glowing at the
  spots as it is about to burst into a spore cloud, in a shallow glowing pool, seen from above.
- **3D prompt:** A stylized floating puffball creature 1.4 units wide: a round frilled ochre cap with dusty raised spots, a
  short soft body beneath, four separate small round spore pods around the rim. Under 5,000 triangles.

## Small Hunter

`small_hunter` · organism · radius 0.6 · slots: `flesh`, `eye`, `glow_danger` · nodes: `root`, `body`, `jaw`, `fin_l`, `fin_r`, `tail` · clips: `swim`, `warn`, `lunge`, `bite`, `stunned`, `dissolve`

- **Now:** an elongated body (`flesh`) with a hinged lower `jaw`, two side fins and a tail, eyes forward. `warn`: the fins
  flare wide and their edges light `glow_danger` for the warning's steps; the body pulls back. `lunge`: stretched forward.
  `bite`: the jaw snaps. `stunned`: it spins slowly, fins limp.
- **Redesign:** a quick, cocky little hunter, magenta and slate, with a slightly too-big jaw full of soft rounded teeth and
  fins like flicked knives that light along their edges when it is about to strike. Mean-looking, never scary.
- **Image prompt:** A small cocky predator creature, magenta and slate, an oversized jaw with soft rounded teeth, flared fins
  glowing red along their edges just before it lunges, in a glowing shallow pool, seen from above.
- **3D prompt:** A stylized small hunting creature 1.2 units long, magenta and slate, an elongated body with a separate hinged
  lower jaw with rounded teeth, two separate flaring side fins with sharp but rounded tips, a separate tail fin, forward-facing
  eyes. Under 5,000 triangles.

## Basic Predator

`basic_predator` · organism · radius 1.4 · slots: `flesh`, `shell`, `eye`, `glow_danger` · nodes: `root`, `body`, `jaw`, `fin_l`, `fin_r`, `tail` · clips: `swim`, `warn`, `lunge`, `bite`, `stunned`, `dissolve`

- **Now:** a broad, heavy body (`flesh`) with `shell` plates on its back, a huge hinged `jaw`, small eyes high on the head.
  `warn`: the jaw opens wide over the warning's steps and its inside lights `glow_danger`. `lunge`, `bite`, `stunned` as the
  hunter's, slower and heavier.
- **Redesign:** the pool's apex: a stocky armoured lump like an anglerfish crossed with a tardigrade, dark plum with bony
  back plates, a mouth that is most of its face and glows red inside when it opens. Slow, patient, a little sad-eyed.
- **Image prompt:** A large stocky armoured predator creature, dark plum with bony back plates, an enormous mouth glowing red
  inside as it opens wide, small sad eyes, patrolling a glowing shallow pool, seen from above.
- **3D prompt:** A stylized large predator creature 2.8 units long, stocky and rounded, dark plum skin with bony back plates, a
  separate huge hinged lower jaw, small eyes high on the head, two separate stubby side fins and a separate short tail.
  Under 5,000 triangles.

## Prism Swimmer

`prism_swimmer` · organism · radius 0.35 · slots: `crystal`, `glow_rare` · nodes: `root`, `body`, `tail`, `prisms` · clips: `swim`, `flee`, `shimmer`

- **Now:** a tiny swimmer's shape in `crystal`, slimmer, with a forked tail and three small `glow_rare` prisms across its
  back that stand out at both sides: a toothed outline. `flee`: as the tiny swimmer's. `shimmer`: the prisms pulse twice (the
  client takes them through the colours of the rare light).
- **Redesign:** a swimmer made of living glass that splits light into rainbows on the silt below; it feeds on crystals and
  appears only while energy surges. When it flees it leaves a short trail of colour.
- **Image prompt:** A tiny swimmer made of living glass with prisms along its back, casting small rainbows on the sandy silt,
  darting among glowing crystals, seen from above.
- **3D prompt:** A stylized tiny teardrop swimmer 0.7 units long made of faceted clear glass, three separate small prisms
  along its back, a separate flat tail fin, two small eyes. Under 5,000 triangles.
