# Worldgen

`packages/worldgen`: hand-made modules joined into a pool. Headless; modules arrive as an argument, picked by role, never by
id. Why: ADR 0012. The roles, the legend and the joining rules: docs/game/06-generation.md. Every run of the game and
of `pnpm balance` plays the pool of its seed; `firstPool` is for the specs that know it (`/?play=first_pool`).

```ts
const { map, problems, sealed } = generateMap({ biome, modules: MODULES, radii: body.radius, seed }); // or firstPool, assembleMap(layout)
if (!map) throw new Error(problems.join('\n')); // the caller decides; worldgen never throws on bad data
const reach = reachFrom(map, map.start, 0.95);
reach.stands(map.goal);
```

## The map

`map.ts`. `PoolMap` is plain data, never changed after it is made; it fits the simulation's `WorldMap`.

- `width`, `height` in cells (1 u), `cols`, `rows` in modules. `cells`: row-major codes, `CELL` = open 0, rock 1, shallow 2.
  They are part of a run's hash: never renumber one. A spot or home lies on open water.
- `start`, `goal`: cells; the centre of cell (x, y) is (x + 0.5, y + 0.5) u.
- `spots` (`nutrient`, `algae`, `crystal`, `rare`) and `homes` (`organism`, `hunter`, `predator`), in row-major order. Which
  resource or organism goes there is the biome's word, not the map's.
- `modules`: one per place, row-major, with id, role, orientation and the doors that opened; null is a place of rock.
  `moduleAt(map, x, y)` is the module of a cell.
- `isRock` counts everything off the map as rock. `printMap` writes the map in the modules' legend (the test's snapshot).

## Orientations

`orient.ts`. `orientModule(module, { turn, mirror })`: flipped east to west first, then turned clockwise by quarters; the doors
turn along. `ORIENTATIONS` lists all eight. Every module of the data is tested in each.

## Assembling

`assemble.ts`. `assembleMap(layout)` takes rows of places (`{ module, turn?, mirror? }` or null for rock).

- A door that meets a door stays open; any other becomes rock and is listed in `sealed` with what it `faced`: the map's `edge`,
  an `empty` place or a neighbour's `wall`. That is expected, not a problem. A mark on a sealed door's cells is lost.
- `problems` are sentences, and `map` is null exactly when there are any: an empty or uneven layout, a module that breaks
  `moduleProblems`, not exactly one start and one goal. Whether the goal can be reached is not checked here.

`samples.ts`: `firstPool(modules)` is 2 × 2 modules (start, basin / garden, goal), so two ways lead to the goal. It takes the
first module of each role.

## From a seed

`generate.ts`. `generateMap({ biome, modules, radii, seed })`: equal requests give equal maps. `radii` is the body's radius at every
size. Each try draws from its own fork (`map/try_<n>`):

1. The start and the goal, at least three fifths of the longest way across apart (three modules on 4 × 3), and one territory
   that touches the start module neither at a side nor at a corner. Then one garden.
2. Every other place: a basin, tunnels, crystal or chamber module by its `weight`, a chamber at most once. A role's weight is the
   sum of its modules' weights: more variants of a role make it commoner unless their weights are lowered (a test holds basins
   at two shares to one each of tunnels, crystal and chamber).
3. The modules are turned one at a time to whichever orientation costs least, in rounds, until every one is joined to the start
   and no turn closes fewer doors.
4. `poolProblems(map, radii)` (`fair.ts`) must find nothing: no hunter or predator den in or beside the start module, the goal in reach
   of the widest body (so of every size), `FOOD_AT_HAND`, and every spot and den in reach of the newborn.

After `MAX_TRIES` (32) comes `safeLayout`, the same for every seed. The result adds `tries` and `safe` to an assembly. Data that cannot
make a map (a role missing, no place for a territory: 2 × 2) comes back as `problems`.

The slow test makes 1,000 pools and prints their tries: 1.6 % needed a second try, none a third. `fair.slow.test.ts` (M3.A5) checks
10,000 with `poolProblems` (4 minutes): 1.2 % needed a retry, none the safe layout, none failed. A map takes about 30 ms on
a desktop, 146 ms at worst of 60 (more than one try), nearly all of it the two floods of the check; it holds the page up once, as a run
opens. In the browser with the processor slowed six times: 370 ms at worst of 40. Not measured on a phone. New or changed modules move `generate.test.ts`'s snapshots.

## Reachability

`reach.ts`. `reachFrom(map, from, radius)` floods the places where a circle fits, from the centre of a cell.

- `stands(cell)`: its centre gets to the cell's centre (the goal). `covers(cell)`: it can lie over the cell's centre (food beside
  rock, which a wide body never stands on).
- `at(px, py)`: its centre gets to this point, counted in quarters of a cell (`PER_CELL`); growth asks it (creature.md#growth).
- Centres lie a quarter of a cell apart. The answer is never too generous; it can refuse a bent gap that is less than about a
  quarter of a cell wider than the body. Half a cell was too coarse: it refused a 3.6 u gap to the 3.2 u wide Blob.
- A body that does not fit at `from` gets nowhere.
- The test joins every two doors of each module of the data, the others sealed, at every body radius. For the 3.2 u wide Blob, two
  rock corners need more than 3.2 u between them: 2 cells across and 3 along (3.6 u) pass, 1 and 3 (3.16 u) do not.
