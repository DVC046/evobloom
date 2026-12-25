# 02 · The core loop

## A run

1. **Enter** a pool made from a seed (06-generation.md) at a safe start, as the Primitive Blob.
2. **Explore** and **feed**: nutrient particles, algae, small organisms, crystals (03-creature.md#feeding).
3. **Avoid** predators, spore clouds and what events bring (05-ecosystem.md).
4. **Gather evolution energy.** At each threshold the run pauses for a **mutation choice** of three
   (04-mutations.md); the chosen part grows on the body at once.
5. **Adapt** as the pool changes: events, bigger hunters, the creature's own growth.
6. **Complete the objective** or dissolve.
7. **Results:** the creature, its mutations, what was discovered, the Insight earned (13-ui-ux.md#results).
8. The Archive and research keep what lasts (08-discovery.md, 09-progression.md); the next run starts in two taps.

A run lasts **1 to 3 minutes** for most players. There is no hard time limit: the pool's pressure grows with time
(the director, 05-ecosystem.md#pressure) so that lingering is a choice with a cost.

## The objective

One objective in the MVP, as data (`objectives/bloom_the_node.json`), its steps done in order and always shown:

1. **Gather 60 evolution energy.**
2. **Evolve five times** (five mutations chosen): 60 energy lies between the third evolution (42) and the fourth (68),
   so this step always shows with two to go, and the fifth comes at 100 energy (M5.A2). A run still gathers 100.
3. **Reach the Genesis Node and stay in its light for 3 seconds** (180 steps, the creature's centre within 2 u of the node's). Leaving the light resets the count;
   taking damage does not.

Energy and mutations count from the start of the run: what is already done when its step comes up passes at once.

The node is far from the start, never inside a predator's territory, and always reachable by a creature of any
size the run can reach (06-generation.md#fairness). The player always knows the next step and the node's
direction (13-ui-ux.md#the-hud).

Later objectives (full game): discover a rare organism, survive an event, collect a specific resource, escape a
predator-held area. Each is a new step kind in the schema and one rule in the run system.

## How a run ends

- **Success:** the node wakes. Full rewards: Insight, discoveries, the creature recorded as a species.
- **Failure:** health reaches 0, the creature dissolves. The run still pays: every discovery stays, and half the
  Insight (09-progression.md#insight). Losing never wastes the session.
- **Quit** from the pause menu: as a failure, without the dissolve.

## Short sessions

- From the title to swimming: one tap (Play) and under two seconds of loading on a mid-range phone.
- From the results to the next run: one tap.
- The pause menu stops the simulation; a hidden tab pauses it too.

## The first run

Five lessons, one short line at a time (M5.A1, on screen M5.C4): **swim**, **eat**, **grow** from the start in that order, **evolve** at the
first offer, **beware** at the first warning near the creature. What the player already did is learned without its line; any line
can be skipped; none comes back in a later run. A profile's first run is gentle: a pool chosen for it, where every scripted player
wins unhurt, and a minute of calm before the first event may come.

## Feedback rhythm

Small rewards every few seconds (a particle absorbed: a blip and a pulse of the energy ring), a medium one every
20–40 s (a mutation), a large one at the end (the creature, new Archive entries). The run's tension rises in the
middle (events, hunters) and peaks at the node.
