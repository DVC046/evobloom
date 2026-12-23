# M3 · The living pool (mvp)

**Goal:** a pool that feels alive and different every run: all seven organisms with their behaviours, events with
warnings, maps assembled from modules by a seed, fairness proven over thousands of seeds, and pressure that rises.

### M3.G0 · Re-read the plan after evolution
- lane: G · size: S · needs: M2.C1, M2.C2, M2.C3, M2.B3, M2.D1, M2.D2
- touches: docs/milestones/**, docs/game/**
- read: docs/roadmap.md · docs/project/playtest.md
- do: Run the machine half of M2.G1 (`pnpm check`, `pnpm e2e --all`), then go through these cards with what it and any
  verdict of the director so far taught. Correct numbers and scope, split what grew, drop what is not needed, add read sets
  for the systems docs that now exist. A verdict still awaited holds nothing back (collaboration.md#gates).
- done when: The docs tests pass and every lane has a free card.

## Lane A

### M3.A1 · All behaviours
- lane: A · size: M · needs: M3.G0
- touches: packages/game-core/src/behaviours/**
- read: docs/game/05-ecosystem.md#behaviours · docs/systems/ecosystem.md
- do: `flee`, `school`, `divide` added to the runner (`drift` came with M1.A4); organisms eat each other by the same rule as the player; the spatial
  hash answers in fixed order. Write or extend `docs/systems/ecosystem.md`.
- done when: 1,000 random runs end without a stuck or escaped organism; cost per step within the aim with 300 things.

### M3.A2 · The other organisms and the rare one
- lane: A · size: M · needs: M3.A1
- touches: packages/game-data/data/organisms/**, packages/game-core/src/organisms/**
- read: docs/game/05-ecosystem.md#the-organisms · docs/game/08-discovery.md#rare-discoveries
- do: Floating Grazer, Tiny Swimmer, Spore Drifter (the spore cloud on touch, `spore_burst`), Prism Swimmer (appears only during its
  event); populations kept between min and max by spawns out of sight.
- done when: Each behaves as its row says in a golden run; populations hold their bands over 20 minutes.

### M3.A3 · Events and the director
- lane: A · size: M · needs: M3.A1
- touches: packages/game-core/src/events/**
- read: docs/game/05-ecosystem.md#events · docs/game/07-fairness.md#the-floors
- do: The director picks events by weight after `earliest`, never two at once, with cooldowns; each warned ≥ 180 steps
  (`event_warned`), then its effect (bloom, migration, surge) for its duration. Bloom and surge add food beyond
  the spots: `world.food` has one place per spot so far (docs/systems/simulation.md#food).
- done when: A property test finds no event without its warning; the three events show in golden runs.

### M3.A4 · Maps from modules by a seed
- lane: A · size: M · needs: M3.G0
- touches: packages/worldgen/src/**
- read: docs/game/06-generation.md · docs/systems/worldgen.md · docs/adr/0012-a-map-from-hand-made-modules.md
- do: `generateMap({ biome, modules, seed })` chooses a `Layout` for M0.A2's `assembleMap`: `cols × rows`
  modules by role weights, start and goal far apart, rotations and mirrors, retries with sub-seeds, a fixed safe layout
  last. Spots and homes from the legend with the biome's populations.
- done when: 1,000 seeds give maps that pass every check; equal seeds give equal maps; a printed map per role is in snapshots.

### M3.A5 · Fairness over thousands of seeds
- lane: A · size: S · needs: M3.A4, M3.A2
- touches: packages/worldgen/src/fair.slow.test.ts, packages/game-core/src/fair.slow.test.ts
- read: docs/game/07-fairness.md · docs/game/06-generation.md#fairness
- do: Slow tests: 10,000 seeds pass reachability by radius, start safety, goal reachable, food near the start; the cautious player
  survives the first minute on 99 % of seeds; from wherever a body can grow to its largest radius it still reaches the goal
  (M2.A5 found a place where not); 95 % of seeds give no damage in the first 20 s (M2.A5: cautious 96.5 %, greedy 87 %, random 70 %).
- done when: The slow tier is green and a failing seed is printed as a reproducible case.

### M3.A6 · Pressure over a run
- lane: A · size: S · needs: M3.A3, M3.A2
- touches: packages/game-core/src/pressure.ts, packages/game-data/data/biomes/**
- read: docs/game/05-ecosystem.md#pressure · docs/game/10-design-guidance.md
- do: Pressure rises with time and size class: more hunters at their max, shorter event cooldowns, from numbers in the biome.
  Bring the scripted players' runs to 1–3 minutes: on the first pool their medians are 24–51 s, whatever the mutations
  (docs/systems/balance.md); the objective's numbers may change too. Measure Overcharge, once a pool has crystals.
- done when: `pnpm balance` shows run lengths and deaths in the bands of docs/game/10-design-guidance.md.

## Lane B

### M3.B1 · Modules and the terrain kit
- lane: B · size: M · needs: M3.G0
- touches: packages/game-data/data/modules/**, assets/terrain/**, assets/prop/**
- read: docs/game/06-generation.md#modules · docs/game/compendium/pool.md
- do: Two or three modules per role (about 20), drawn as text grids; `bubble_vent` and terrain variants; shallow cells drawn.
  On the first pool 23 cells in the east of `pools_basin_a`'s place hold a body of 1.6 u but have no way to the goal: who grows
  there is shut in (M2.A5). Mend the first set: at the Blob's largest radius (1.6 u) `reachFrom` finds no way between some doors of `pools_basin_a` (its
  south door), `pools_basin_b` (all three), `pools_garden_a` (south) and `pools_tunnels_a` (the way round is 3 u wide).
- done when: Every module validates; a test joins all doors of each module (but `chamber`) at every body radius; a
  sheet of each assembled map role was looked at.

### M3.B2 · The remaining organisms, simple
- lane: B · size: M · needs: M3.G0
- touches: assets/organism/**
- read: docs/game/compendium/organisms.md
- do: `floating_grazer`, `tiny_swimmer`, `spore_drifter`, `prism_swimmer` with every clip, as the "Now" of their entries.
- done when: Each is told apart from the others at 64 px in black and white; asset tests pass.

### M3.B3 · Ambience and event effects
- lane: B · size: M · needs: M3.A3
- touches: apps/client/src/rendering/effects/**, apps/client/src/rendering/pool/**
- read: docs/game/compendium/effects.md · docs/game/11-art-direction.md#light
- do: `fx_motes`, `fx_caustics`, `fx_wake`, `fx_spore_cloud`, `fx_event` tints, `fx_discovery`.
- done when: A phone screenshot of each event; frame time within the budget with ambience on.

## Lane C

### M3.C1 · The ecosystem on screen
- lane: C · size: M · needs: M3.B2, M3.A2
- touches: apps/client/src/game/organisms/**
- read: docs/architecture/technical-design.md#client
- do: All organisms by instances with their clips; schools move as one; organisms out of view are culled; a level of detail
  for the far ones.
- done when: 300 things at 60 fps on the reference phone; screenshots of a crowded pool on all projects.

### M3.C2 · Events in the HUD and the world
- lane: C · size: S · needs: M3.A3
- touches: apps/client/src/ui/hud/**
- read: docs/game/13-ui-ux.md#the-hud
- do: The event banner with its countdown, its icon and one line; the edge arrow for the migration; sound hooks named for M5.C1.
- done when: Screenshots of each event's warning on phone and desktop.

### M3.C3 · The objective compass
- lane: C · size: S · needs: M3.A4
- touches: apps/client/src/ui/hud/compass.tsx
- read: docs/game/13-ui-ux.md#the-hud · docs/game/02-core-loop.md#the-objective
- do: An arrow at the screen's edge toward the Genesis Node in the last step, toward energy when the map is unexplored; never
  over the thumb. `edgeOf` and the measured edge box are there (client.md#the-hud).
- done when: Screenshots in each layout; the arrow points right in a test with a known map.

## Lane D

### M3.D1 · A full pool within budget
- lane: D · size: M · needs: M3.C1
- touches: apps/client/src/perf/**, e2e/specs/perf.spec.ts
- read: docs/architecture/technical-design.md#client · docs/systems/client.md
- do: Measure frame time and step cost in a full pool with events on the reference phone and a 2019 laptop; fix what is over;
  a perf spec that fails when a scripted run passes the budget in CI's browser.
- done when: 60 fps on the reference phone with 300 things; numbers in docs/systems/client.md.

### M3.D2 · Seeds and the replay viewer
- lane: D · size: S · needs: M3.A4, M1.D1
- touches: apps/client/src/dev/**, tools/scripts/play.mjs
- read: docs/systems/testing.md#the-dev-handle
- do: `?seed=` for a run; the dev panel shows the seed and copies a bug file (seed, log, rules version); `?replay=<file>` watches a
  run with scrubbing.
- done when: A bug file from a phone replays in the viewer and in Node to one hash.

## Gate

### M3.G1 · Gate: is the pool alive?
- lane: G · size: S · needs: M3.A5, M3.A6, M3.B1, M3.B3, M3.C2, M3.C3, M3.D1, M3.D2
- touches: docs/project/**, docs/milestones/**
- read: docs/game/10-design-guidance.md · docs/project/playtest.md
- do: Ten runs each by three people on new seeds: do runs feel different; is danger readable and fair; does the pool feel alive?
  Correct M4's cards.
- done when: The director agrees; the fairness slow tier is green.
