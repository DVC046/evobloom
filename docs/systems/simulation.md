# Simulation

`packages/game-core`: the game without a picture. A run is (rules version, map, content, seed, start, input log), in the
browser, in Node and in a replay. Why: ADR 0002, 0004. The creature: creature.md; the ecosystem: ecosystem.md. The design
of what is still to come: docs/architecture/technical-design.md#the-simulation.

```ts
const world = createWorld({ map, content, seed, start }); // throws on a bad seed, map, start or a duplicate id
step(world, frame); // one InputFrame; read world.events before the next step
hashWorld(world); // 16 hex characters

const log = encodeLog(frames); // one line of text
run({ map, content, seed, start, log }); // the same world again
```

## The world

`world.ts`. Made only by `createWorld`, changed only by `step`.

- **`WorldMap`** is the part of worldgen's `PoolMap` the simulation reads: `width`, `height`, `cells` (row-major codes),
  `start` and `goal` as cells, `spots` (a cell and its kind of food), `homes` (a cell and who lives there), `cols` and `modules` (id and role of each place, null for none). It is structural: a `PoolMap` with these fields fits. It grows as systems need more.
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
→ `world.step + 1`. With an open offer only a frame that chooses is a step (creature.md#evolution). During a step `world.step` is the index of the one being taken.

`SYSTEMS` is the order of the rules: creature → behaviours → organisms → contacts → foraging → effects → growth → evolution → director → spawns →
objective → discoveries (#discoveries). So far there are the creature's (creature.md), the organisms' (`behave`, `moveOrganisms`, `forage` after the contacts: ecosystem.md),
`feed` in the contacts, `playEffects` in the effects (creature.md#the-effects-line), `grow`, `evolve`, `regrow` in the spawns and `pursue` for the objective; the director is
empty (`none`) until its card comes. A world with `ended` set no
longer changes; a further step only empties the events.

## The objective

`objective.ts`. `content.objective.steps` are done in order; `world.objective` holds how many are (`done`) and the steps in a row in
the goal's light (`held`). `pursue` runs last in the step.

- `collect_energy` and `evolve` count from the run's start, so what was done early passes at once, several in one step if so.
  An open offer is no evolution yet; a threshold that passes with nothing left to grow is one.
- `reach_goal`: the creature's centre within `radius` u of the goal cell's centre for `hold` steps in a row, counted only while it is the
  current step. Leaving sets `held` to 0, damage does not.
- Each step done emits `objective_step`; after the last the run ends with `goal`. Who dies in that step has died.
- `objectiveProgress(world)` is the current step for the HUD: `{ index, kind, now, of }`, null when all are done.
- **Giving up** is a frame with `BUTTON.quit`: it ends the run with `quit` at once, an open offer or not, and no system runs.

## The summary

`summary.ts`. `RunTally`: `take(world)` once after every `step` (live, or in `run`'s `onStep`), then `summary(world)` gives a `RunSummary`,
plain data: outcome (null while it goes on), steps, size class, energy, biomass, mutations, objective, what it ate, what hurt it and what
killed it, the cards taken (`choices`: a further rank counts, the starting adaptation does not) and `discoveries`, the content ids it met in
its order, as the archive keeps them. A meal's `count` is what it ate up whole, its `biomass` counts single bites too, so bites alone are a count of 0.
The type is a Zod schema in @eb/shared (`schemas/summary.ts`), so the host's `finishRun` takes the same (host.md).

## Discoveries

`discover.ts`, last in the step: what the run meets for the first time (docs/game/08-discovery.md#what-can-be-discovered) emits
`discovered` (`kind`, `id`) once a run. An organism eaten by the creature, or seen: any of its kind with its edge within `SEEN_RADIUS`
(5 u) of the creature's centre for `SEEN_STEPS` (30) steps, together over the run; a mutation grown (`mutated`), a synergy turned on, an
event lived through (`event_ended`), food with `discovery` eaten up. `world.discovering` keeps what was met; it follows from the events and
is not hashed. The run lists all it met; what is new to the player is the host's, against the archive. Each golden file lists its
run's discoveries.

## Food

`food/food.ts`. `world.food` holds typed arrays with one index per `map.spots`, in the map's order, then (from `food.spots` on) the places
kept for each bloom and surge of the biome, empty until it begins and never grown back (`layOut`, `clearAway`): the resource (`kinds`, from the
biome's `spots`), the centre, the bites `left` (0 is eaten) and `ready`, the first step it can be bitten again.

- It lies in the centre of its cell; what is wider than the cell is pushed clear of the rock beside it where there is room.
  `createWorld` throws on a spot in rock and on a resource the content has not.
- A bite gives its share (`shareOf`: whole numbers that add up to the resource's `energy` and `biomass`); the next one comes
  `biteEvery` steps later. Half eaten stays half eaten.
- Eaten whole at step s, it can be eaten again at step s + `regrow`; without `regrow` never (`NEVER`). `left` is full again
  after the step before, so a picture shows it in time.
- The magnet moves food (creature.md#the-magnet); eaten, it grows back at its spot (`homeX`, `homeY`). Whoever moves it fills
  `food.grid` again.

## What is near

`food/grid.ts`. `NearGrid` sorts places into cells of 4 u: `fill(xs, ys, count)` after anything moved, then
`near(x, y, reach, out)` gives the indices whose centres lie within the reach, its edge included. The order is fixed: cells row
by row, then by index. It measures to centres: add the largest radius to the reach, then test each.
The food has one (`world.food.grid`); the living organisms another, `world.crowd` (`organisms/crowd.ts`), filled before the behaviours
choose and before they absorb: it answers with their `who`.

## Input

`input.ts`. `InputFrame { x, y, buttons, choose? }`: `x` and `y` −127..127 (east and south positive, the length is the
strength), `buttons` a mask of `BUTTON` (`pause`, `quit`), `choose` 0..2 only in the frame that takes a mutation card.

- Before the boundary (the client, scripted players): `quantizeMove`, `buttonsOf`.
- Inside it: `step` clamps every frame (`clampFrame`), so a bad frame cannot break a run; `moveVector` is never longer than 1.
- `isInputFrame` is the strict check for stored frames; `packFrame` and `unpackFrame` make one 32-bit word for the log.
- `quit` gives the run up (#the-objective); no device sends it. `pause` is only recorded: no system reads it, and whoever drives the steps stops calling `step`.

## The log

`log.ts`, `run.ts`. A log is text, `eb1.<rules version>.<run>,<run>…`; a run of equal frames is the frame's word in base 36,
then `*<count>` when there is more than one. Two minutes of a stick that changes twice a second are 1.5 kB.

- `encodeLog(frames)` takes the frames given to `step`, in order, and brings them into range as `step` does.
- `decodeLog(text)` throws on anything `encodeLog` does not write (each log has one spelling) and on more than
  `MAX_LOG_STEPS` (an hour) or `MAX_LOG_CHARS`, checked before the frames are made.
- `run` replays a log to its end or the run's, whichever is first, and returns the world. `onStep` sees the world after each
  step, for whoever needs the events. A log of another `RULES_VERSION` is refused. The log holds neither seed, map nor
  start: whoever stores a run stores them beside it.

## Events

`events.ts`. `emit(world, …)` stamps the step; every event has a place in u. The buffer holds one step: read it after each. `run_ended` (`goal`, `died` or `quit`), sent by `endRun`, which ends a run
once, `objective_step` (#the-objective), `module_entered` (creature.md#modules), `fed`, `eaten` and `energy_collected` (creature.md#feeding), `grew` (creature.md#growth), `evolution_ready` and `mutated` (creature.md#evolution), `synergy_on`, `charge_left`, `charge_fired` (creature.md#synergies), `damaged` and `died`
(creature.md#health), `healed` (creature.md#regeneration), `pulse_charging` and `pulse_fired` (creature.md#the-pulse), `warning_started` (ecosystem.md#attacks), `event_warned`, `event_started` and `event_ended` (ecosystem.md#events), `discovered` (#discoveries). A new kind is one entry in `SimEvent`, added by the system that emits it.

## Hashing

`hash.ts`. `hashWorld` covers the origin (rules version, seed, map with its spots and homes, body, pool, adaptation), the step, the input, a running
hash of every frame (the trail), the creature with its mutations, the thresholds passed, the pity counter, the bias and the open offer, the objective, the food's places, bites and returns, the organisms, the director, and the end. Numbers count by their 64 bits, unrounded; −0 is 0.

- A system that adds state a later step reads adds its line to `hashWorld`.
- Events are output and are not hashed. Content is not in the origin: two runs with different numbers in the data differ only
  through the state they shape.

## The rules version

`RULES_VERSION` (now 15: events) rises with every change that alters a golden hash on purpose; re-pin `GOLDEN` in `step.test.ts`
and the golden runs, and say why in the commit. A hash that changes by accident is a bug.

## Golden runs

`src/golden/<name>.json`: a map sample, a content (`plain` when left out; `whole` can be won), a seed, a log, the hash it ends on and what it discovered, played by `run.test.ts`. The samples and the
content are frozen in `golden/fixture.ts`, so tuning a content file moves no hash. A new one is a file and its line in `GOLDEN`. `run_won`, `run_lost` and `run_quit` are the three endings.
After a change of the rules on purpose, `pnpm -F @eb/game-core exec vitest run src/run.test.ts -u` pins them again; run it once more without `-u`.

## The cost

`cost.slow.test.ts` prints it (`pnpm -F @eb/game-core test:slow`). The aim: under 0.5 ms a step, a full pool, a mid phone.

The test plays one run 40 times and takes each batch's fastest time: others only make a step look dearer. It fails when

- **the dearest 100 steps** pass 62.5 µs a step, the aim for a phone taken as 8 times slower (a guess until M0.G1);
- **the cost** passes 1.5 times its `usual`. The cost is the mean step in thousandths of a yardstick (fixed work timed beside it), so a slower
  or busier machine moves both. A step dearer on purpose gets a new `usual` and a row here.

| Pool, rules 15, i5-10400, 2026-12-24 | Step | Dearest 100 | Cost | Usual, limit |
| ------------------------------------- | ---- | ----------- | ---- | ------------ |
| first pool | 1.7–2.1 µs | 2.0–3.3 µs | 13.9–15.1 | 14, 21 |
| living pool | 15.4–18.8 µs | 17.8–21.8 µs | 127–131 | 128, 192 |

Rules 8 to 15 made it 40 % dearer on purpose (M3.D1 timed each): roles, spores, refills (M3.A2)
most, then the director (M3.A3); none stands out.

The processor was 40–70 % busy; at 100 % the times near double; the costs hold. It does not see a slowdown under about
1.5 times (read the printed line), nor pauses that move between rounds (garbage collection).

**A full pool** (rules 12, `full_pool`: 64 × 64 u, 52 organisms, as many as the biome holds, 248 foods): 23.8 µs a step, the dearest 100 steps
32.1, bundled, in plain Node, i5-10400 busy: under the 62.5. 120 organisms: 81.6 and 104.7, over it. Vitest makes it some five
times dearer (it wraps every import): the test holds only its cost (usual 640). In the page: performance.md.

## Scripted players

`players/`: play whole runs. 599 of 600 won, medians 24, 33 and 51 s: balance.md.

## Tests

`input.test.ts`, `step.test.ts` (10,000 steps, a changed frame, the golden hash, on a hand-written map and content, so data
changes do not move it), `log.test.ts`, `run.test.ts` (a run equals its replay; the endings), `objective.test.ts`, `food/food.test.ts`. `tools/validation/src/source-rules.test.ts` refuses `Math.random`, the clock and engine-rounded
math (`Math.sin`, `**` …) in the rules.

