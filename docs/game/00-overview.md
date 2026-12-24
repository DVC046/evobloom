# EvoBloom: the game in one page

**Start small. Adapt. Evolve beyond imagination.**

EvoBloom is a creature-evolution roguelite. Each run, the player is a tiny new organism in a living pool of
the **Genesis Network**: it feeds, grows, dodges what hunts it and, at each threshold of evolution energy,
picks one of three **mutations** that change how it moves, defends, feeds or fights. A run lasts one to three
minutes and ends at the Genesis Node or in the jaws of something bigger; either way the **Genetic Archive**
keeps what was discovered. Low-poly, glowing, seen from above. Curious and friendly, never grim.

Browser first, one build for phones and desktops (the upright phone is the reference), local-first (no
server before the MVP). An Android shell and an Electron desktop shell follow the MVP. The concept's working
title was "Blob Evolution" (`concept/`).

## The loop

Enter a seeded pool → explore → feed → avoid predators and hazards → gather evolution energy → choose a
mutation → adapt to events → wake the Genesis Node (or dissolve) → record the creature in the Archive →
research new possibilities → run again.

- **The creature** (the Primitive Blob): one-thumb movement, squash and stretch, grows through size classes;
  bigger eats more and is hunted by fewer, smaller fits through narrow tunnels.
- **Mutations:** three choices at a time, from six families; each grows a visible part and changes play.
- **The pool:** organisms with simple roles (grazers, swimmers, hunters, a predator), three events, a map
  made from hand-made modules by seed.

## Pillars (a feature that breaks one is wrong)

1. **A mutation changes how you play,** not just a number.
2. **Evolution is visible:** every mutation shows on the body; the creature is the main character.
3. **Fair randomness:** everything that hurts warns first; the offer and the map are controlled, not dice.
4. **Every run counts:** a lost run still records discoveries and pays research.
5. **Discovery over grind:** unlocks widen choices, never raw power.
6. **Short and one-thumb:** understood in seconds, a run in one to three minutes.
7. **A living ecosystem:** few behaviour rules that combine, so the pool reacts.

## The MVP

One biome (Primordial Pools), one body (the Primitive Blob), six mutations (Propulsion Tail, Reinforced
Membrane, Absorption Pores, Regenerative Cells, Electric Membrane, Camouflage Skin), six organisms (Nutrient
Cell, Floating Grazer, Tiny Swimmer, Spore Drifter, Small Hunter, Basic Predator) and one rare (Prism
Swimmer), three events (Nutrient Bloom, Predator Migration, Energy Surge), one objective (gather, evolve
three times, wake the Genesis Node), synergies, the Archive, research, recorded species. No multiplayer, no
crafting, no breeding, one currency. The exact list: 15-scope.md#the-mvp.

**The first thing to prove (M1):** is it fun to start as a primitive organism and become something different
over a few minutes? If not, more content will not fix it: we stop and fix that first.

## Assets

In-house models are **simple low-poly on purpose**: they carry the game to the MVP. The Compendium
(`compendium/`) holds each asset's detailed redesign with its image and 3D prompts, and a rework replaces the
model behind the same id without touching the game.

## Chapters

01 world · 02 core loop · 03 creature · 04 mutations · 05 ecosystem · 06 generation · 07 fairness ·
08 discovery · 09 progression · 10 design guidance · 11 art direction · 12 audio · 13 UI/UX · 14 controls ·
15 scope · `compendium/` assets
