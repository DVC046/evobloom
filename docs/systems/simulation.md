# Simulation

`packages/game-core`: the game without a picture. A run is (rules version, map, content, seed, start, input log), in the
browser, in Node and in a replay. Why: ADR 0002, 0004. The creature: creature.md; the ecosystem: ecosystem.md. The design
of what is still to come: docs/architecture/technical-design.md#the-simulation.

```ts
const world = createWorld({ map, content, seed, start }); // throws on a bad seed, map, start or a duplicate id
step(world, frame); // one InputFrame; read world.events before the next step
hashWorld(world); // 16 hex characters
```

## The world

`world.ts`. Made only by `createWorld`, changed only by `step`.

- **`WorldMap`** is the part of worldgen's `PoolMap` the simulation reads: `width`, `height`, `cells` (row-major codes),
  `start` and `goal` as cells, `cols` and `modules` (id and role of each place, null for none). It is structural: a `PoolMap` with these fields fits. It grows as systems need more.
- **`Content`** is passed in, never imported: bodies, mutations, organisms, resources and events as `@eb/game-data` lists
  them, the map's one `biome`, the run's one `objective`. The world holds it by id (`ContentIndex`); look things up there,
  never iterate a `Map`.
- **`start`** is what the profile brings: `body` (default: the first), `unlocked` (researched mutations; order and repeats do
  not matter), `adaptation`. `world.pool` is every mutation the offer may draw from: those with `unlock: "start"` and the
  researched ones, in the content's order.
- **Randomness:** `stream(world, 'offer')` is a named fork of the seed that goes on where it stopped. A new name never
  shifts another stream.

## The step

`step.ts`: events emptied → the frame clamped, its newly pressed buttons (`world.pressed`), the trail → `SYSTEMS` in order
→ `world.step + 1`. During a step `world.step` is the index of the one being taken.

`SYSTEMS` is the order of the rules: creature → behaviours → organisms → contacts → effects → growth → director → spawns →
objective. So far only the creature's is there (creature.md); the others are empty (`none`) until their cards come, which
replace the `none` in their line. A world with `ended` set no
longer changes; a further step only empties the events.

## Input

`input.ts`. `InputFrame { x, y, buttons, choose? }`: `x` and `y` −127..127 (east and south positive, the length is the
strength), `buttons` a mask of `BUTTON` (`pause`), `choose` 0..2 only in the frame that takes a mutation card.

- Before the boundary (the client, scripted players): `quantizeMove`, `buttonsOf`.
- Inside it: `step` clamps every frame (`clampFrame`), so a bad frame cannot break a run; `moveVector` is never longer than 1.
- `isInputFrame` is the strict check for stored frames; `packFrame` and `unpackFrame` make one 32-bit word for the log.
- `pause` is only recorded: no system reads it, and whoever drives the steps stops calling `step`.

## Events

`events.ts`. `emit(world, …)` stamps the step; every event has a place in u. The buffer holds one step, so a reader that
takes several steps in a frame reads it after each. So far: `run_ended` (`goal` or `died`), sent by `endRun`, which ends a run
once, and `module_entered` (creature.md#modules). A new kind is one entry in `SimEvent`, added by the system that emits it.

## Hashing

`hash.ts`. `hashWorld` covers the origin (rules version, seed, map, body, pool, adaptation), the step, the input, a running
hash of every frame (the trail), the creature and the end. Numbers count by their 64 bits, unrounded; −0 is 0.

- A system that adds state a later step reads adds its line to `hashWorld`.
- Events are output and are not hashed. Content is not in the origin: two runs with different numbers in the data differ only
  through the state they shape.

## The rules version

`RULES_VERSION` (now 2: the creature swims) rises with every change that alters a golden hash on purpose; re-pin `GOLDEN` in `step.test.ts` and
say why in the commit. A hash that changes by accident is a bug.

## Tests

`input.test.ts`, `step.test.ts` (10,000 steps, a changed frame, the golden hash, on a hand-written map and content, so data
changes do not move it). `tools/validation/src/source-rules.test.ts` refuses `Math.random`, the clock and engine-rounded
math (`Math.sin`, `**` …) in the rules.

The log, the runner and the measured cost of a step: card M0.A4.
