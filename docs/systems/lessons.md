# Lessons

The first session teaches (docs/game/02-core-loop.md#the-first-run): the rules in `packages/game-core/src/lessons.ts` (M5.A1), the
lines on screen in the HUD (M5.C4), the ones learned in the profile (host.md#the-profile).

## The content

`packages/game-data/data/lessons/`, schema `Lesson` (`packages/shared/src/schemas/lesson.ts`): `order`, `text` and `devices` (a line
for `touch`, `keys` or `mouse`, in place of `text` for the device used last), `lights` (what the HUD lights up), `shows` (`start`, or an
`event` so often, `within` u of the creature) and `done` (an `event` so often since the run began, `swum` u over the run, or `shown`
steps). The events a lesson may name are `LessonEvent`, a part of game-core's `SimEvent` types (tsc checks it). Five: swim, eat, grow,
evolve, beware.

## The rules

`createTeaching(lessons, known)` once a run, `known` the profile's `lessons`; `teach(t, world)` after every step; `showing(t)` is
the line now, or null; `skipLesson(t, all?)`. A lesson is ready when its `shows` is met and done when its `done` is, before its turn
too: then it never shows. Of the ready ones the latest shows, of the same step the lowest `order`: an offer's lesson pushes the
current one aside, which comes back after. `t.learned` lists the ids done or skipped, in order, for the host's `learnLessons`. A
lesson never writes the world: a watched golden run ends on its hash.

## The gentle first run

`isFirstRun(profile)` (the host): no run counted yet. Such a run starts with `gentle: true` (game-core's `RunStart`, kept in the run
file) on `GENTLE_SEED`: the biome's calm lasts `GENTLE_CALM` (3,600 steps) at least. The origin hashes it only when on, so older runs
keep theirs. A page that names its own seed plays as it says.

## On screen

- `Session` takes the run's `Teaching` (`teachingOf`, samples.ts), calls `teach` after each step and tells its listeners when `lesson` or
  `learned` changes. `RunScreen` saves each lesson as it is learned. A page that names its seed or sample has no lessons.
- The line (`LessonLine`, Hud.tsx) stands under the bar, below an event, with a Skip button; `lineOf` picks the text for the device used
  last. Its width is fixed: a press on Skip may change the device and so the text, and the button must stay under the press.
- While it shows, an event that warns leaves its hint out, and on a phone on its side the two stand side by side: neither covers the creature.
- What it is about: a part of the HUD glows (`data-lit`), a thing in the pool gets four corners (`markOf`, lesson.ts), never a ring, which
  means danger there. The offer's line takes the place of the choice's hint and the cards glow; it has no Skip, taking a card ends it.

## Tests

`lessons.test.ts`: each lesson done in a golden run, one line at a time, a skip never blocks, `within` and `shown`, the profile's
lessons never show; every scripted player wins `GENTLE_SEED` unhurt. `recorder.test.ts`: a gentle run saved replays to its hash. `lesson.test.ts` (client): the line, the mark, the session. `e2e lessons`: a new
profile learns all five by touch and by keys, its next run shows none; the line's place on every screen.
