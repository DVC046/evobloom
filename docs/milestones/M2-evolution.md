# M2 · Evolution (mvp)

**Goal:** evolution with depth: all six mutations with ranks, the controlled offer, synergies, movement that feels
different with every mutation, and scripted players that tell us the balance. Still one pool (the sample).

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
- touches: packages/game-core/src/effects/**, packages/game-core/src/creature/**
- read: docs/game/04-mutations.md#the-six-of-the-mvp · docs/systems/simulation.md ·
  docs/adr/0013-effects-and-behaviours-by-primitive.md
- do: The primitives `regen` (after steps without a hit), `pulse` (charge, radius, stun, damage to the small; `pulse_fired`) and
  `camouflage` (detection falls while still, feeding reveals for steps). Organisms' detection reads the creature's. Add each
  kind to `PLAYED` (docs/systems/creature.md#stats): until then the offer leaves out the mutations that carry it.
- done when: Tests for each number at its edges; a hunter loses a still, camouflaged creature at the documented distance.

### M2.A2 · Ranks
- lane: A · size: S · needs: M2.G0
- touches: packages/game-core/src/evolve/**
- read: docs/game/04-mutations.md#ranks
- do: The offer and the effects know ranks since M1.A5 (docs/systems/creature.md#the-offer): test every rank of the real data; the
  part's look gains a rank attribute the client reads.
- done when: Rank III is never exceeded; derived stats at each rank equal the data.

### M2.A3 · The controlled offer
- lane: A · size: M · needs: M2.A2
- touches: packages/game-core/src/evolve/offer.ts, packages/game-core/src/evolve/offer.test.ts,
  packages/shared/src/rules/offer.ts
- read: docs/game/04-mutations.md#the-offer · docs/adr/0022-controlled-randomness-the-mutation-offer.md ·
  docs/game/07-fairness.md#controlled-randomness
- do: Three distinct, never three of one family, rarity weights, the biome's family weights, the feeding bias, a boost toward an
  open synergy, the pity counter, full sockets skipped; research unlocks join the pool from `start`.
- done when: Distribution tests over 100,000 seeded offers match the weights within 1 %; pity always fires by the fifth offer.

### M2.A4 · Synergies
- lane: A · size: S · needs: M2.A1
- touches: packages/game-core/src/synergy.ts, packages/shared/src/schemas/content.ts, packages/game-data/data/synergies/**,
  tools/validation/src/kinds.ts
- read: docs/game/04-mutations.md#synergies
- do: The kind `synergies` (needs by tags or mutations, adds effects, hidden flag); the four of the MVP as data; turning on
  checked when a mutation is taken; `synergy_on` events.
- done when: Each synergy changes what its table row says; a hidden one is marked so in the Archive's data.

### M2.A5 · Scripted players and tuning
- lane: A · size: M · needs: M2.A3, M2.A4
- touches: packages/game-core/src/players/**, packages/game-core/src/balance.slow.test.ts
- read: docs/game/10-design-guidance.md#what-we-measure · docs/architecture/technical-design.md#testing
- do: Players as input sources: cautious, greedy, random; they steer by the world's state, choose by a profile. Bands for run
  length, deaths by cause, mutations per run, size at the end. Tune the data until the bands hold.
- done when: The slow tier asserts the bands on 200 seeds per player; the numbers are in docs/systems/simulation.md.

## Lane B

### M2.B1 · The other three parts
- lane: B · size: M · needs: M2.G0
- touches: assets/part/regenerative_cells/**, assets/part/electric_membrane/**, assets/part/camouflage_skin/**
- read: docs/game/compendium/creature.md#regenerative-cells · docs/game/compendium/creature.md#electric-membrane ·
  docs/game/compendium/creature.md#camouflage-skin
- do: The three parts with their clips; ranks shown by the part's scale or count as the entries say, for the first
  three parts too (M1.B2 made their rank I); a sheet of all six on
  the Blob at every size class.
- done when: Every combination of the six renders without overlap at 64 px; the asset tests pass.

### M2.B2 · Mutation and family icons, card pictures
- lane: B · size: S · needs: M2.G0
- touches: apps/client/src/ui/kit/icons.tsx, apps/client/src/ui/kit/pictures/**
- read: docs/game/compendium/ui-and-audio.md#icons · docs/game/compendium/ui-and-audio.md#mutation-cards
- do: An icon per family and per mutation in the kit's style; the card's small picture of the part on a Blob silhouette (a
  rendered still, until M4.C5 makes it live).
- done when: `?gallery` shows them all; they read at 24 px on the small phone.

### M2.B3 · Mutation effects
- lane: B · size: M · needs: M2.A1
- touches: apps/client/src/rendering/effects/**
- read: docs/game/compendium/effects.md
- do: `fx_pulse`, the camouflage shimmer (a material uniform), the synergy flare, the burst's wake (`fx_mutation`
  has its family's colour since M1.B3).
- done when: A recorded run with all six shows each; reduced motion turns them to fades.

## Lane C

### M2.C1 · The modular creature on screen
- lane: C · size: M · needs: M2.B1, M2.A2
- touches: apps/client/src/game/creature/**
- read: docs/adr/0015-one-modular-creature.md · docs/adr/0016-rigid-parts-and-procedural-squash.md
- do: All parts on their sockets, ranks drawn, several skin overlays together; parts' clips follow the creature (a tail's beat
  follows speed, pores ripple on feeding).
- done when: Every combination looks right in a sheet of screenshots from a dev route; no draw-call growth past the budget.

### M2.C2 · The full mutation cards
- lane: C · size: S · needs: M2.B2, M2.A3
- touches: apps/client/src/ui/choice/**, apps/client/src/ui/kit/kit.tsx, apps/client/src/ui/kit/kit.css
- read: docs/game/13-ui-ux.md#the-mutation-choice
- do: Picture, family, rarity, rank (I–III), what it changes in one line, a hint when it opens a synergy; a reroll button when
  research has unlocked it.
- done when: Screenshots on all six projects and in `?lang=qps`.

### M2.C3 · Movement feel by mutation
- lane: C · size: S · needs: M2.C1
- touches: apps/client/src/game/creature/feel.ts
- read: docs/game/11-art-direction.md#motion
- do: Squash, wobble and breath depend on the parts (plates heavier, the tail stretching more); the camera's lag follows speed.
- done when: A side-by-side recording of the Blob with and without each part shows the difference; values in one table.

## Lane D

### M2.D1 · The balance runner
- lane: D · size: S · needs: M2.A5
- touches: tools/scripts/balance.mjs, package.json
- read: docs/systems/testing.md · docs/lanes/D-platform.md
- do: `pnpm balance [--player x] [--seeds n]`: runs scripted players in worker threads, prints the bands and a table of mutation
  pick rates and win rates, writes a CSV in `.logs/`.
- done when: 1,000 runs finish in under a minute on a laptop.

### M2.D2 · A run reads the profile
- lane: D · size: S · needs: M2.A3, M0.D1
- touches: packages/host/src/**, apps/client/src/game/start.ts
- read: docs/systems/host.md · docs/adr/0021-one-research-currency-unlocks-not-power.md
- do: The run's `start` (unlocked mutations, the starting adaptation) comes from the profile; `?unlock=all` in development.
- done when: A test profile with an unlock sees it in offers; a fresh one never does.

## Gate

### M2.G1 · Gate: does evolving feel like discovering?
- lane: G · size: S · needs: M2.C2, M2.C3, M2.B3, M2.D1, M2.D2
- touches: docs/project/**, docs/milestones/**
- read: docs/game/10-design-guidance.md · docs/project/playtest.md
- do: Ten runs each by three people; do they feel each mutation in the hand; does the offer surprise without frustrating?
  Record pick and win rates from `pnpm balance`. Correct M3's cards.
- done when: The director agrees evolution has depth; balance bands hold.
