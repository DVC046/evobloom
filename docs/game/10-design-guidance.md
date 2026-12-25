# 10 · Design guidance

How to decide when the chapters do not say. The pillars (00-overview.md) come first.

## Rules of thumb

- **Make evolution visible, understandable and mechanically meaningful.** A new mutation should make the player think
  "I wonder what I can do with this."
- **The creature is the main character.** Its body, movement, reactions and parts tell its history; a short clip of a
  run should be recognisable as EvoBloom.
- **Feeding is the means, not the game.** If a change makes a run more about vacuuming particles, it is wrong.
- **Few rules that combine** over many special cases. A new behaviour is a primitive other organisms can use too.
- **Teach one thing at a time.** The first session teaches movement, feeding, survival and one mutation choice; each
  later system is introduced in its own run (M5.A1, M5.C4).
- **Read it on a phone** at arm's length, with a thumb over the bottom third.

## The risks, and what we do about them

From the concept (its section 17); each names where it is handled.

### Risk 1
**The gameplay becomes repetitive.** Organism behaviours that combine, a clear objective every run, events,
mutations that change movement and interaction, rare discoveries (05, 02, 04, 08).

### Risk 2
**Mutations feel like stat upgrades.** Every mutation has a behaviour (an effect primitive); stats only support it.
The scripted players report pick rates: a mutation nobody picks, or everybody always picks, is redesigned (04, M2.A5).

### Risk 3
**Randomness creates frustrating runs.** The controlled offer, the generator's fairness rules, the pressure curve
(07-fairness.md).

### Risk 4
**The collection becomes a grind.** Discoveries by several routes (exploration, combinations, events, research),
hints that point the way, no very low random drops (08-discovery.md).

### Risk 5
**The player becomes too powerful.** Research unlocks choices, never permanent power; the pool keeps its challenge
(09-progression.md, ADR 0021).

### Risk 6
**The ecosystem feels artificial.** Clear behaviour rules where organisms meet each other: grazers to food,
predators to prey, small things away from danger (05-ecosystem.md).

### Risk 7
**Procedural maps feel repetitive.** Hand-made modules in variants, placement by role, varied populations and events
(06-generation.md).

### Risk 8
**Too many systems overwhelm casual players.** Introduce them one run at a time; advanced information lives in the
Archive, not the HUD (13-ui-ux.md).

### Risk 9
**The scope grows too large.** Data-driven everything; one biome, one body and six mutations until the core loop is
proven; a gate after every milestone (docs/roadmap.md).

## What we measure

The concept's success metrics are hypotheses to test with the first players (M5.D3): first run completed 75 %, first
mutation chosen 85 %, a rare discovery in the first few sessions, runs of 1–3 minutes, another run tried 60 %+, D1 35 %,
D7 12 %. More important than any number: **why** players return. Track which mutations are chosen and never chosen,
whether players try different families, how often they discover, where they lose health, and whether they repeat one
build. If most always pick the same mutation, the system needs balance or a better alternative. `pnpm metrics` prints these
against their targets from the playtest's opt-in metrics (docs/systems/metrics.md).
