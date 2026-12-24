# The host and the profile

What lasts between runs, and where it is kept (ADR 0006, 0023). The client asks a `Host`; it never touches storage.

| File | Holds |
| ---- | ----- |
| `packages/shared/src/schemas/profile.ts` | `Profile`, `Settings`, `Archive`, `PROFILE_VERSION`, `newProfile()` |
| `packages/host/src/host.ts` | the `Host` interface, its answers, `SaveProblem` |
| `base.ts` | the ops as changes to the profile, one after the other |
| `browser-host.ts`, `memory-host.ts` | `BrowserHost` over `KeyStore`s; `MemoryHost` for tests and `/?fresh` |
| `migrate.ts` | the migration chain |
| `start.ts` | `runStartOf`: what a run starts from |
| `apps/client/src/platform/host.ts`, `storage.ts` | the host of this visit, `useSaves`; IndexedDB and localStorage as `KeyStore`s |

## The ops

`load` and `saveSettings` work. `finishRun`, `research`, `renameSpecies`, `favourite`, `exportProfile` and `importProfile` are
typed and answer `{ ok: false, reason: 'not_yet' }` until M4.D1. No op rejects. A change always holds for the visit; the
answer's `saved` and `problem` say whether it reached the device. `finishRun` takes game-core's `RunSummary`, a schema of
@eb/shared (simulation.md#the-summary): one type for both.

`main.tsx` awaits `openProfile()` before the first render, so that it is already in the player's language.

## A run starts from the profile

`runStartOf(profile, mutations, { unlockAll })` gives the run's start: the body, the `research` mutations unlocked on top of the
`start` ones, the starting adaptation, the rerolls and deep ranks (game-core's `RunStart`, by shape: the host does not import game-core). Research widens the
pool, never the creature's numbers (ADR 0021). The profile keeps no research before M4.D1, so a fresh profile and every other one
unlock nothing and start bare; `unlockAll` (`?unlock=all` in development) unlocks every `research` mutation, one reroll and deep ranks. The client's
`runOptions` (`apps/client/src/game/samples.ts`) starts every run through it, with `currentProfile()` (`platform/host.ts`);
`?adapt=<mutation id>` in development adds a starting adaptation (rank I) before research gives one (M4), for specs that need a mutation
without feeding, and growing, to its offer.

## What a run adds

`endOf` (`apps/client/src/game/result.ts`) works it out by the shared rules (`newEntries`, `insightFor`, `speciesOf`) against the profile
before the run; `recordRun` (`platform/host.ts`) keeps it for the visit and tells `finishRun`, `renameSpecies` the player's name. Until M4.D1
both ops answer `not_yet`: a reload forgets the entries, the Insight and the species. Once they answer, their profile replaces the visit's.

## The profile

Version 1: `settings`, `archive` (`discovered`, empty), `insight` (0). A setting that cannot be read falls back alone; anything
else malformed makes the profile corrupt.

**A new version:** raise `PROFILE_VERSION`, change the schema, add `MIGRATIONS[n]` (n → n + 1) and its test. A released migration is
never edited. Version 0 is what came before the host: the settings alone, in localStorage's `eb.settings`.

## The browser's stores

Every save goes to IndexedDB (database `evobloom`, table `texts`) and to localStorage, under `eb.profile`, as
`{ save, rev, profile }`: which save it is, and how often it was written. On load the latest copy of the save wins; of two
different saves, IndexedDB's. An IndexedDB silent for 2 s counts as unavailable.

| What happens | What the host does | `SaveProblem` |
| ------------ | ------------------ | ------------- |
| one copy is corrupt | sets it aside, plays the other | `recovered` (console only) |
| no copy can be read | sets it aside, starts a new profile | `set_aside` |
| two different saves | sets the second store's aside | `set_aside` |
| a newer version wrote it | writes nothing this visit | `newer` |
| a store cannot be read | does not write to it this visit | none while the other works |
| no store takes a write | plays on unsaved | `full` or `unavailable` |

Set aside means copied to `eb.profile.aside.<n>`, never over an earlier one; if no store has room for that, the corrupt copy
stays where it is and is not written over. The title shows the problem in the place of its note, and "Not saved" in its status
line.

## Trying it

`/?fresh` plays on a new profile in memory; the one on the device is neither read nor written. `packages/host/src/host.test.ts` covers
each row above; `pnpm e2e smoke` covers the real stores.
