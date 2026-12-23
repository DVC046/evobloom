---
name: content
description: Add or change EvoBloom content as data — bodies, mutations, organisms, resources, events, biomes, modules, objectives, synergies, research, sounds, locale text — with schemas, text keys and validation. Use for requests like "add a mutation", "the hunter bites too hard", "make the grazer slower", "add a pool module", "reword this hint".
---

# Content as data

Engine code never holds content. Each kind: a Zod schema (`packages/shared/src/schemas`), files in
`packages/game-data/data/<kind>/<id>.json`, one entry in `tools/validation/src/kinds.ts`.

## Steps

1. Find the kind's schema (grep `export const <Kind>` in `packages/shared/src/schemas`). A new
   kind: schema first, then the `kinds.ts` entry, then `pnpm gen`.
2. Write the file: `"$schema": "../../schemas/<kind>.json"` (editor autocompletion), `id` equal to
   the file name (snake_case, never reused or deleted — deprecate instead).
3. Player-visible text is a **key** (`"name": "organism.small_hunter.name"`) with its English message
   in `packages/game-data/locales/en/content.json` (names and hints; a hint says what it does and how to deal with it).
   Whole sentences; arguments for variable parts; plurals in ICU-lite (docs/systems/i18n.md).
4. Assets the entry references: `/asset` (they need their brief).
5. `pnpm gen && pnpm content:validate`; the tests of the systems that read it.
6. The Compendium: a complete entry in `docs/game/compendium/` for every body, mutation part, organism and resource (a test checks), and the
   table of its GDD chapter when a number changed.

## Rules

- Tuning numbers are content: change them here, never in systems.
- No content id in `game-core` or `worldgen`: a new entry works through its kind, tags, role or family (ADR 0013).
- What hurts must pass the fairness floors: the schema refuses it otherwise (docs/game/07-fairness.md#the-floors).
- Recorded runs and species name ids: a changed number changes how their logs replay. Raise `RULES_VERSION` with it
  (docs/lanes/A-rules-and-simulation.md).
- Locale files are shared hubs: add your keys as a block near related keys; on a merge conflict keep
  both sides' keys.
