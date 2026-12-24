# M4 · The archive (mvp)

**Goal:** a reason to come back: every run adds to the Genetic Archive, earns Insight for research that unlocks
possibilities, and a successful run records a species the player can name and keep as a favourite.

### M4.G0 · Re-read the plan after the living pool
- lane: G · size: S · needs: M3.A5, M3.A6, M3.A7, M3.B1, M3.B3, M3.C2, M3.C3, M3.D1, M3.D2
- touches: docs/milestones/**, docs/game/**
- read: docs/roadmap.md · docs/project/playtest.md
- do: Run the machine half of M3.G1 (`pnpm check`, `pnpm e2e --all`), then go through these cards with what it and any
  verdict of the director so far taught. Correct numbers and scope, split what grew, drop what is not needed, add read sets
  for the systems docs that now exist. A verdict still awaited holds nothing back (collaboration.md#gates).
- done when: The docs tests pass and every lane has a free card.

## Lane A

### M4.A1 · Discoveries and clues
- lane: A · size: S · needs: M4.G0
- touches: packages/game-core/src/discover.ts, packages/game-core/src/summary.ts, packages/game-data/locales/en/content.json,
  apps/client/src/rendering/effects/cues.ts
- read: docs/game/08-discovery.md#what-can-be-discovered · docs/game/08-discovery.md#the-genetic-archive ·
  docs/systems/simulation.md#the-summary · docs/systems/host.md#the-profile
- do: `discovered` events by the table's rules (seen for a moment, chosen, turned on, lived through, absorbed). Game-core has no
  screen: "seen" is within a radius in world units, like ecosystem.md's `OUT_OF_SIGHT` (22 u). The run lists all it met; what is
  new is the host's, against the archive (M4.D1). The summary lists them, and becomes one type with the host's `RunSummary`
  (packages/host/src/host.ts); a `clue` key for every organism, mutation, synergy and event; `fx_discovery`'s cue in `cues.ts` (debt.md).
- done when: Golden runs list their discoveries; the validator refuses content without a clue.

### M4.A2 · Insight and research
- lane: A · size: M · needs: M4.G0
- touches: packages/shared/src/rules/insight.ts, packages/shared/src/schemas/content.ts, packages/game-data/data/research/**,
  tools/validation/src/kinds.ts
- read: docs/game/09-progression.md#2-research · docs/adr/0021-one-research-currency-unlocks-not-power.md ·
  docs/systems/balance.md#whole-runs
- do: The rule `insightFor(summary, archive)` by the table; the kind `research` (cost, unlocks: a mutation, the starting
  adaptation, a reroll, deep ranks, precise clues) with the six nodes as data. M4.G0 set the table for runs of 100 energy
  (M3.A7): 1 Insight a 20 energy, not a 10 (built: 30, balance.md#insight). What the run does with Second Look and Deep Ranks: M4.A4.
- done when: Tests for each row of the table and the failed-run rule; `pnpm balance` reports Insight per won run: 12–18 without
  new entries (a first win with its entries about 25–40, counted once M4.A1's discoveries exist).

### M4.A3 · Species and naming
- lane: A · size: S · needs: M4.G0
- touches: packages/shared/src/rules/species.ts
- read: docs/game/08-discovery.md#species · docs/systems/simulation.md#the-summary
- do: A `Species` from a successful summary (mutations with ranks in order, size, colour, seed, date); its name from the two
  strongest `nameRoot`s and a size ending; names stay unique in a profile by a numeral.
- done when: Tests for naming across every pair of the six; equal summaries give equal species.

### M4.A4 · Second Look and Deep Ranks in the run
- lane: A · size: M · needs: M4.A2
- touches: packages/game-core/src/evolve/**, packages/game-core/src/input.ts, packages/game-core/src/world.ts,
  packages/shared/src/schemas/run-file.ts, apps/client/src/ui/choice/**, apps/client/src/input/**
- read: docs/game/09-progression.md#the-research-of-the-mvp · docs/systems/creature.md#the-offer · docs/systems/input.md#using-it
- do: Two research nodes change the run, so the run's start carries them (`RunStart`: `rerolls`, `deepRanks`; the run file's
  version rises). **Second Look:** one reroll of an offer a run, as a frame (`choose: 3` fits the frame's word), the offer drawn
  again from the run's own fork; a button beside Evolve, by tap, click and a key (M2.C2 left it out). **Deep Ranks:** without it a
  mutation stops at rank II, so no offer gives rank III; the golden runs, `?unlock=all` and the scripted players keep everything
  (they measure the full game), and `pnpm balance` reports both. The rules version rises.
- done when: A reroll replays to one hash in Node and in the browser (`pnpm e2e choice`); a fresh start is never offered rank III.

## Lane B

### M4.B1 · The result stage and the Node awakening
- lane: B · size: M · needs: M4.G0
- touches: assets/structure/genesis_node/**, apps/client/src/rendering/stage/**
- read: docs/game/compendium/pool.md#genesis-node · docs/game/compendium/ui-and-audio.md#pictures ·
  docs/systems/assets.md#clips-and-motion
- do: The Genesis Node's `waking` and `awake` clips polished; a small stage for results: the creature on silt in soft light,
  turning, the Node awake behind it on success, dissolving motes on failure.
- done when: Screenshots of both stages on phone and desktop were looked at.

### M4.B2 · Biome pictures and Archive art
- lane: B · size: M · needs: M4.G0
- touches: apps/client/src/ui/kit/pictures/**, assets/prop/**
- read: docs/game/compendium/ui-and-audio.md#pictures · docs/game/01-world.md#biomes · docs/systems/assets.md#the-stills
- do: `pic_biome_pools` (a render of a module from above), four locked biome silhouettes, undiscovered silhouettes for organisms.
- done when: `?gallery` shows them; they read on the small phone.

## Lane C

### M4.C1 · The results screen
- lane: C · size: M · needs: M4.A1, M4.A2, M4.A3, M4.B1
- touches: apps/client/src/ui/screens/results/**
- read: docs/game/13-ui-ux.md#results · docs/systems/client.md#the-session
- do: Outcome, time, size, the mutations taken, new discoveries one by one, Insight gained (counted up), the species with a name
  field on success; play again, archive, research. It replaces the simple `ui/screens/Result.tsx` of M1.C4 (fed by
  `game/result.ts`, the `RunResult` of `app/flow.ts`), and keeps its stage at the top (M4.B1: `rendering/stage/StageCanvas`,
  docs/systems/pool-scene.md#the-result-stage).
- done when: Screenshots on all six projects; `?lang=qps` fits; it works by touch and keys.

### M4.C2 · The Genetic Archive
- lane: C · size: M · needs: M4.A1, M4.B2
- touches: apps/client/src/ui/screens/archive/**
- read: docs/systems/pool-scene.md#portraits · docs/game/13-ui-ux.md#the-archive · docs/game/08-discovery.md#the-genetic-archive
- do: Tabs for organisms, mutations, synergies, events; an entry with portrait, biome, characteristics, role or family, rarity,
  relationships; undiscovered entries as silhouettes with their clue (`Silhouette` of `ui/kit/pictures/biomes.tsx`, M4.B2). Open the closed Archive buttons of the main screen (`DOORS`, docs/systems/menus.md) and the results.
  Field Notes (`precise_clues`) can be bought since M4.C3 and does nothing yet: with it the clues name the module and the event.
- done when: Screenshots of a fresh and a full archive on all projects.

### M4.C3 · The research screen
- lane: C · size: S · needs: M4.A2
- touches: apps/client/src/ui/screens/research/**
- read: docs/game/09-progression.md#the-research-of-the-mvp · docs/game/13-ui-ux.md#screens ·
  docs/systems/host.md#a-run-starts-from-the-profile
- do: The nodes, their cost and what they unlock in one line; Insight; unlock with a confirmation; the starting adaptation's
  choice before a run once unlocked. Open the results' closed Research button; its `nextResearch` skips bought nodes since M4.D1.
  Unlock with `changeProfile((h) => h.research(node))`, choose with `h.chooseAdaptation(id)` (docs/systems/host.md#the-ops).
- done when: Unlocking changes the next run's offers in an e2e spec.

### M4.C4 · The main menu, collection and biomes
- lane: C · size: M · needs: M4.C5, M4.A3
- touches: apps/client/src/ui/screens/main/**, apps/client/src/ui/screens/collection/**, apps/client/src/ui/screens/biomes/**
- read: docs/systems/pool-scene.md#portraits · docs/game/13-ui-ux.md#screens · docs/game/08-discovery.md#species
- do: The main screen with the favourite creature large and turning; the Collection (portrait, history, compare, rename,
  favourite); Biomes with the Pools open and four silhouettes. The title's Research button (M4.C3) moves to the main screen.
- done when: Screenshots on all six projects; a renamed favourite survives a reload.

### M4.C5 · Portraits
- lane: C · size: S · needs: M4.G0
- touches: apps/client/src/rendering/portrait/**
- read: docs/adr/0015-one-modular-creature.md · docs/systems/client.md#rendering · docs/systems/assets.md#the-stills
- do: One offscreen renderer that draws a creature (body, parts, colour, size) or an organism into a cached image; used by the
  Archive, Collection, cards and results. The mutation card shows its part on the creature (docs/game/13-ui-ux.md#the-mutation-choice;
  M1.C3 left it out).
- done when: 50 portraits render in under a second on the reference phone; the cache is bounded.

## Lane D

### M4.D1 · Profile v2, export and import
- lane: D · size: M · needs: M4.A1, M4.A2, M4.A3
- touches: packages/host/src/**, packages/shared/src/schemas/profile.ts
- read: docs/systems/host.md · docs/adr/0023-a-versioned-profile-behind-the-host-seam.md
- do: Profile v2 (archive, research, Insight, species, favourite) with the migration from v1; `finishRun` (game-core's summary,
  one type since M4.A1: the new entries against the archive, Insight by `insightFor`, which wants the cards taken as `choices`
  (count `mutated` in the tally), then `pnpm balance` checks a first win's 25–40; a species on success by `speciesOf`, with the
  schema `Species`; a rename through `uniqueName`), `research`, `renameSpecies`,
  `favourite`; `runStartOf` from the research (the mutations, the starting adaptation, M4.A4's rerolls and deep ranks); export
  to a file and import with checks; a run's result is applied once (by its seed and step).
  Two tabs must not undo each other: today the last one to write wins (reread before a change, or a lock). Ask the browser
  for persistent storage once there is something to lose. The client calls `finishRun` and `renameSpecies` since M4.C1 and keeps the
  gains for the visit (docs/systems/host.md#what-a-run-adds): its stand-in species list goes, `saved` and `problem` reach the title,
  and a restart, which skips the results and so records nothing, pays too.
- done when: Tests for each op, a migrated v1, a doubled `finishRun`, a tampered import (refused with a reason).

### M4.D2 · e2e: the returning player
- lane: D · size: S · needs: M4.C1, M4.C2, M4.C3, M4.D1
- touches: e2e/specs/return.spec.ts
- read: docs/systems/testing.md#the-gamedriver
- do: A spec: win a run, see discoveries and Insight, research a node, reload, find all of it, see the unlock in the next offer. Two tabs
  of one browser add to one profile (docs/systems/host.md#the-browsers-stores; only unit tests hold it so far).
- done when: It passes on all six projects.

### M4.D3 · The e2e holds on a busy machine
- lane: D · size: S · needs: M4.G0
- touches: e2e/**, tools/work/src/two-clones.slow.test.ts
- read: docs/systems/testing.md#the-gamedriver · docs/systems/testing.md#e2e-by-area
- do: The e2e lines of debt.md: the waits and the driver's misses seen when `pnpm e2e --all` shares the machine (the hunter's
  arrow, the feedback and mutations' runs, `feedUntil`, a card taken by one tap), each found and fixed or given its cause; the
  migration's and the surge's tints filmed (`effects -g "event tints"` on a seed that starts them); the board's two-clones slow test
  timed out at 30 s once in `pnpm check` (alone 22 s). M4.G0's run: playtest.md.
- done when: `pnpm e2e --all` twice in a row green beside other work; debt.md has no e2e line without a cause.

## Gate

### M4.G1 · Gate: do they come back?
- lane: G · size: S · needs: M4.C4, M4.D2, M4.B2, M4.A4, M4.D3
- touches: docs/project/**, docs/milestones/**
- read: docs/game/10-design-guidance.md · docs/project/playtest.md
- do: Three people play on three days; do they want to fill the Archive; is research understood; are species fun to keep?
  On a phone: do they scroll the results to the Insight, and does the keyboard leave the name field in view (M4.C1)?
  Does `/?portraits` draw its fifty in under a second, and do the mutation cards' portraits come without a hitch (M4.C5)? Is the
  main screen found from the title (its Menu button), and is a second tap to Research too many (M4.C4)? Correct M5's cards.
- done when: The director agrees.
