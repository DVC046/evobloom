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
- read: docs/game/05-ecosystem.md#behaviours · docs/systems/ecosystem.md · docs/systems/simulation.md#what-is-near
- do: `flee`, `school`, `divide` in `BEHAVIOURS` (null so far); organisms eat each other by the same rule as the player.
  Whoever looks for others asks a `NearGrid`, in its fixed order: today each hunter looks at every organism.
  Extend `docs/systems/ecosystem.md`.
- done when: 1,000 random runs end without a stuck or escaped organism; cost per step within the aim with 300 things.

### M3.A2 · The other organisms and the rare one
- lane: A · size: M · needs: M3.A1
- touches: packages/game-data/data/organisms/**, packages/game-core/src/organisms/**
- read: docs/game/05-ecosystem.md#the-organisms · docs/game/08-discovery.md#rare-discoveries · docs/systems/ecosystem.md#who-lives-in-a-pool
- do: Their data is there; `HOMES` leaves their roles out. Floating Grazer, Tiny Swimmer, Spore Drifter (the spore cloud on
  touch, `spore_burst`); populations kept between min and max by spawns out of sight, which M3.A3 calls too.
  The Prism Swimmer's behaviour; what brings it is its event (M3.A3).
- done when: Each behaves as its row says in a golden run; populations hold their bands over 20 minutes.

### M3.A3 · Events and the director
- lane: A · size: M · needs: M3.A2
- touches: packages/game-core/src/events/**
- read: docs/game/05-ecosystem.md#events · docs/game/07-fairness.md#the-floors · docs/systems/ecosystem.md#moving
- do: The director picks events by weight after `earliest`, never two at once, with cooldowns; each warned ≥ 180 steps
  (`event_warned`), then its effect (bloom, migration, surge) for its duration. Bloom and surge add food beyond
  the spots: `world.food` has one place per spot so far (docs/systems/simulation.md#food). The surge brings the Prism
  Swimmer (`spawnOrganism`, M3.A2). 13 % of the pools from a seed have no crystal module (M3.A4): the surge needs another place there, or the generator a
  crystal module always. Migrating predators cross the pool: they have no den, and a territory's edge is as hard as rock to its owner.
- done when: A property test finds no event without its warning; the three events show in golden runs.

### M3.A4 · Maps from modules by a seed
- lane: A · size: M · needs: M3.B4
- touches: packages/worldgen/src/**
- read: docs/game/06-generation.md · docs/systems/worldgen.md · docs/adr/0012-a-map-from-hand-made-modules.md
- do: `generateMap({ biome, modules, seed })` chooses a `Layout` for M0.A2's `assembleMap`: `cols × rows`
  modules by role weights, start and goal far apart, retries with sub-seeds, a fixed safe layout last. Turns and mirrors
  are chosen so that doors meet: turned at random, only 34 % of 400 pools let the smallest Blob reach the goal, and 4 %
  the largest (M3.G0; the doors that stop it: M3.B4), too few for 32 tries.
- done when: 1,000 seeds give maps that pass every check, the share that needed a retry printed; equal seeds give equal
  maps; a printed map per role is in snapshots.

### M3.A5 · Fairness over thousands of seeds
- lane: A · size: S · needs: M3.A4, M3.A2, M3.A8
- touches: packages/worldgen/src/fair.slow.test.ts, packages/game-core/src/fair.slow.test.ts
- read: docs/game/07-fairness.md · docs/game/06-generation.md#fairness
- do: `poolProblems` and 1,000 seeds are there (M3.A4; a map takes 40 ms, so 10,000 take about 7 minutes: speed `reachFrom` up first: it also holds the page up as a run opens, 30 ms on a desktop, worldgen.md#from-a-seed). Slow tests: 10,000 seeds pass reachability by radius, start safety, goal reachable, food near the start; the cautious player
  survives the first minute on 99 % of seeds; from wherever the creature may grow it still reaches the goal (M3.A8); 95 % of seeds give no damage in the first 20 s (on pools by seed, 200 each: cautious and greedy 100 %, random 94 %).
- done when: The slow tier is green and a failing seed is printed as a reproducible case.

### M3.A6 · Pressure over a run
- lane: A · size: S · needs: M3.A3, M3.A7
- touches: packages/game-core/src/pressure.ts, packages/shared/src/schemas/content.ts, packages/game-data/data/biomes/**
- read: docs/game/05-ecosystem.md#pressure · docs/game/10-design-guidance.md#what-we-measure · docs/systems/balance.md
- do: Pressure rises with time and size class: more hunters at their max, shorter event cooldowns, from numbers in the biome.
  Runs keep the length M3.A7 gave them. Nearly nobody dies today (4 of 600 on pools by seed, with events): the pool should be able to win. Measure
  Overcharge, now that pools have crystals.
- done when: `pnpm balance` shows medians of 1–3 minutes still, and deaths in new bands written into docs/systems/balance.md.

### M3.A7 · A run of one to three minutes
- lane: A · size: M · needs: M3.D3, M3.A8
- touches: packages/game-data/data/objectives/**, packages/game-core/src/players/**, packages/game-core/src/golden/**, e2e/specs/**
- read: docs/systems/balance.md · docs/game/02-core-loop.md#the-objective
- do: Runs of 43–59 s on pools by seed (M3.D3; 23–39 s on the first pool) leave events (from 20–40 s) little time. M3.G0 tried, on 12 such
  pools, 36 runs a player (cautious / greedy / random): 40 energy and two evolutions 29 / 34 / 62 s; with M3.A8's rule **100 and
  three 74 / 63 / 113 s**, 140 and five 96 / 80 s (random not measured). **The director's choice, open (M3.G1);**
  recommended: 100 and three, since people are slower than these players. Build that as the default, in data only; measure
  again on generated pools; new bands, the GDD's numbers, and the specs and golden runs that win a run.
- done when: Each player's median is 1–3 minutes on 200 seeds, and no run is left unended.

### M3.A8 · Grow only where there is a way out
- lane: A · size: S · needs: M3.G0
- touches: packages/game-core/src/creature/**, packages/game-core/src/world.ts, packages/worldgen/src/reach.ts
- read: docs/systems/creature.md#growth · docs/systems/worldgen.md#reachability
- do: Growth already waits where the larger body does not fit; let it wait too where that body has no way to the goal: the
  north-east of the first pool, the inside of a chamber (its mouth is 2 u, on purpose). The map carries, per radius of the
  body, from where the goal is reached (worked out once, not in the step); `grow` asks it. No map can then shut a
  creature in. M3.G0 tried it with scripted players: of 72 runs a pool size to 140 energy and five evolutions (cautious
  and greedy), 6 on the first pool and 25 on 4 × 3 pools had not ended after 5 minutes; with the rule, all had. Raise `RULES_VERSION`; the rule
  goes into docs/game/03-creature.md. If waiting puzzles players (M3.G1), a cue is a card.
- done when: A property test: wherever the creature grew, it reaches the goal; making the map's part is measured in ms.

## Lane B

### M3.B1 · Modules and the terrain kit
- lane: B · size: M · needs: M3.B4
- touches: packages/game-data/data/modules/**, assets/terrain/**, assets/prop/**
- read: docs/game/06-generation.md#modules · docs/game/compendium/pool.md
- do: Two or three modules per role (about 20), drawn as text grids; their weights keep the roles' shares (docs/systems/worldgen.md#from-a-seed); `bubble_vent` and terrain variants; shallow cells drawn.
- done when: Every module validates and passes M3.B4's door test; a sheet of each assembled map role was looked at.

### M3.B4 · Mend the doors of the first modules
- lane: B · size: S · needs: M3.G0
- touches: packages/game-data/data/modules/**, packages/worldgen/src/**
- read: docs/game/06-generation.md#modules · docs/systems/worldgen.md#reachability
- do: The largest Blob (1.6 u) must get from any door of a module to any other. Today it does not, alone with open water outside:
  `pools_basin_a` (no door joins another), `pools_basin_b` (none), `pools_garden_a` (its south door), `pools_tunnels_a` (the way
  round is 3 u wide). Move their rocks, change nothing else; every smaller radius passes already. The first pool is made of
  two of them: its snapshot, the pictures and the specs' seeds may move. It holds M3.A4 up, so it comes before M3.B1.
- done when: A test joins all doors of each module at every body radius (`chamber` has one door); `firstPool` still passes.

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
- do: `fx_motes`, `fx_caustics`, `fx_wake`, `fx_spore_cloud`, `fx_event` tints, `fx_discovery`; bubbles rising from the
  `bubble_vent`s (`PoolLayout.vents`, drawn still by M3.B1).
- done when: A phone screenshot of each event; frame time within the budget with ambience on.

## Lane C

### M3.C1 · The ecosystem on screen
- lane: C · size: M · needs: M3.B2, M3.A2
- touches: apps/client/src/game/organisms/**
- read: docs/systems/pool-scene.md#organisms-and-food · docs/systems/client.md#what-a-frame-costs
- do: The herds are instanced already, but sized to who lives when a run begins and what divides (`mostAlive`, M3.A1): let them take spawns too. The four
  new kinds with their clips; a cell's `divide` at a `divided` event (it only appears today); the spore cloud's swelling (its `warning_started` has `reach` 0, and `warningIn` reads only biters, so its `fx_warn`
  ends at once today; `swell` ends in the pose `burst` starts from) and `spore_burst`; `flee` is a loop, so it needs its
  `LOOP_SECONDS`; the four have no `dissolve` clip by their contract, so the dead would vanish at once: shrink them or add the clip; who is only stunned flashes too (debt.md); what is out of view
  costs nothing. No level of detail: the camera looks from above, all in view is about equally far.
- done when: Screenshots of a crowded pool on all projects, within the draw budget; the phone's look is on M3.G1.

### M3.C2 · Events in the HUD and the world
- lane: C · size: S · needs: M3.A3
- touches: apps/client/src/ui/hud/**
- read: docs/game/13-ui-ux.md#the-hud
- do: The event banner with its countdown, its icon and one line; the edge arrow for the migration; sound hooks named for M5.C1.
  The rules send `event_warned`, `event_started`, `event_ended`; `world.director.now` has the steps and every place (ecosystem.md#events).
  Look at each event in the world too: a bloom's leftovers vanish at its end (M3.A3 looked at none on screen).
- done when: Screenshots of each event's warning on phone and desktop.

### M3.C3 · The objective compass
- lane: C · size: S · needs: M3.G0
- touches: apps/client/src/ui/hud/**
- read: docs/game/13-ui-ux.md#the-hud · docs/systems/hud.md#the-hud
- do: An arrow at the screen's edge toward the Genesis Node in the last step; before it, toward the nearest food that can be
  bitten when none is in view (in a pool of 64 × 48 u that will happen). Never over the thumb; told from a hunter's arrow at a
  glance. `edgeOf` and the measured edge box are there. The first pool is enough to build it on.
- done when: Screenshots in each layout; the arrow points right in a test with a known map.

## Lane D

### M3.D1 · A full pool within budget
- lane: D · size: M · needs: M3.C1, M3.A3, M3.D3
- touches: apps/client/src/perf/**, e2e/specs/perf.spec.ts
- read: docs/systems/client.md#what-a-frame-costs · docs/systems/simulation.md#the-cost
- do: Measure frame time and step cost in a full generated pool with events, on the desktop, whole and with the processor
  slowed (the browser's throttling); how long a run takes to open; fix what is over; the ground out of view costs nothing already (M3.D3); a full pool joins
  the step cost test; a perf spec that fails when a scripted run passes the draw budget.
- done when: 300 things within the budgets on the desktop; numbers in docs/systems/client.md; the phone's 60 fps is on M3.G1.

### M3.D2 · Seeds and the replay viewer
- lane: D · size: S · needs: M3.G0
- touches: apps/client/src/dev/**, packages/shared/src/schemas/run-file.ts, tools/scripts/play.mjs
- read: docs/systems/testing.md#a-recorded-run · docs/systems/testing.md#the-dev-panel
- do: `?seed=` and Save run are there. Left: the panel shows the seed; the run file keeps its `RunStart` (debt.md: a run with
  `?unlock=all` diverges on replay), so its version rises; a viewer in development that opens a run file and watches it with
  pause, speed and scrubbing (back is a replay from the start).
- done when: A run saved with `?unlock=all` replays in the viewer and in Node to one hash.

### M3.D3 · The game on pools by seed
- lane: D · size: M · needs: M3.A4, M3.D2
- touches: apps/client/src/game/samples.ts, packages/game-core/src/players/**, packages/shared/src/schemas/run-file.ts, tools/scripts/**, e2e/**
- read: docs/systems/worldgen.md · docs/systems/balance.md#the-runner · docs/systems/testing.md#a-recorded-run
- do: Nothing plays M3.A4's maps yet: the game, `pnpm balance` and `pnpm play` all use `firstPool`. Play, Play again and Restart
  open the pool of the run's seed; `?play=first_pool` stays for the specs that know it; a run file says which it was. The
  scripted players play a map per seed: new bands. Look at the drawing, the camera and the shadows at 64 × 48 u, and at how
  long making a map holds the page up.
- done when: Two seeds show two pools in screenshots; a run on one replays in Node to its hash; the balance has its bands.

## Gate

### M3.G1 · Gate: is the pool alive?
- lane: G · size: S · needs: M3.A5, M3.A6, M3.A7, M3.B1, M3.B3, M3.C2, M3.C3, M3.D1, M3.D2
- touches: docs/project/**, docs/milestones/**
- read: docs/game/10-design-guidance.md · docs/project/playtest.md
- do: Every visit starts on seed 1 (`seedOf`), so its first pool is always the same: draw a visit's first seed before people play. Ten runs each by three people on new seeds: do runs feel different; is danger readable and fair; does the pool feel alive?
  On a real phone: 60 fps in a full pool (`&perf`)? **To decide:** how long a run is, by its objective (M3.A7: 100 energy and three
  evolutions by default); whether growth that waits for a way out (M3.A8) is understood. Correct M4's cards.
- done when: The director agrees; the fairness slow tier is green.
