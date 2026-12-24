# M2 · Evolution (mvp)

**Goal:** evolution with depth: all six mutations with ranks, the controlled offer, synergies, movement that feels
different with every mutation, and scripted players that tell us the balance. Still one pool (the sample).

Re-read at M2.G0 (2026-12-23), before the director's verdict on M1.G1: what M1 left is in each card. Ranks already work in
the offer, the effects and the cards' text (M1.A5, M1.C3); the hunt already reads the creature's `detection`; `RunStart.unlocked`
already feeds the pool, but the profile holds no research before M4.D1, so a fresh profile never sees Camouflage Skin or
Electric Membrane (`unlock: research`) without `?unlock=all` (M2.D2). A new rule raises `RULES_VERSION` and re-pins the golden
runs (docs/systems/simulation.md#the-rules-version).

### M2.G0 · Re-read the plan after the first mutation
- lane: G · size: S · needs: M1.B2, M1.B3, M1.C1, M1.C4, M1.D1, M1.D2
- touches: docs/milestones/**, docs/game/**
- read: docs/roadmap.md · docs/project/playtest.md
- do: Run the machine half of M1.G1 (`pnpm check`, `pnpm e2e --all`), then go through these cards with what it and any
  verdict of the director so far taught. Correct numbers and scope, split what grew, drop what is not needed, add read sets
  for the systems docs that now exist. A verdict still awaited holds nothing back (collaboration.md#gates).
- done when: The docs tests pass and every lane has a free card.

## Lane A

### M2.A1 · Regeneration, the pulse and camouflage
- lane: A · size: M · needs: M2.G0
- touches: packages/game-core/src/effects/**, packages/game-core/src/creature/**, packages/game-core/src/events.ts,
  packages/game-core/src/golden/**
- read: docs/game/04-mutations.md#the-six-of-the-mvp · docs/systems/creature.md#stats · docs/systems/creature.md#health ·
  docs/systems/ecosystem.md#behaviours · docs/adr/0013-effects-and-behaviours-by-primitive.md
- do: The primitives `regen` (after steps without a hit), `pulse` (charge, radius, stun, damage to the smaller, through `hurt`
  and `stun`; `pulse_fired`) and `camouflage` (`detection` falls while still and comes back for steps after feeding: so it
  changes by the step, not only in `derive`; the hunt reads it already). Add each kind to `PLAYED`: Regenerative Cells then
  joins the offer of a fresh profile, the other two with `?unlock=all` (M2.D2). Raise the rules version.
- done when: Tests for each number at its edges; a hunter loses a still, camouflaged creature at the documented distance.

### M2.A2 · Ranks, tested on the real data
- lane: A · size: S · needs: M2.G0
- touches: packages/game-core/src/evolve/ranks.test.ts
- read: docs/game/04-mutations.md#ranks · docs/systems/creature.md#the-offer
- do: The offer, the effects and the cards know ranks since M1.A5 (the client reads `Grown.rank`): test every rank of every
  mutation in the real data, taken in a run up to III, and that the offer never shows one past it.
- done when: Rank III is never exceeded; derived stats at each rank equal the data.

### M2.A3 · The controlled offer
- lane: A · size: M · needs: M2.G0
- touches: packages/game-core/src/evolve/offer.ts, packages/game-core/src/evolve/offer.test.ts,
  packages/shared/src/rules/offer.ts, packages/game-core/src/world.ts, packages/game-core/src/feed.ts
- read: docs/game/04-mutations.md#the-offer · docs/adr/0022-controlled-randomness-the-mutation-offer.md ·
  docs/game/07-fairness.md#controlled-randomness · docs/systems/creature.md#the-offer
- do: Three distinct, never three of one family, rarity weights, the biome's `familyWeights`, the food's `bias` (kept by the
  feeding), a boost toward a synergy the creature half has (a no-op until M2.A4's data), the pity counter, full sockets skipped;
  the world's `pool` stays the source (research from `start`). Raise the rules version.
- done when: Distribution tests over 100,000 seeded offers match the weights within 1 %; pity always fires by the fifth offer.

### M2.A4 · Synergies
- lane: A · size: S · needs: M2.A1
- touches: packages/game-core/src/synergy.ts, packages/shared/src/schemas/content.ts, packages/game-data/data/synergies/**,
  packages/game-data/locales/en/content.json, tools/validation/src/kinds.ts, packages/game-core/src/events.ts
- read: docs/game/04-mutations.md#synergies · docs/systems/tooling.md#content-kinds · docs/systems/creature.md#stats
- do: The kind `synergies` (needs by tags or mutations, adds effects, hidden flag); the four of the MVP as data with their text
  keys; turning on checked when a mutation is taken; `synergy_on` events; the offer's boost (M2.A3) reads them. Raise the rules
  version.
- done when: Each synergy changes what its table row says; a hidden one carries its flag in the data for the Archive (M4).

### M2.A5 · Scripted players and tuning
- lane: A · size: M · needs: M2.A3, M2.A4
- touches: packages/game-core/src/players/**, packages/game-core/src/balance.slow.test.ts, packages/game-data/data/mutations/**,
  packages/game-data/data/synergies/**
- read: docs/game/10-design-guidance.md#what-we-measure · docs/systems/testing.md#the-gamedriver ·
  docs/systems/simulation.md#golden-runs
- do: Players as input sources: cautious, greedy, random; they steer by the world's state, choose by a profile (the e2e
  GameDriver always takes the first card and feeds by the nearest food: a greedy start). Bands for run length (1–3 minutes;
  the driver's greedy seed 1 woke the Node at 1:09 in M1.D2), deaths by cause, mutations per run, size at the end, with all
  six played (`unlocked` all). Measure the synergies too (Arc Wake's numbers are a first guess). Tune the data until the bands hold; the golden runs' content is frozen, so tuning moves no hash.
- done when: The slow tier asserts the bands on 200 seeds per player; the numbers are in docs/systems/simulation.md.

## Lane B

### M2.B1 · The other three parts
- lane: B · size: M · needs: M2.G0
- touches: assets/part/regenerative_cells/**, assets/part/electric_membrane/**, assets/part/camouflage_skin/**,
  assets/part/propulsion_tail/**, assets/part/reinforced_membrane/**, assets/part/absorption_pores/**, assets/scenes/blob_parts.ts
- read: docs/game/compendium/creature.md#regenerative-cells · docs/game/compendium/creature.md#electric-membrane ·
  docs/game/compendium/creature.md#camouflage-skin · docs/systems/assets.md#sockets · docs/systems/assets.md#the-sheet
- do: The three parts with their clips; ranks shown by the part's scale or count as the entries say, for the first three parts
  too (M1.B2 made their rank I); `blob_parts` shows all six on the Blob at every size class.
- done when: Every combination of the six renders without overlap at 64 px; the asset tests pass.

### M2.B2 · Mutation and family icons, card pictures
- lane: B · size: S · needs: M2.G0
- touches: apps/client/src/ui/kit/icons.tsx, apps/client/src/ui/kit/pictures/**
- read: docs/game/compendium/ui-and-audio.md#icons · docs/game/compendium/ui-and-audio.md#mutation-cards ·
  docs/systems/client.md#the-kit
- do: An icon per family and per mutation in the kit's style; the card's small picture of the part on a Blob silhouette (a
  rendered still, until M4.C5 makes it live).
- done when: `?gallery` shows them all; they read at 24 px on the small phone.

### M2.B3 · Mutation effects
- lane: B · size: M · needs: M2.A1, M2.A4
- touches: apps/client/src/rendering/effects/**
- read: docs/game/compendium/effects.md · docs/systems/client.md#effects
- do: `fx_pulse` (on `pulse_fired`, its glow growing over `pulse_charging`), a soft glow on `healed`, the camouflage shimmer (deeper as `detection` falls) (a material uniform), the synergy flare (on `synergy_on`), the burst's
  wake, its charge (`charge_left`, `charge_fired`) (`fx_mutation` has its family's colour since M1.B3).
- done when: A recorded run with all six (`?unlock=all`) shows each; reduced motion turns them to fades.

## Lane C

### M2.C1 · The modular creature on screen
- lane: C · size: M · needs: M2.B1
- touches: apps/client/src/game/creature/**
- read: docs/adr/0015-one-modular-creature.md · docs/adr/0016-rigid-parts-and-procedural-squash.md ·
  docs/systems/pool-scene.md#the-creature-and-the-pool
- do: All six parts on their sockets (the three of M1 are drawn since M1.C3), ranks drawn from `Grown.rank`, several skin
  overlays together; parts' clips follow the creature (a tail's beat follows speed, pores ripple on feeding).
- done when: Every combination looks right in a sheet of screenshots from a dev route; no draw-call growth past the budget.

### M2.C2 · The full mutation cards
- lane: C · size: S · needs: M2.B2, M2.A3, M2.A4
- touches: apps/client/src/ui/choice/**, apps/client/src/ui/kit/kit.tsx, apps/client/src/ui/kit/kit.css,
  apps/client/src/ui/hud/**
- read: docs/game/13-ui-ux.md#the-mutation-choice · docs/systems/client.md#the-kit
- do: Picture and family icon added to what the card shows since M1.C3 (family, rarity, rank, blurb; the picture is on it since
  M2.B2, `partPicture`); what it changes in one
  line; a hint when it opens a synergy (`newlyOn`; not for a `hidden` one); a line in the HUD on `synergy_on`. On 360 × 640 the sheet already hides the creature (M1.C3): it must not grow taller. The
  reroll comes with its research (M4.A2).
- done when: Screenshots on all six projects and in `?lang=qps`.

### M2.C3 · Movement feel by mutation
- lane: C · size: S · needs: M2.G0
- touches: apps/client/src/game/creature/feel.ts, apps/client/src/game/creature/feel.test.ts,
  apps/client/src/rendering/camera/view.ts
- read: docs/game/11-art-direction.md#motion · docs/systems/client.md#rendering
- do: Squash, wobble and breath follow the creature's derived stats and parts (more armour heavier, a burst stretching more),
  so the three parts drawn now show it and the next three follow by their stats; the camera's lag follows speed.
- done when: A side-by-side recording of the Blob with and without each of the three parts drawn shows the difference; values in
  one table.

## Lane D

### M2.D1 · The balance runner
- lane: D · size: S · needs: M2.A5
- touches: tools/scripts/balance.mjs, package.json, packages/game-core/src/players/**
- read: docs/systems/testing.md · docs/lanes/D-platform.md · docs/systems/balance.md
- do: `pnpm balance [--player x] [--seeds n]`: runs scripted players in worker threads, prints the bands and a table of mutation
  pick rates and win rates, writes a CSV in `.logs/`. Make the two balance slow tests quicker too (9–15 minutes on a
  busy machine): three quarters of a run's time is the players' search for ways (`players/way.ts`).
- done when: 1,000 runs finish in under a minute on a laptop.

### M2.D2 · A run starts from the profile
- lane: D · size: S · needs: M2.G0
- touches: packages/host/src/start.ts, packages/host/src/start.test.ts, apps/client/src/game/samples.ts,
  apps/client/src/game/session.ts
- read: docs/systems/host.md · docs/adr/0021-one-research-currency-unlocks-not-power.md · docs/systems/client.md#the-session
- do: One function makes the run's `RunStart` (body, `unlocked`, the starting adaptation) from the profile; the profile has no
  research before M4.D1, so it gives none yet. `?unlock=all` in development unlocks every `research` mutation; the client's runs
  (title, play again, restart, the dev routes) all start through it.
- done when: A run with `?unlock=all` has Camouflage Skin and Electric Membrane in its pool; a fresh profile's never does.

### M2.D3 · e2e that holds under load
- lane: D · size: S · needs: M2.G0
- touches: e2e/fixtures/driver.ts, e2e/fixtures/way.ts, e2e/specs/effects.spec.ts, e2e/specs/run.spec.ts,
  e2e/specs/choice.spec.ts
- read: docs/systems/testing.md#the-gamedriver · docs/project/debt.md
- do: The two failures of M2.G0's `pnpm e2e --all` on the small project, both passing alone (debt.md): `feedUntil` swims for
  the nearest food even where no way fits the creature's radius (`wayTo` throws); `effects` reads the log after the death's
  result screen (1.6 s, M1.C4) has taken the run away. Skip food without a way; read the log while the run is on screen.
  A third, of M0.G1: "a hidden tab pauses the run" (`run`) saw no new frame in 5 s, once: find out whether the canvas only stood still
  under load (then wait as long as the run's start does) or stopped. (The films of the mutations in a run: M2.D4.)
- done when: `pnpm e2e --all` passes twice in a row on this machine.

### M2.D4 · The mutations on film in a real run
- lane: D · size: S · needs: M2.D3
- touches: e2e/specs/effects.spec.ts, e2e/specs/choice.spec.ts, e2e/fixtures/driver.ts, e2e/specs/hud.spec.ts,
  e2e/specs/input.spec.ts, e2e/specs/run.spec.ts, e2e/specs/life.spec.ts, e2e/specs/swim.spec.ts
- read: docs/systems/testing.md#the-gamedriver · docs/game/compendium/effects.md#mutations-fx_pulse-fx_spore_cloud-camouflage · docs/project/debt.md
- do: Split from M2.D3. The two flakes of its last `pnpm e2e --all` under load (`hud`, `input` on the tablet; debt.md). With `?unlock=all` (M2.D2): the effects spec films a run with all six, the mutations' effects (M2.B3)
  in it (until then the field films them). The choice spec reaches a second offer whose card opens a synergy (M2.C2: its
  hint and the HUD's synergy line are seen only in the gallery and unit tests) and shoots both.
- done when: `pnpm e2e --all` passes twice in a row on this machine; the screenshots show the mutations' effects and the synergy.

### M2.D5 · The mutations' film from a small start
- lane: D · size: S · needs: M2.D4
- touches: e2e/specs/effects.spec.ts, e2e/fixtures/driver.ts, apps/client/src/game/samples.ts, e2e/specs/hud.spec.ts,
  e2e/specs/run.spec.ts
- read: docs/systems/testing.md#the-gamedriver · docs/project/debt.md
- do: Split from M2.D4. On the small, sideways and WebGL 2 screens the mutations' run (effects spec, seed 51) has grown the
  creature to class 4 by its first or second bite on purpose: fed to three mutations (energy 42), it swallows what lives and
  grows on its way to and fro by the den. A creature as big is no prey to the predator (class 4): no bite, so no `fx_heal`
  and no `fx_discharge`. Let the film begin small: a development start with the three grown (beside `?unlock=all`, M2.D2),
  or the bite before the growth. The spec marks those three screens `fixme` until then. The two misses on small of M2.D4's last
  `pnpm e2e --all` (debt.md): the hunter's arrow (a new run once the creature outgrows the hunters, since), the won run's `feedUntil`.
- done when: `pnpm e2e --all` passes twice in a row, the mutations' run on every screen; its film shows all of the mutations' effects.

## Gate

### M2.G1 · Gate: does evolving feel like discovering?
- lane: G · size: S · needs: M2.C1, M2.C2, M2.C3, M2.B3, M2.D1, M2.D2, M2.D3, M2.D4, M2.D5
- touches: docs/project/**, docs/milestones/**
- read: docs/game/10-design-guidance.md · docs/project/playtest.md
- do: Ten runs each by three people (`?unlock=all` until research, M4); do they feel each mutation in the hand; does the offer
  surprise without frustrating? Record pick and win rates from `pnpm balance`. Correct M3's cards.
- done when: The director agrees evolution has depth; balance bands hold.
