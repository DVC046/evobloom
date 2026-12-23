# M1 · The first mutation (mvp)

**Goal:** prove one thing: it is fun to start as a primitive organism and become something different in a few minutes.
One pool (the sample), food, growth, a hunter and a predator that warn, evolution energy and a choice of three, a run
that ends in success or failure.
**The gate decides the project.** If the director says it is not fun, its fixes become cards that come before the rest
of M2; a verdict still awaited holds nothing back (collaboration.md#gates).

## Lane A

### M1.A1 · Resources and feeding
- lane: A · size: M · needs: M0.A3
- touches: packages/game-core/src/food/**, packages/game-core/src/feed.ts
- read: docs/game/03-creature.md#feeding · docs/game/05-ecosystem.md#populations · docs/adr/0013-effects-and-behaviours-by-primitive.md
- do: Resources from data at the map's spots: bites, biomass, energy, regrowth in steps; contact feeding by diet and size; a
  spatial hash (cells of 4 u) in stable order. `fed` and `energy_collected` events. Food a body may not eat yet is passed
  through, not blocked.
- done when: Tests for diet, bites, regrowth timing, food at the radius's edge; a spawn never lands inside rock; equal hashes.

### M1.A2 · Growth and size classes
- lane: A · size: S · needs: M1.A1
- touches: packages/game-core/src/creature/grow.ts, packages/game-core/src/creature/grow.test.ts
- read: docs/game/03-creature.md#growth
- do: Biomass raises the size class at the body's `growAt`; radius and speed by class; growing is refused while it would overlap
  rock (it waits a step and retries). `grew` events.
- done when: Growing in a narrow tunnel never pushes the creature into rock (property test); class 5 is the ceiling.

### M1.A3 · Health, damage and the warning rule
- lane: A · size: M · needs: M0.A3
- touches: packages/game-core/src/damage.ts, packages/game-core/src/attack/**
- read: docs/game/03-creature.md#health · docs/game/07-fairness.md#the-floors · docs/game/07-fairness.md#how-danger-shows
- do: One damage path: capped by `MAX_HIT_DAMAGE`, mercy steps after a hit, `damaged` and `died`. Attacks as a phase machine
  (warn ≥ 30 steps, lunge, bite, cooldown) with the reach fixed at the warning's start; `warning_started` with place and
  reach. Stunned as a state.
- done when: A property test finds no hit without a warning of at least 30 steps before it; a hit outside the shown reach is
  impossible; equal hashes.

### M1.A4 · Organisms I: the hunter and the predator
- lane: A · size: M · needs: M1.A1, M1.A3
- touches: packages/game-core/src/organisms/**, packages/game-core/src/behaviours/**
- read: docs/systems/ecosystem.md#attacks · docs/game/05-ecosystem.md#behaviours · docs/game/05-ecosystem.md#the-organisms ·
  docs/adr/0013-effects-and-behaviours-by-primitive.md
- do: The behaviour runner (the first that applies) with `wander`, `seek_food`, `hunt`, `territory`; organisms move by the same
  circle rule; a hunter attacks only what it may eat by size. Small Hunter and Basic Predator from data; the Nutrient Cell
  with `drift` as food that moves.
- done when: 500 random runs end without a stuck organism; a predator never leaves its territory beyond its radius; no code
  names an organism.

### M1.A5 · Evolution energy and the first offer
- lane: A · size: M · needs: M1.A1
- touches: packages/game-core/src/evolve/**, packages/game-core/src/effects/**
- read: docs/game/03-creature.md#evolution-energy · docs/game/04-mutations.md#the-offer ·
  docs/game/04-mutations.md#the-six-of-the-mvp
- do: Energy fills to the body's `evolveAt`; `evolution_ready` pauses the steps until a choice frame; a simple offer (three distinct
  from the start pool by rarity weight, `rng.fork('offer')`). Effects `stat`, `burst_on_turn`, `magnet` and the armour `stat`
  applied to derived stats once per change. `mutated` events. The magnet moves food: fill `world.food.grid`
  again and hash the places (docs/systems/simulation.md#food).
- done when: A choice in the log replays to the same creature; each effect changes the number it names and nothing else.

### M1.A6 · The run: the objective, success and failure
- lane: A · size: S · needs: M1.A2, M1.A3, M1.A5, M0.A4
- touches: packages/game-core/src/objective.ts, packages/game-core/src/summary.ts
- read: docs/game/02-core-loop.md#the-objective · docs/game/02-core-loop.md#how-a-run-ends
- do: The objective's steps from data (collect energy, evolve, reach the goal and hold); the end by success, death or giving
  up; a `RunSummary` from the events (time, size, mutations, what hurt it, what it ate).
- done when: Each ending is a golden run, and the summary of a replay equals that of the live run.

## Lane B

### M1.B1 · Food, the first organisms and the Genesis Node, simple
- lane: B · size: M · needs: M0.B4
- touches: assets/resource/**, assets/organism/**, assets/structure/**
- read: docs/game/compendium/pool.md · docs/game/compendium/organisms.md#small-hunter ·
  docs/game/compendium/organisms.md#basic-predator · docs/game/compendium/organisms.md#nutrient-cell
- do: `nutrient_particle`, `algae_cluster`, `energy_crystal`, `rare_matter`, `nutrient_cell`, `small_hunter`, `basic_predator`,
  `genesis_node`, as the "Now" of their entries, with every clip.
- done when: Asset tests pass within budget; the hunter's `warn` reads in black and white at 64 px; sheets were looked at.

### M1.B2 · The first three parts
- lane: B · size: M · needs: M0.B4
- touches: assets/part/propulsion_tail/**, assets/part/reinforced_membrane/**, assets/part/absorption_pores/**
- read: docs/game/compendium/creature.md#propulsion-tail · docs/game/compendium/creature.md#reinforced-membrane ·
  docs/game/compendium/creature.md#absorption-pores
- do: The three parts on their sockets with their clips, as the "Now" of their entries; a sheet of the Blob with each and with all.
- done when: Each part changes the outline seen from above at 64 px; the asset tests pass, and one holds every part's
  `socket` against its mutation's data (`part.socket`).

### M1.B3 · Feedback effects
- lane: B · size: M · needs: M0.C3
- touches: apps/client/src/rendering/effects/**, apps/client/src/game/creature/Creature.tsx
- read: docs/game/compendium/effects.md · docs/game/11-art-direction.md#effects
- do: `fx_feed`, `fx_absorb`, `fx_grow`, `fx_mutation`, `fx_energy`, `fx_hurt`, `fx_warn`, `fx_dissolve` as the "Now" of their
  entries: pooled, instanced, read from events; reduced motion respected. On `grew` the Blob swells to its
  new radius (`Creature.tsx` takes `radius` at once today, so it jumps a size).
- done when: A recorded run shows each one on the phone project; draw calls stay within the budget with ten at once.

## Lane C

### M1.C1 · Organisms and food on screen
- lane: C · size: M · needs: M1.B1, M1.A4
- touches: apps/client/src/game/organisms/**, apps/client/src/game/food/**, apps/client/src/game/samples.ts
- read: docs/architecture/technical-design.md#client · docs/game/11-art-direction.md#motion
- do: Instances by kind from the world's arrays; a glow level per instance, so that one hunter's warning does not light every
  `glow_danger` (the library's level is one per slot: client.md#rendering); clips by state stretched to the data's steps; bitten algae lose fronds; the
  Genesis Node's clips follow the objective. `sampleContent` leaves the pool without organisms until they are drawn: take that line and its
  `&wild` switch out (`samples.ts`, the driver's `play`, `replay.ts`). Effects start from events already; a hurt organism does not flash yet.
- done when: A run with 60 things holds 60 fps on the reference phone; a warning is visible on screen and in a screenshot.

### M1.C2 · The HUD
- lane: C · size: M · needs: M1.A6
- touches: apps/client/src/ui/hud/**, packages/game-data/locales/en/ui.json
- read: docs/game/13-ui-ux.md#the-hud · docs/adr/0008-layouts-by-screen-class.md
- do: Health meter, evolution ring, the objective line with progress (`objectiveProgress` of game-core), the edge arrow for off-screen warnings, pause; from a
  projection written ten times a second; four layouts; the bottom 40 % free on the upright phone.
- done when: Screenshots on all six projects; `?lang=qps` fits; no React render per step (a test counts).

### M1.C3 · The mutation choice
- lane: C · size: M · needs: M1.A5
- touches: apps/client/src/ui/choice/**, apps/client/src/game/creature/parts.ts
- read: docs/game/13-ui-ux.md#the-mutation-choice · docs/adr/0015-one-modular-creature.md
- do: The pool slows and dims; three `MutationCard`s rise; tap, click or 1–3 chooses; the choice enters the log; the part grows on
  its socket. It replaces the stopgap in `game/session.ts` that takes the first card. Parts load by the manifest; a missing model shows a placeholder.
  Membrane nodes of a part wear the creature's own `skin` (`creature/model.ts`), so they flash with it. `absorption_pores` costs 13 draw
  calls as it is built (the ring, and two slots on each of six moving pores; twice that if it throws a shadow), of the 150 a frame may cost
  (`DRAW_BUDGET`): draw its pores instanced or merged, their ripple kept, and count the calls of the Blob with all three parts.
- done when: The choice works by touch, mouse and keys on all projects; a replay shows the same parts.

### M1.C4 · Title, run, result
- lane: C · size: S · needs: M1.C2, M1.C3
- touches: apps/client/src/ui/screens/**, apps/client/src/app/flow.ts
- read: docs/game/13-ui-ux.md#screens · docs/game/13-ui-ux.md#results
- do: Play opens a run on the sample; pause (resume and leave are in `ui/hud/Hud.tsx`; add restart, and make leaving a quit); a simple result: outcome, time, size, the mutations taken;
  play again. The session feeds a `RunTally` after every step for the result; quit is one frame with `BUTTON.quit`, taken and logged
  although the session is paused (docs/systems/simulation.md#the-summary).
- done when: Title → run → result → run again works by touch and by keys; e2e covers it.

### M1.C5 · What the first pool still hides
- lane: C · size: S · needs: M1.C1
- touches: apps/client/src/game/organisms/**, assets/structure/genesis_node/**
- read: docs/systems/pool-scene.md#organisms-and-food · docs/game/compendium/pool.md#genesis-node
- do: The Genesis Node, 3 u wide and closed, hides the creature that holds in its light (2 u from its middle): let it be seen
  (the node opens part way as it comes near, or another answer in the Compendium entry, kept in the contract). A hurt organism
  flashes as the creature does (`fx_hurt` shows on it, its body does not): a level per instance, like the glow.
- done when: A screenshot with the creature in the node's light shows it; a hurt organism flashes in a film.

## Lane D

### M1.D1 · The run recorder and the dev panel
- lane: D · size: S · needs: M1.A6
- touches: apps/client/src/dev/**, tools/scripts/play.mjs, package.json
- read: docs/systems/testing.md#the-dev-handle · docs/lanes/D-platform.md
- do: Every run in development keeps seed and log; `?dev` panel: save the run as a file, step, slow motion, show reaches and homes;
  `pnpm play <file>` replays it headless and prints the summary (`RunTally`) and hash.
- done when: A run saved from the phone replays in Node to the same hash.

### M1.D2 · e2e: a run end to end
- lane: D · size: S · needs: M1.C4, M0.D3
- touches: e2e/specs/run.spec.ts, e2e/fixtures/**
- read: docs/systems/testing.md#the-gamedriver
- do: The driver gains `feedUntil`, `choose(i)`, `waitFor(event)`; a spec that grows, evolves twice and wakes the Node by a
  scripted route; one that dies to the predator.
- done when: Both pass on all six projects with the same hash as Node.

### M1.D3 · Checks that hold on a busy machine
- lane: D · size: S · needs: M1.D2
- touches: packages/game-core/src/cost.slow.test.ts, e2e/specs/run.spec.ts, docs/systems/**
- read: docs/systems/simulation.md#the-cost · docs/systems/testing.md#three-tiers
- do: `pnpm check` failed in both runs of M0.G1 at `cost.slow.test.ts` (99th percentile 222–288 µs against 62.5, on a processor 70–90 % busy
  with other work): measure in a way that other programs do not decide (the best of several rounds, or the median with a wider limit) and
  that still fails when a step gets twice as dear. In `e2e --all`, "a hidden tab pauses the run" saw no new frame
  in 5 s, once: find out whether the canvas only stood still under load (then wait as long as the run's start does) or stopped.
- done when: Both pass five times in a row beside a busy machine; a step made twice as dear on purpose fails the cost test.

## Gate

### M1.G1 · Gate: is it fun?
- lane: G · size: S · needs: M1.B2, M1.B3, M1.C1, M1.C4, M1.D1, M1.D2, M1.D3
- touches: docs/project/**, docs/milestones/**
- read: docs/game/10-design-guidance.md · docs/project/playtest.md
- do: The director and two other people play ten runs each on phones and desktops; a run with 60 things holds 60 fps on the
  reference phone (M1.C1); write what they felt in playtest.md; decide:
  go, change and retest, or stop. Correct M2's cards.
  On a phone too: is the HUD read at a glance, does the arrow toward a hunter out of view come early enough (M1.C2)?
  Save a run on the real phone (`/?play&dev`, Save run) and `pnpm play` it: the same hash (M1.D1)?
- done when: The director says "fun", or the cards that get there are written and the open cards of M2 need them.
