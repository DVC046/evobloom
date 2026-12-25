# Testing

The tiers: docs/architecture/technical-design.md#testing. This is how each is run and written.

## Three tiers

Small checks along a card, full ones at the major points (their cost:
docs/project/context-budgets.md#where-the-tokens-go).

| When | What | How |
| ---- | ---- | --- |
| After each step | the changed files: Biome (written), `tsc -b`, the related Vitest tests per package, content and i18n when touched, the docs tests when a doc changed | `pnpm quick` (one line); one file while iterating: `pnpm -F <pkg> exec vitest run <file>` |
| Building a visible change | the spec of the change, on the upright phone | `pnpm quiet e2e <area> [-g "<test>"]` |
| A card's end | gen, typecheck, Biome, the affected tests, the rule tests, content, i18n | the pre-push hook (`pnpm sync && git push`); input or layout changed: the area `--all`; a mechanic's end: its slow tests |
| The major points: a gate, a change to a foundation many areas stand on (a schema, the step, the map, the host seam, the e2e fixture), before the director plays a build | everything | `pnpm quiet check`, every e2e area `--all` |

A card runs no `check:fast` of its own: the hook runs what its change affects.

## Unit and rules tests

Vitest, tests by the code (`*.test.ts`). `vitest.shared.ts`, every workspace's config: the
fast tier is all but `*.slow.test.ts`; `vitest run --mode slow` runs only those. Off a
terminal the reporter prints dots and failures.

```bash
pnpm test                                               # every workspace (Turborepo caches)
pnpm -F @eb/shared exec vitest run src/rng.test.ts     # one file while iterating
pnpm test:slow                                          # the slow tier, one workspace at a time
```

What simulation tests must show (from M0.A1): **determinism** (the same inputs from the same seed
give the same state hash, twice) and **replay equality** (inputs applied one by one equal the
replayed log), and **golden runs** (map, seed, log → hash). Pinned values change only on purpose, and then
`RULES_VERSION` rises (docs/lanes/A-rules-and-simulation.md).

## The repository's own tests

`pnpm -F @eb/validation test`: source rules, context budgets, the cards and ADRs, content and
generated files (docs/systems/tooling.md#repository-rule-tests).

## e2e by area

The `e2e` workspace: Playwright specs in `e2e/specs/<area>.spec.ts`; `pnpm e2e <area>` runs the specs whose file name
matches, on the `phone` project unless a `--project` is named; `--all` runs every project. Three spec files run side
by side on one dev server; a spec that measures time runs with `-j 1`.

| Project | Is | Layout |
| ------- | -- | ------ |
| `phone` | 390 × 844, touch: the reference, the default | `column` |
| `small` | 360 × 640, touch: the smallest supported | `column` |
| `sideways` | 844 × 390, touch | `sideways` |
| `tablet` | 820 × 1180, touch | `wide` |
| `desktop` | 1440 × 900, mouse and keyboard | `docked` |
| `webgl2` | the phone with `gl: 'webgl2'`: every page gets `?gl=webgl2` | `column` |
| `build` | a production build: `*.build.spec.ts` (offline.md#testing) | `column` |

`playwright.config.ts` starts its own client on a dedicated port (`5495 + 10 × DEV_SLOT`), so a run never meets
`pnpm dev`; `teardown.ts` frees those ports (Windows keeps
pnpm's children). Locally it drives the installed Chrome with its GPU, always headless (`E2E_HEADED=1` to watch); CI
drives Chromium on SwiftShader.

`fixtures/test.ts`: every spec imports `test` from it. It fails any test that logs a page or console error, gives each
spec a `game` and `shot(name)`, which writes `screenshots/e2e-<name>.png` (`-<project>` added off the phone).
`fixtures/film.ts`: `shot(name, await film(page, count, every, act))` writes many moments of the canvas as one strip, to judge motion (its square is measured at each frame: under load the renderer lowers its pixel ratio). Specs
today: `smoke` (the title on its layout, the renderer, turning the phone, reduced motion, the settings after a
reload, a corrupt profile, settings in the pseudo-locale), `settings` (each kept over a reload; quality, motion and text size do what they say), `canvas` (the field within the draw-call budget), `input` (the bench's marker by touch, mouse and keys), `run` (the first pool swum from
start to goal by touch and keys, the creature filmed, the mouse, a hidden tab, no leak after leaving), `effects` (a run that shows every feedback effect, filmed; more than ten at once in budget; the mutations' filmed in a run that begins small with the cells (`?adapt=`) and grows the tail and the membrane with `?unlock=all`, and in the field, still), `life` (food and organisms within the budget, a warning on screen), `swim` (the GameDriver crosses it, and Node replays the log to the browser's hash), `hud` (it fits with long text, few renders, pause, an arrow on the upright phone), `dev` (a run saved from the panel, played by `pnpm play` to the same hash; one with `?unlock=all` watched in the viewer too), `choice` (an offer stops the run, its cards fit, a card is taken by tap or click, each project another part, merged within its draw calls, replayed in Node; a second offer's card that opens Arc Wake, and the HUD's line once taken) and `sounds` (each recipe) and `audio` (the game's: audio.md#checking-a-change) and `ui-gallery` (every kit piece, nothing wider than the screen, targets ≥ 44 px) and `pools` (two seeds, two pools within the budget; a run on one replayed in Node; two visits without a seed, two pools) and `research` (Insight given to the saved profile, nodes bought, the next run's pool, reroll and starting mutation) and `collection` (species given to the saved profile: one renamed and made the favourite, two compared, a reload; the biomes) and `creature` (`/?creatures`: every set of the six parts, each page at rank I and III and still, the six-part creature within its draw calls) and `return` (the returning player: a run won on a new profile, its discoveries and Insight, a node bought with it, a second tab's setting saved over its stale profile, all found after a reload, the Archive's counts equal to what was new; the unlocked mutation taken in the next run; two runs, 900 s) and `perf` (a generated pool crowded to 300 things, its three events, played 1,800 steps within the draw budget, whole and the processor 4 times slower; the step timed in the page; a run's opening; `-j 1`; performance.md).

## Accessibility

`pnpm e2e a11y --all` (`a11y.spec.ts`, `fixtures/a11y.ts`) goes through every menu and a run by the keyboard alone, and `accessible(page, where)`
checks each screen: axe's rules, targets of 44 px, no words cut or out of the window. Again with the largest text, in English and in the pseudo-locale,
at 360 × 640 on the phone. A new screen joins its way there. `enter(id)` tabs to a control, wants its focus ring and presses it;
`giveProfile` with `RICH` (`fixtures/profile.ts`) fills every screen.

Two of axe's rules are off, on purpose: `meta-viewport` (the page does not pinch-zoom, since the same fingers steer; the text size is a setting) and
`page-has-heading-one`. axe cannot measure text over a gradient or the pool: `ui/kit/contrast.test.ts` holds the tokens' contrast.

## The GameDriver

`e2e/fixtures/driver.ts` plays for a spec: `open`, `screen`, `renderer`; `play(sample, seed)` opens a run and waits until it
steps (a spec that opens a run by `open` names its `seed=`: without one every visit draws its own); `swimTo(cell)` finds the way on the map (`way.ts`) and swims it with a thumb, or keys without a touch screen (`hands.ts`),
until the creature rests there, taking the first card of an offer on the way, or the first that `prefer(ids)` names (`stopAtOffer` ends the swim there instead,
`until` once it holds); its thumb goes down only while no offer is open, and is taken back (`touchCancel`) when one opens under it. It holds under load: while it steers, the run waits for a look
that comes late (the dev panel's `rate`, 0 from three steps after the look is due), and its time is counted in looks, not steps. `feedUntil(enough)` swims through the nearest food that can be
bitten and has a way that fits the creature, one after the other, until `enough` holds for the run; `waitFor(type, { count })` waits until the run has had so many events of a type (`mutated`,
`run_ended` …; `damaged` counts what the creature hurts too), taking offers on the way, for at most 15,000 steps (`most`);
`choose(card, by)` takes a card through the choice on screen (`tap`, `click`, or `keys`: its number and Enter, the second press once the card shows it is selected, a first press lost under load pressed again; the project's way by
default; it returns once the run has taken the card, which is a step after the choice closes); `state()` is the run now; `log()` its log with the seed, step and hash of the same moment, and `left()` the same of
the last run that was left (once the result shows), which `replay` (`replay.ts`) plays again in Node: equal hashes, equal
runs. `run.spec.ts` plays a run to each end this way: fed, evolved twice and won at the Node, and lost in the predator's den.
It acts only through real pointer and key events of its project and reads only the dev handle; it never calls the game.
Wait on steps or states, never on time. What passes by itself (a warning, a banner, a crossing) is watched in the page *before* the input that starts it, or the run
is held: `hold()`, set it up, `runOn(steps)`, look, `unpace()`.

**Time under load.** A frame takes at most 5 steps, so on a busy machine a run goes slower than the clock: limits in seconds
only catch what hangs. A spec counts in steps, takes the seed that gets there soonest, and what play brings only in its
own time (an event, a hunter out of view, a second bite) is set up through `fixtures/stage.ts`.

## The dev handle

`window.__game` in development builds (`apps/client/src/main.tsx`): `platform`, `flow`, `renderer()`, and of the run on
screen `world()` (seed, step, hash, paused, ended, creature, the map's size, start and goal, each organism's id, place, health, attack phase and its start) and `log()`, both null without one; `effects()` counts the effects shown, `renders()` how often React rendered the run's page, `creature()` the creature's draw calls, its body's and each part's; `perf` records frames (`record()`, `report()`, `stop()`: each frame's time, the most and mean draw calls, the pixel ratio) and `opening()`, called as Play is pressed, resolves with the ms to the first frame drawn with the creature. `world()` also has the creature's `mutations`, `energy`, `sizeClass` and `health`, the open `offer`, the `objective`'s current step and progress, the `events` the run has had by type, and the `food` that can be bitten now. Reading only: whatever changes the game goes through the interface.

`runs()` has the last five runs that were left, as recorded runs.

## The dev panel

`/?play&dev`, development only (`apps/client/src/dev/`): **Hold** stands the run still, **Step** takes one step (its first press
holds), **Slow** runs it at a quarter. They set `Session.rate`: when a step comes, never what it does. **Reaches** draws from where a
hunter notices the creature (yellow), its bite (red), and what flees, grazes or schools; **Homes** each den, its territory and the way
back (violet). **Save run** downloads the run so far, **Save last** the one left before it. The first button folds the panel.

## A recorded run

A small JSON file, `RunFile` in `packages/shared/src/schemas/run-file.ts`: sample (`seeded`: the pool of the seed; or `first_pool`), seed, the run's start (body, researched
mutations, starting adaptation, rerolls, deep ranks, `gentle`), log, and the step and hash it led to. Version 4; older files are refused.
`pnpm play <file>` replays it in Node and prints the `RunSummary` and the hash; it exits 1 when the hash is another (the content or
the map changed since, or an engine disagrees) or the log is of other rules. A bug on a phone: save the run, send the file, play it.

## The replay viewer

`/?watch`, development only (`ReplayViewer.tsx`, `replay.ts` in `apps/client/src/dev/`): open a run file and it plays on the run's
own scene and HUD: hold, step, ×¼ to ×4, and a slider over its steps. Forward steps on at once; back is a replay from the start.
`Replay` is a `Session` whose input is the log. An offer shows its cards for 1.2 s, then the recorded one is taken. At the end it says
whether the hash is the recorded one. A log of other rules is refused.

## CI

`.github/workflows/ci.yml`: `check:fast` and the smoke on every project, run by hand until the MVP gate turns pushes on
(M5.G1). Until then the pre-push hook guards `main`; it runs the same checks for what changed.
