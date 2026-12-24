# 03 · The creature

The player's organism is the main character: its body, movement, reactions and visible parts tell its
evolutionary story at a glance. The MVP has one body, the **Primitive Blob** (`bodies/primitive_blob.json`).

## The Primitive Blob

A drop of translucent membrane round a bright core, with two eyes. 1 u across at the start (a map cell is 1 u).

| Number | Value |
| ------ | ----- |
| Health | 100 |
| Top speed | 3.6 u/s at size class 1 |
| Acceleration | 12 steps to top speed (0.2 s); the same to rest without input |
| Feed radius | 0.25 u beyond the membrane |
| Detection | hunters notice it within 6 u (before mutations) |
| After a hit | 45 steps (0.75 s) without further damage |
| Diet | nutrient, algae, organism (smaller only), crystal, rare |

## Movement

Direct and forgiving (14-controls.md): the creature swims where the thumb points, at a speed set by how far the
thumb is from where it touched. It accelerates and slows over a few steps, never instantly, never sluggishly.

- Collisions with rock slide along it; corners are rounded, so a creature never snags.
- The body **squashes and stretches** with speed and turns, **bounces** slightly on a direction change and
  **squishes** on contact (drawn only; the simulation is a circle, ADR 0014).
- Different mutations change the locomotion visibly (a tail beats, plates make it heavier): 11-art-direction.md#motion.
- No complicated physics: the player is in control even when the creature has an unusual shape.

## Feeding

Overlap food within the feed radius and the creature absorbs it. What it can absorb is its **diet**: each food has
a tag (`nutrient`, `algae`, `organism`, `crystal`, `spore`, `rare`).

| Food | Gives | Notes |
| ---- | ----- | ----- |
| Nutrient particle | 1 energy, 1 biomass | Everywhere; grows back at its spot after 10 s |
| Algae cluster | 6 energy, 6 biomass, in 6 bites | Graze it, a bite each quarter second; grows back after 30 s |
| Nutrient Cell | 2 energy, 2 biomass | A drifting organism that divides |
| Tiny Swimmer | 5 energy, 4 biomass | Size class 1: only from class 2; it flees |
| Energy crystal | 5 energy, 1 biomass | Leans the next offers towards the energy family |
| Rare organic matter | 8 energy, 4 biomass | A discovery; in hidden chambers |

**Organisms** are absorbed only when they are of a **smaller size class**, and only with `organism` in the diet.
Some things are never food: too large, too dangerous, or incompatible. As the creature grows and evolves, more of
the pool becomes food. That is the natural progression of a run.

**Evolution energy** fills the evolution ring; **biomass** grows the body. Both come from the same meal.

## Growth

Biomass moves the body through **size classes**. A size class is a radius, a speed multiplier and a rank in the food
chain: a creature eats organisms of a smaller class and is hunted by larger ones.

| Size class | 1 | 2 | 3 | 4 | 5 |
| ---------- | - | - | - | - | - |
| Reached at biomass | start | 12 | 32 | 64 | 110 |
| Radius (u) | 0.5 | 0.7 | 0.95 | 1.25 | 1.6 |
| Speed × | 1 | 0.96 | 0.92 | 0.86 | 0.8 |

Bigger is not simply better. A larger creature is slower and **no longer fits through narrow tunnels** (2 u wide:
size class 3 and below). A small one hides in passages the predator cannot enter and reaches food others cannot.
**It grows only where there is a way out:** where the larger body would not fit, or could no longer get to the Genesis
Node, growth waits, and comes as soon as the creature has swum to a place that lets it on. No map can shut it in.
Growing is shown at once: a swell, a glow, the camera easing out.

## Health

Health runs 0–100 (more with Reinforced Membrane). Damage comes from bites, spore clouds and, later, hazards. It is
shown by a meter and by the creature itself: a dented, dimmer membrane under 50, a flickering core under 25.

- **Everything that hurts warns first,** at least 30 steps (07-fairness.md#the-floors).
- After a hit the creature cannot be hurt again for 45 steps.
- No hunger, oxygen, temperature or hydration meters. An environmental challenge is a specific mechanic in a
  specific biome, never another meter to manage.

## Evolution energy

Cumulative energy crosses thresholds; each one offers a mutation (04-mutations.md):

| Evolution | 1 | 2 | 3 | 4 | 5 | 6 |
| --------- | - | - | - | - | - | - |
| At energy | 8 | 22 | 42 | 68 | 100 | 140 |

So the first choice comes within the first 20–30 seconds, the objective's two evolutions by about a minute, and a
long, greedy run reaches five or six.
