# 11 · Art direction

**Stylized sci-fi nature:** somewhere between a microscopic alien ecosystem and a handcrafted creature-collection game.
Soft rounded organic shapes, translucent membranes, glowing internal energy, unusual appendages, small mechanical-looking
structures grown into living bodies, strong colour identities. Mysterious and alive, not dark or frightening.

The MVP's models are **simple low-poly from code** (ADR 0005): flat-shaded, a few primitives each, materials by slot. The
detailed look lives in the Compendium. Spend effort on silhouette, size, colour meaning and motion; not on ornament.

## Camera

Top-down with a tilt: pitch about 60° from the horizon, the camera behind the creature's south, a narrow lens (24°). It
follows the creature with a small lead in the direction of travel and **eases out as the creature grows** (one step per size
class), so a large creature still sees what hunts it. No rotation by the player. The framing per layout: phone upright,
the creature a little above centre (the thumb's area below); sideways and desktop, centred in the world area.

## Light

Light from the surface: a cool white-cyan key from above, a deep blue hemisphere fill, depth fog to the water colour. The
creature's core and the glow slots are the warm lights of the scene. One shadow-casting light; up to four small point
lights for glows that matter (the node, a pulse).

## The material slots

Every part names a slot, never a colour (`MATERIAL_SLOTS`, packages/shared/src/rules/assets.ts). The client owns one
material per slot (docs/systems/client.md#rendering).

| Slot | Is | Notes |
| ---- | -- | ----- |
| `membrane` | the creature's translucent skin | takes the creature's colour; a fresnel rim, some transparency |
| `core` | the creature's nucleus | warm, softly emissive |
| `shell` | plates, hard parts | matte, lighter |
| `flesh` | inner organic parts, fins, mouths | saturated, matte |
| `eye`, `eye_dark` | eyes and pupils | glossy |
| `silt`, `rock`, `rock_dark` | the pool's floor and rock | matte, low contrast |
| `algae` | algae and plant-like life | soft green |
| `crystal` | energy minerals | faceted, a little emissive |
| `spore` | spore bodies and clouds | dusty, muted ochre |
| `biomech` | grown machine parts | dull metal-teal, a subtle line glow |
| `glow_bio` | life and food light | driven by the game: pulse, intensity |
| `glow_energy` | evolution energy, crystals, the core's flare | driven |
| `glow_danger` | a warning: flare, open jaw, swelling | driven; lit only while warning or attacking |
| `glow_rare` | rare things | driven |

## The colour language

The same in the world and the interface (`ui/kit/tokens.css`, `rendering/palette.ts`):

| Colour | Means |
| ------ | ----- |
| Bio green-cyan | life, food, the player's own things, "safe" |
| Yellow | evolution energy, crystals, the energy family |
| Red-magenta | danger: a warning, an attack, a predator's glow |
| Amber | a coming event, a caution |
| Violet | rare, discovery |
| Family colours | azure mobility, sage defense, lime absorption, orchid sensory, yellow energy, coral symbiosis |

Meaning is never colour alone: a warning is a shape and a motion first (07-fairness.md), and the colour-blind aid adds a
pattern: arrowheads on a lunge, rings on a swelling, a net on a cloud, stripes, dots or waves on a coming event.

## Silhouettes

Creatures stay recognisable at small sizes: differ by body proportion, appendage count, outline, colour, glow pattern and
movement style; never by surface detail. Test every model at 64 px from the game's angle. A part must change the outline,
show a state, or carry a meaningful colour; otherwise it belongs to the redesign.

## Motion

- The creature is **procedurally alive**: squash and stretch with speed (volume kept), a wobble after a turn, a squish on
  contact, a slow breath when idle (ADR 0016). Parts have small clips (a tail's beat follows speed).
- Each movement mutation changes locomotion visibly: the tail beats and the body stretches more; plates make it heavier,
  less squash; pores ripple when feeding; camouflage shimmers when still.
- Organisms read their state from motion: a hunter's fins flare before it lunges, the predator's jaw opens, a drifter swells.

## Effects

Prioritised (the concept's list): feeding and absorption, growth, the **mutation moment** (the creature glows and the new
part grows into place over ~0.6 s), energy collection, damage, warnings, rare discoveries, events. Effects read
events from the simulation; they never decide anything. Their entries: compendium/effects.md.
