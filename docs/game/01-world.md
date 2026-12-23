# 01 · The world: the Genesis Network

## The fiction

The **Genesis Network** is an enormous, ancient biological system: pools, reaches and depths full of dormant
organisms, strange structures and energy no one understands. Nobody knows who or what made it. The player is a
newly formed organism that has just emerged from a dormant biological seed.

There is no dialogue and no cutscene. The world's history is found, not told: in the shapes of the dormant
**Genesis Nodes**, in rare organisms, in the Archive's entries and their hints. Every new thing the player
discovers is a line in a story nobody wrote down.

## The tone

Mysterious and alive, never frightening. Creatures are appealing and expressive, with exaggerated silhouettes.
Organic, rounded, translucent, glowing, with small mechanical-looking structures grown into some living bodies:
a microscopic alien ecosystem that could be a handcrafted creature-collection game. Not a biology simulator.

## Biomes

A biome is data (`packages/game-data/data/biomes/`): its modules, organisms, food spots, events and how it leans
the mutation offer. Each has one or two defining challenges, and the challenge decides which mutations are worth
having there.

| Biome | Challenge | Useful adaptations | When |
| ----- | --------- | ------------------ | ---- |
| **Primordial Pools** | Predators and too little food | Speed, camouflage, efficient feeding | **MVP** |
| Crystal Reaches | Electrical disturbances, reflective surfaces | Insulation, energy absorption | M8 (full release) |
| Mycelium Depths | Toxic spores, tunnels, symbionts | Spore resistance, filtering, camouflage | M10 |
| Thermal Veins | Hot vents, periodic thermal waves | Heat resistance, cooling membranes | M10 |
| The Mechanical Bloom | Energy interference, dormant systems that react | Energy shielding, bio-conductors | M12+ |

Later possibilities: frozen oceans, acidic wetlands, floating ecosystems, deep underground. A new biome is a set
of modules, organisms and events in data plus its assets; it never needs a new engine system unless its
challenge does (then that system comes first, in its own card).

### Primordial Pools (the MVP biome)

Shallow nutrient pools over soft organic silt, small algae gardens, drifting nutrient cells, schools of tiny
swimmers, slow grazers, a few hunters and one predator's territory. Mostly stable conditions. It teaches
movement, feeding, danger and the first evolutionary choices. Its numbers: `biomes/primordial_pools.json`.

## The Genesis Node

Every pool holds one dormant node: a structure half shell, half machine, half buried in the silt, glowing
faintly. Waking it (the objective, 02-core-loop.md#the-objective) ends a run in success. In the full game the
nodes are how biomes connect: a woken node remembers the creature that woke it.
