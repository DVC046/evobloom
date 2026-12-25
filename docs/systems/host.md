# The host and the profile

What lasts between runs, and where it is kept (ADR 0006, 0023). The client asks a `Host`; it never touches storage.

| File | Holds |
| ---- | ----- |
| `packages/shared/src/schemas/profile.ts` | `Profile`, `Settings`, `Archive`, `PROFILE_VERSION`, `newProfile()` |
| `packages/host/src/host.ts` | the `Host` interface, its answers, `SaveProblem` |
| `ops.ts` | the ops as pure changes of a profile, why they refuse (`Refusal`), `Gains` |
| `base.ts` | the ops one after the other, over the latest save |
| `transfer.ts` | the profile as a file |
| `browser-host.ts`, `memory-host.ts` | `BrowserHost` over `KeyStore`s; `MemoryHost` for tests and `/?fresh` |
| `migrate.ts` | the migration chain |
| `start.ts` | `runStartOf`: what a run starts from |
| `apps/client/src/platform/host.ts`, `storage.ts` | the host of this visit, `useSaves`; IndexedDB and localStorage as `KeyStore`s |

## The ops

| Op | Does | Refuses |
| -- | ---- | ------- |
| `saveSettings` | keeps the settings | |
| `finishRun(summary, { mutations, date })` | adds what the run is worth, answers its `gains` | `running`, `counted` |
| `research(node)` | pays the node's cost | `researched`, `insight` |
| `renameSpecies(id, name)` | a name another has gets a numeral | `unknown`, `name` |
| `favourite(id)`, `chooseAdaptation(mutation)` | null for none | `unknown` (a species) |
| `learnLessons(ids)` | keeps the lessons a run taught or the player skipped, each once | |
| `exportProfile`, `importProfile` | [a file](#export-and-import) | `not_a_profile`, `tampered`, `corrupt`, `newer` |

No op rejects: an answer is `ok` or a `reason`, and always has the latest profile. A change holds for the visit; the answer's
`saved` and `problem` say whether it reached the device. The host holds no content: the caller hands it the node or the mutations.
In the client, `changeProfile((h) => h.research(node))` (`platform/host.ts`) makes any of them and brings
`currentProfile()` and the title up to date. `finishRun` takes game-core's `RunSummary`, a schema of
@eb/shared (simulation.md#the-summary): one type for both.

`main.tsx` awaits `openProfile()` before the first render, so that it is already in the player's language.

## A run starts from the profile

`runStartOf(profile, { mutations, research }, { unlockAll })` gives the run's start: the body, the `research` mutations unlocked on top of the
`start` ones, the starting adaptation, the rerolls and deep ranks (game-core's `RunStart`, by shape: the host does not import game-core). Research widens the
pool, never the creature's numbers (ADR 0021). It matches what a node unlocks, never its id. The
adaptation is the profile's `adaptation`, given only while the research allows its rarity and it is in the pool (`adaptationsOf` lists those to choose from); `unlockAll` (`?unlock=all` in development) unlocks every `research` mutation, one reroll and deep ranks. The client's
`runOptions` (`apps/client/src/game/samples.ts`) starts every run through it, with `currentProfile()` (`platform/host.ts`);
`?adapt=<mutation id>` in development adds a starting adaptation (rank I) without research, for specs that need a mutation
without feeding, and growing, to its offer.

`isFirstRun(profile)`: no run counted yet, so the run is gentle (lessons.md#the-gentle-first-run); apart from `runStartOf`, since a page
that names its seed plays as it says. The client wires it (M5.C4).

## What a run adds

`finishRun` works it out by the shared rules (`newEntries`, `insightFor`, `speciesOf`) against the profile before the run. The run
screen calls it (`recordRun`) once, as the run ends, not when its result shows; a restart skips the results but counts as a run
given up. `resultOf` (`game/result.ts`) makes the results of the answer. The profile remembers the last 20 runs (`counted`: seed,
step and a hash of the summary, since a page that names its seed starts every visit at it), so a run told twice counts once. After the first gain
saved, the client asks the browser for persistent storage.

## Export and import

`exportProfile` gives the text of a file: `{ kind, check, profile }`. `importProfile` replaces the whole profile, the settings too, and
sets the old one aside first. The check finds a damaged or hand-edited file; it does not stop a cheat. An older version is
migrated. The buttons: Settings' Profile group (settings.md).

## The profile

Version 3: `settings`, `archive` (`discovered`), `insight`, `research` (node ids), `adaptation`, `species`, `favourite`, `counted`, `lessons`
(ids learned); version 2 had all but the last (it migrates with none learned), version 1 the first three. A setting that cannot be read, or is not there yet, falls back alone, so a new
setting needs no new version; anything else malformed makes the profile corrupt.

**A new version:** raise `PROFILE_VERSION`, change the schema, add `MIGRATIONS[n]` (n → n + 1) and its test. A released migration is
never edited. Version 0 is what came before the host: the settings alone, in localStorage's `eb.settings`.

## The browser's stores

Every save goes to IndexedDB (database `evobloom`, table `texts`) and to localStorage, under `eb.profile`, as
`{ save, rev, profile }`: which save it is, and how often it was written. On load the latest copy of the save wins; of two
different saves, IndexedDB's.

**Two tabs** add to one save: before each change the host reads the stores again, takes a later copy, makes its own unsaved changes
again over it, then its new one, all under the browser's lock (`oneTabAtATime`; plain http has none, so there two changes at the
same instant can still lose one). A tab sees the other's changes at its own next change. An IndexedDB silent for 2 s counts as unavailable.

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
each row above, `ops.test.ts` the ops and two tabs; `pnpm e2e smoke` covers the real stores, `pnpm e2e return` two tabs in them (one's setting changed after the other's run and research: all kept).
