# 06 · Generation: the pool from a seed

Procedural, but controlled: hand-made **modules** joined by rules, never hundreds of objects scattered at random
(ADR 0012). Every run has a **seed**; the seed decides the map and the ecosystem, so an unusual situation can be
reproduced, a bug filed with its seed, and a daily seed shared later.

## The map

A grid of **cells** (1 u each). A map is `cols × rows` modules of 16 × 16 cells: the Primordial Pools are 4 × 3
modules, 64 × 48 u, about 18 seconds to cross at the Blob's speed. Cells are rock or open water; rock is solid for
everything that swims. The map's outer edge is rock.

## Modules

A module is a hand-made 16 × 16 square (`modules/*.json`) with a **role** and its **doors**: the middle four cells
(6–9) of an edge that are open. Everything else on its border is rock, so modules join only at doors.

| Role | Is | Example |
| ---- | -- | ------- |
| `start` | Where the creature emerges: calm, food near, no dens | `pools_start_a`, `_b`, `_c` |
| `basin` | Open nutrient water with a few rocks | `pools_basin_a`, `_b`, `_c` |
| `tunnels` | A wide way round and **narrow tunnels** (2 u: size class 3 and below) with food inside | `pools_tunnels_a`, `_b`, `_c` |
| `garden` | Algae clusters; grazers gather | `pools_garden_a`, `_b` |
| `territory` | A predator's den and hunters' dens | `pools_territory_a`, `_b`, `_c` |
| `crystal` | Crystal spots: the Energy Surge grows here | `pools_crystal_a`, `_b` |
| `chamber` | A hidden dead end through a narrow way, with rare matter | `pools_chamber_a`, `_b` |
| `goal` | The Genesis Node | `pools_goal_a`, `_b` |

The largest body a run can reach gets from any door of a module to any other, its other doors sealed. Only a chamber's
mouth is narrower. Twenty modules: two or three of each role.

## The legend

| Cell | Is |
| ---- | -- |
| `#` | rock |
| `.` | open water |
| `~` | shallows: open; slower in later biomes, in the Primordial Pools only a look |
| `s` | the start (start modules only, exactly one) |
| `g` | the Genesis Node (goal modules only, exactly one) |
| `n` / `a` / `c` / `r` | a nutrient / algae / crystal / rare spot: the biome says what grows there |
| `o` / `h` / `p` | an organism / hunter / predator den spot |

`moduleProblems` (packages/shared) refuses a module that breaks these, so a broken one never loads.

## Joining modules

1. Place the start module and the goal module far apart (the goal at least three modules away on 4 × 3, never less than two).
2. Fill the other places by role and weight: one territory, at most one chamber, at least one garden, the rest basins,
   tunnels and crystals by the weights of the biome's modules. The modules are turned so that their doors meet.
3. A door that meets a door opens; **a door that meets no door is sealed** with rock.
4. Check fairness (below). A map that fails is made again from the next sub-seed of the same run seed, at most 32
   times; the data must make that rare (a slow test measures it).

Then the ecosystem: populations at their den spots, food at its spots, all from named forks of the seed.

## Fairness

The generator guarantees, and a slow test proves over thousands of seeds (M3.A5):

- **A safe start:** no predator den or hunter den in the start module or next to it, corners included; hunters do not spawn there in
  the first 20 s.
- **Food at hand:** at least six food spots within 10 u of the start.
- **The node can be reached** from the start by a creature of every size class the body can reach: there is always a
  way round narrow tunnels.
- **No unavoidable encounter early:** the way from the start to the next module does not cross a territory.
- **A path to a useful early mutation:** enough food within the first two modules for the first threshold.
- Rare and chamber spots are optional, never on the only way.

## Later

Daily Ecosystem (one shared seed a day) and Genetic Experiments (a seed with rules) reuse this unchanged: a seed in,
the same pool out (docs/roadmap-full.md).
