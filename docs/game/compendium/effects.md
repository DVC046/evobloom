# Compendium · Effects

Effects read events and steps from the simulation and never decide anything (docs/game/11-art-direction.md#effects). In
the MVP they are built in the client from simple pieces: sprites of soft discs, rings, streaks and lanes in one instanced
draw, in the glow slots' colours (docs/systems/client.md#effects). With reduced motion they fade in their place. Each entry: **when** (the event), **now** (the simple build), **redesign**, and an
image prompt for the look. Cards: M1.B3 (feedback), M2.B3 (mutations), M3.B3 (ambience and events). A detailed rework may
swap any of them for a particle or shader effect behind the same id.

## The list

| Id | When | Priority |
| -- | ---- | -------- |
| `fx_feed` | `fed` | 1 |
| `fx_absorb` | `fed` with pores or a magnet pull | 1 |
| `fx_grow` | `grew` | 2 |
| `fx_mutation` | `mutated` | 3 (the signature) |
| `fx_energy` | `energy_collected` | 4 |
| `fx_hurt` | `damaged` | 5 |
| `fx_warn` | `warning_started` | 6 |
| `fx_discovery` | `discovered` of a rare find: a rare or ancient organism, food that is a discovery, a hidden synergy | 7 |
| `fx_event` | `event_warned`, `event_started` | 8 |
| `fx_pulse_charge` | `pulse_charging` until it fires | with its mutation |
| `fx_pulse` | `pulse_fired` | with its mutation |
| `fx_heal` | `healed` | with its mutation |
| `fx_synergy` | `synergy_on` | 3, with the mutation |
| `fx_burst` | a burst begins (no event: its end step) | with its mutation |
| `fx_charge`, `fx_discharge` | `charge_left`, `charge_fired` | with its synergy |
| `fx_spore_cloud` | `spore_burst` | with its organism |
| `fx_dissolve` | `died` (the creature or an organism) | — |
| `fx_wake` | swimming fast (no event: speed) | ambient |
| `fx_motes` | always: drifting particles in the water | ambient |
| `fx_caustics` | always: light from the surface on the silt | ambient |

## Feeding: `fx_feed`, `fx_absorb`

- **Now:** at the food, a burst of 6 small `glow_bio` discs that shrink into the creature over 0.25 s; the creature's front
  dimples (its `feed` clip). `fx_absorb`: the discs trail as thin lines on their way in.
- **Redesign:** the food is drawn into the membrane like ink into water, curling; a soft ring of light runs round the
  membrane where it entered; the core brightens for a beat.
- **Image prompt:** A tiny glowing jelly creature absorbing a glowing particle, the light curling into its membrane like ink in
  water, a soft ring of light around it, seen from above.

## Growth: `fx_grow`

- **Now:** a ring of `glow_bio` expanding from the creature to twice its new radius and fading over 0.5 s; the body
  overshoots its new size by 8 % and settles (`--eb-ease-squish` in code).
- **Redesign:** the membrane stretches and new cells bud at its edge for a moment; the motes inside multiply.
- **Image prompt:** A small glowing jelly creature swelling to a larger size, a soft ring of green light spreading through the
  water around it, seen from above.

## The mutation moment: `fx_mutation`

- **Now:** the creature flashes its family's colour (`--eb-family-*` mapped to a glow uniform), a column of 12 motes rises
  and falls back into it; the new part grows from scale 0 at its socket to 1 with an out-back ease over 0.6 s. The pool is
  paused behind the cards before this (docs/game/13-ui-ux.md#the-mutation-choice); this plays after the choice.
- **Redesign:** the membrane turns briefly iridescent, a helix of light wraps the body, the part unfolds from a bud like a
  flower opening, and a short shockwave stirs the motes. It must be the most satisfying second of a run.
- **Image prompt:** A tiny glowing jelly creature mid-evolution, wrapped in a helix of iridescent light as a new tail unfolds
  from a bud at its back, a soft shockwave stirring glowing motes, seen from above.

## Energy: `fx_energy`

- **Now:** a short `glow_energy` spark that jumps from the crystal to the creature's core; the energy ring in the HUD ticks.
- **Redesign:** a forked thread of honey-yellow light leaps to the core, which hums brighter for a moment.
- **Image prompt:** A thread of honey-yellow light leaping from a small crystal into the glowing core of a tiny jelly creature,
  seen from above.

## Damage: `fx_hurt`, `fx_dissolve`

- **Now:** the membrane flashes `glow_danger` for 0.1 s, the body squashes away from the hit, 4 small discs fly off;
  `fx_dissolve`: the body sinks and spreads flat while its motes drift up and fade over 1 s.
- **Redesign:** a ripple runs across the membrane from the bite, a few droplets of jelly spin away; dissolving, the creature
  thins into a cloud of soft lights that drifts up toward the surface.
- **Image prompt:** A tiny glowing jelly creature dissolving into a drifting cloud of soft lights rising toward the water's
  surface, calm and gentle, seen from above.

## Warnings: `fx_warn`

- **Now:** the organism's own `warn` clip, plus the lane of its lunge on the floor in the colour of `glow_danger`: a thin outline round
  everything the bite can touch, filling from back to front over the warning's steps. A dark rim outside the line. A warning broken off fades at once.
  With patterns: arrowheads along a lunge, rings round a swelling. Off screen: an edge arrow (HUD).
- **Redesign:** the water darkens slightly in the arc, sand lifts along its edge; the arc is still the readable shape.
- **Image prompt:** A small predator creature flaring its fins, a soft red arc glowing on the sand in front of it showing where
  it will lunge, a tiny creature beside it, seen from above.

## Rare discovery: `fx_discovery`

- **Now:** a `glow_rare` ring and a star of 5 short rays at the find; a short label with its name rises over it (HUD).
- **Redesign:** the water around the find turns prismatic, small motes of violet light spiral up and form, for a second, the
  shape of the Network's sigil.
- **Image prompt:** A tiny creature discovering an ancient glowing fragment, violet prismatic light spiralling up around it in
  a hidden chamber, seen from above.

## Events: `fx_event`

- **Now:** the banner (HUD) and a tint over the water that fades in during the warning: green for a nutrient bloom, cold
  blue for a migration, yellow for an energy surge; the surge also pulses the crystals. With patterns, while it warns: dots, stripes, waves.
- **Redesign:** a bloom fills the water with drifting green specks; a migration casts large shadows from above; a surge sends
  light running along veins in the rock.
- **Image prompt:** A shallow alien pool during an energy surge, honey-yellow light running along veins in the rocks, crystals
  pulsing, tiny creatures racing toward them, seen from above.

## Mutations: `fx_pulse`, `fx_spore_cloud`, camouflage

- **Now:** `fx_pulse_charge`: over the charge the core's `glow_energy` grows, four sparks circle the membrane and the pulse's reach
  shows faintly on the floor. `fx_pulse`: a `glow_energy` ring to the pulse's radius in 6 steps with three short zig-zag lines;
  organisms hit or stunned flash (the hurt also show their `fx_hurt`). `fx_heal`: a soft `glow_bio` glow over the body and three
  motes rising. `fx_synergy`: two rings in its two mutations' family colours and eight rays between them. `fx_burst`: discs in
  the mobility colour from where the burst began to the body, the tail catching up as it fades. `fx_charge`: a breathing spark
  and the ring of its reach where the burst left it; `fx_discharge`: a ring past that reach and three zig-zag lines. `fx_spore_cloud`: a sphere of 12 `spore` discs expanding to the cloud's radius, lingering as long as the cloud, and a
  `glow_danger` line on the floor at the edge of what it hurts (with patterns: a net).
  Camouflage: the membrane's opacity falls toward 35 % as `detection` falls (deepest while still), with slow bands of light
  sliding over it (two material uniforms, no effect object; reduced motion keeps the bands still).
- **Redesign:** the pulse as forked lightning along the membrane before it leaps out; spores as a soft ochre fog with drifting
  specks; camouflage as a refraction that bends the silt behind the body.
- **Image prompt:** A tiny glowing creature releasing a ring of blue-white electric light that stuns small predators around
  it, seen from above.

## Ambience: `fx_wake`, `fx_motes`, `fx_caustics`

- **Now:** a short trail of three fading discs behind a creature swimming above 80 % of its speed; motes as one instanced
  cloud of 200 points around the camera; caustics as a texture-free TSL pattern on a plane over the silt: thin glints along two families of wavy lines, only in
  broad slow patches, so most of the floor is calm and food reads on it (M5.B2).
- **Redesign:** a proper wake with small bubbles; motes with depth of field; caustics that brighten near the surface vents.
- **Image prompt:** Soft dancing caustic light on sandy silt under shallow teal water, glowing motes drifting, seen from above.
