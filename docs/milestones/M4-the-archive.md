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
- touches: packages/game-core/src/discover.ts, packages/game-data/locales/en/content.json
- read: docs/game/08-discovery.md#what-can-be-discovered · docs/game/08-discovery.md#the-genetic-archive
- do: `discovered` events by the table's rules (seen for a moment, chosen, turned on, lived through, absorbed); the summary lists
  them, and becomes one type with the host's `RunSummary` (packages/host/src/host.ts); a `clue` key for every organism, mutation, synergy and event.
- done when: Golden runs list their discoveries; the validator refuses content without a clue.

### M4.A2 · Insight and research
- lane: A · size: M · needs: M4.G0
- touches: packages/shared/src/rules/insight.ts, packages/shared/src/schemas/content.ts, packages/game-data/data/research/**,
  tools/validation/src/kinds.ts
- read: docs/game/09-progression.md#2-research · docs/adr/0021-one-research-currency-unlocks-not-power.md
- do: The rule `insightFor(summary, archive)` by the table; the kind `research` (cost, unlocks: a mutation, the starting
  adaptation, a reroll, deep ranks, precise clues) with the six nodes as data. The reroll itself (a `reroll` input frame, the
  cards' button; M2.C2 left it out) gets a card of its own at M4.G0.
- done when: Tests for each row of the table and the failed-run rule; `pnpm balance` reports Insight per run in 12–18 for a first win.

### M4.A3 · Species and naming
- lane: A · size: S · needs: M4.G0
- touches: packages/shared/src/rules/species.ts
- read: docs/game/08-discovery.md#species
- do: A `Species` from a successful summary (mutations with ranks in order, size, colour, seed, date); its name from the two
  strongest `nameRoot`s and a size ending; names stay unique in a profile by a numeral.
- done when: Tests for naming across every pair of the six; equal summaries give equal species.

## Lane B

### M4.B1 · The result stage and the Node awakening
- lane: B · size: M · needs: M4.G0
- touches: assets/structure/genesis_node/**, apps/client/src/rendering/stage/**
- read: docs/game/compendium/pool.md#genesis-node · docs/game/compendium/ui-and-audio.md#pictures
- do: The Genesis Node's `waking` and `awake` clips polished; a small stage for results: the creature on silt in soft light,
  turning, the Node awake behind it on success, dissolving motes on failure.
- done when: Screenshots of both stages on phone and desktop were looked at.

### M4.B2 · Biome pictures and Archive art
- lane: B · size: M · needs: M4.G0
- touches: apps/client/src/ui/kit/pictures/**, assets/prop/**
- read: docs/game/compendium/ui-and-audio.md#pictures · docs/game/01-world.md#biomes
- do: `pic_biome_pools` (a render of a module from above), four locked biome silhouettes, undiscovered silhouettes for organisms.
- done when: `?gallery` shows them; they read on the small phone.

## Lane C

### M4.C1 · The results screen
- lane: C · size: M · needs: M4.A1, M4.A2, M4.A3, M4.B1
- touches: apps/client/src/ui/screens/results/**
- read: docs/game/13-ui-ux.md#results
- do: Outcome, time, size, the mutations taken, new discoveries one by one, Insight gained (counted up), the species with a name
  field on success; play again, archive, research. It replaces the simple `ui/screens/Result.tsx` of M1.C4 (fed by
  `game/result.ts`, the `RunResult` of `app/flow.ts`).
- done when: Screenshots on all six projects; `?lang=qps` fits; it works by touch and keys.

### M4.C2 · The Genetic Archive
- lane: C · size: M · needs: M4.A1, M4.B2
- touches: apps/client/src/ui/screens/archive/**
- read: docs/game/13-ui-ux.md#the-archive · docs/game/08-discovery.md#the-genetic-archive
- do: Tabs for organisms, mutations, synergies, events; an entry with portrait, biome, characteristics, role or family, rarity,
  relationships; undiscovered entries as silhouettes with their clue.
- done when: Screenshots of a fresh and a full archive on all projects.

### M4.C3 · The research screen
- lane: C · size: S · needs: M4.A2
- touches: apps/client/src/ui/screens/research/**
- read: docs/game/09-progression.md#the-research-of-the-mvp · docs/game/13-ui-ux.md#screens
- do: The nodes, their cost and what they unlock in one line; Insight; unlock with a confirmation; the starting adaptation's
  choice before a run once unlocked.
- done when: Unlocking changes the next run's offers in an e2e spec.

### M4.C4 · The main menu, collection and biomes
- lane: C · size: M · needs: M4.C5, M4.A3
- touches: apps/client/src/ui/screens/main/**, apps/client/src/ui/screens/collection/**, apps/client/src/ui/screens/biomes/**
- read: docs/game/13-ui-ux.md#screens · docs/game/08-discovery.md#species
- do: The main screen with the favourite creature large and turning; the Collection (portrait, history, compare, rename,
  favourite); Biomes with the Pools open and four silhouettes.
- done when: Screenshots on all six projects; a renamed favourite survives a reload.

### M4.C5 · Portraits
- lane: C · size: S · needs: M4.G0
- touches: apps/client/src/rendering/portrait/**
- read: docs/adr/0015-one-modular-creature.md
- do: One offscreen renderer that draws a creature (body, parts, colour, size) or an organism into a cached image; used by the
  Archive, Collection, cards and results. The mutation card shows its part on the creature (docs/game/13-ui-ux.md#the-mutation-choice;
  M1.C3 left it out).
- done when: 50 portraits render in under a second on the reference phone; the cache is bounded.

## Lane D

### M4.D1 · Profile v2, export and import
- lane: D · size: M · needs: M4.A2, M4.A3
- touches: packages/host/src/**, packages/shared/src/schemas/profile.ts
- read: docs/systems/host.md · docs/adr/0023-a-versioned-profile-behind-the-host-seam.md
- do: Profile v2 (archive, research, Insight, species, favourite) with the migration from v1; `finishRun`, `research`,
  `renameSpecies`, `favourite`; export to a file and import with checks; a run's result is applied once (by its seed and step).
  Two tabs must not undo each other: today the last one to write wins (reread before a change, or a lock). Ask the browser
  for persistent storage once there is something to lose.
- done when: Tests for each op, a migrated v1, a doubled `finishRun`, a tampered import (refused with a reason).

### M4.D2 · e2e: the returning player
- lane: D · size: S · needs: M4.C1, M4.C2, M4.C3, M4.D1
- touches: e2e/specs/return.spec.ts
- read: docs/systems/testing.md#the-gamedriver
- do: A spec: win a run, see discoveries and Insight, research a node, reload, find all of it, see the unlock in the next offer.
- done when: It passes on all six projects.

## Gate

### M4.G1 · Gate: do they come back?
- lane: G · size: S · needs: M4.C4, M4.D2, M4.B2
- touches: docs/project/**, docs/milestones/**
- read: docs/game/10-design-guidance.md · docs/project/playtest.md
- do: Three people play on three days; do they want to fill the Archive; is research understood; are species fun to keep?
  Correct M5's cards.
- done when: The director agrees.
