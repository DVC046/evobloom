# Playtest log

What was run or played, and what was found; newest last, one line each. Rotated to archive/ at each milestone gate.
For people to check: marked `CHECK`.

- 2026-12-23 M0.D0c: `pnpm e2e smoke --all` and `pnpm e2e ui-gallery --all` on the title, settings and the gallery; screenshots
  looked at for the upright phone and the desktop.
- CHECK the title on a real phone: does the pool move smoothly, is the text comfortable (setup.md#a-phone).
- 2026-12-23 M0.A3: a throwaway headless test, 60,000 random steps of the Blob in the first pool: all four modules visited, never
  outside what `reachFrom` calls reachable.
- 2026-12-23 M0.A4: `pnpm -F @eb/game-core test:slow`: a step with the creature alone is 0.8 µs on a desktop (simulation.md#the-cost).
- 2026-12-23 M0.B2: the kit's sample as a temporary asset: the dev server built, served and rebuilt it on a change, `vite build`
  shipped it in `/models/`; its sheet looked at (core and eyes read through the membrane at 64 px).
- 2026-12-23 M0.B4: the sheets of the Blob, the pool kit and a 16 × 16 module looked at: the Blob reads at 64 px by its round
  outline, core and eyes; silt showed between neighbouring rocks, fixed, and a test now holds it.
- 2026-12-23 M0.C1: `pnpm e2e canvas --all` and `smoke --all`: the field looked at on the phone, the desktop and WebGL 2, the title on
  the phone and the desktop: both backends alike; the glows washed out to pastel at first, now half as strong and in their colours.
- 2026-12-23 M0.C2: `pnpm e2e input --all`: 28 passed on the six projects (touch specs skip the desktop); the stick looked at on the phone:
  it stands centred under the touch, the marker clear of it. Not yet under a real thumb (M0.G1).
- 2026-12-23 M0.C3: `pnpm e2e run --all`: the first pool swum from start to goal by touch and keys on the six projects; start, stick
  and goal looked at on the phone, sideways and the desktop. Found and fixed: every canvas left stayed in memory (three's shared
  lighting texture). 1.3 ms a frame on a desktop.
- 2026-12-23 M0.C4: `pnpm e2e run`: the Blob filmed as 40 moments (`screenshots/e2e-run-alive.png`): long at speed, round through a
  turn, short after a stop. Found and fixed: the core's lamp burned a hard patch on the flattened skin.
- 2026-12-23 M0.D1: `pnpm e2e smoke --all`: 36 passed; the language survives a reload, a profile broken in both stores is set
  aside. The notice on the title looked at in the pseudo-locale on the small phone and sideways: it fits.
- 2026-12-23 M0.D2: `pnpm dev:phone` on Windows: the printed code decodes to the address; the title and the first pool opened from it in
  Chrome at 390 × 844 on the same machine (plain http, WebGL 2). No real phone yet, nor macOS (M0.G1); this machine's firewall blocks Node.
- 2026-12-23 M0.D3: `pnpm e2e swim --all`: the GameDriver crossed the first pool on the six projects, by thumb on five and by keys on the
  desktop; Node replayed each log to the browser's hash.
- CHECK `/?play=first_pool` on a real phone (M0.G1): the stick's feel, the frame time with `&perf`, 208k triangles.
- 2026-12-23 M1.A1: `pnpm e2e swim` (upright phone): the first pool crossed with its food in the simulation; Node replayed the log to the
  browser's hash. `test:slow`: 1.1 µs a step on a desktop. Food is not drawn yet (M1.C1).
- 2026-12-23 M1.A2: `pnpm e2e swim` (upright phone): the first pool crossed with growth in the rules; Node replayed the log to the
  browser's hash. `test:slow` passes. Growing itself was not looked at on screen.
- 2026-12-23 M1.A3: `pnpm e2e swim` (upright phone): the first pool crossed under rules 5; Node replayed the log to the browser's hash.
  `test:slow` passes, 1.15 µs a step. Nothing attacks in the running game until M1.A4, so no warning or bite was seen on screen.
- 2026-12-23 M1.A4: `pnpm e2e swim` (upright phone) passes under rules 6; the client's pool has no organisms until M1.C1 draws them, so none was
  seen on screen. `test:slow`: 500 random runs of a minute, nobody stuck or out of its territory; 13.7 µs a step with some 16 organisms.
- 2026-12-23 M1.A5: `pnpm e2e swim` (upright phone) passes under rules 7, Node replays the log to the browser's hash. How a burst or the magnet
  feels was not looked at. `test:slow`: 500 random runs pass; the cost test failed in some runs on a busy machine, with rules 6 as well (debt.md).
- 2026-12-23 M1.A6: `pnpm e2e swim` and `pnpm e2e run` (upright phone) pass under rules 8, Node replays the log to the browser's hash. No run was
  won in the browser: the endings are golden runs in Node only. `test:slow`: the random runs pass, the cost test fails now and then (debt.md).
- 2026-12-23 M1.B1: eight asset sheets looked at (`pnpm asset <id>`), none in the game: nothing draws them before M1.C1. At 64 px in black and
  white the hunter's `warn` reads by its fins (twice as wide), the predator's by its jaw. The 14 asset tests pass; no e2e run.
- 2026-12-23 M1.B2: three part sheets and the Blob with each and all (`pnpm asset blob_parts`) looked at, none in the game yet. From above at 64 px
  each part changes the outline (the asset tests hold it, over 4 % of the Blob); the shell is the faintest. The 19 asset tests pass; no e2e run.
- 2026-12-23 M1.B3: `pnpm e2e effects` on the six projects: a run with organisms from the first bite to its death shows all eight feedback effects
  (`screenshots/e2e-effects-run.png` looked at), more than ten at once cost one draw call; `run`, `swim` and `canvas` on the phone pass. Found and
  fixed: the lane was a plain rectangle (a TSL `select`), buffers were used after their disposal. Once the desktop run timed out, with the
  machine short of memory; four further desktop runs passed.
- 2026-12-23 M1.C1: `pnpm e2e life`, `run`, `effects` and `swim` (upright phone) pass with the organisms in the sample. Looked at: the pool's food, cells,
  hunters and predator drawn (`e2e-life-start`), the predator halfway through its warning, jaw out and lit, in its lane (`e2e-life-warning`).
  97 draw calls of 150 on the phone, WebGPU and WebGL 2; 75 frames a second on the desktop's 75 Hz screen with or without them. Found and fixed:
  nothing drew, a herd list was an iterator that a second (strict mode) render found empty. Seen: at the goal the closed node hides the
  creature (M1.C5). No phone yet: 60 fps with 60 things is on M1.G1.
- CHECK on a phone: does a warning's lane read in time, and does growing feel good (`/?play=first_pool`)?
- CHECK on a phone: does a warning's lane read in time, and does growing feel good (`/?play=first_pool&wild`)?
- 2026-12-23 M1.C2: `pnpm e2e hud --all`, `run --all` and `ui-gallery --all` pass on the six projects; the HUD's pictures looked at on phone, small,
  sideways, tablet and desktop. The hunter's arrow was seen on the three upright phone projects; the wider views hardly ever have a hunter out of view. Not seen
  in a browser: the red arrow of an attack, the ring's flash, the lines after the first objective step (unit tests or none).
- CHECK on a phone: is the HUD read at a glance, and does the arrow (`/?play=first_pool&seed=4`) come early enough?
- 2026-12-23 M1.C5: `pnpm e2e life --all`: the creature seen through the closed node, a bitten hunter's flash on film. Two whole runs by
  the GameDriver (seeds 29 and 4, upright phone) won in some 3,000 steps; at size class 3 the creature shows through the opening node too.
- 2026-12-23 M1.C3: `pnpm e2e choice --all`: on each project an offer stopped the run on the first pool (seed 29), the three cards and
  Evolve fit the window (360 × 640 just: the sheet hides the creature there), a card taken by tap (touch) or click (desktop), each project
  another part, the log replayed in Node. The creature: Blob 7 draw calls, pores +2, tail +3, plates +3. `effects` on desktop takes its
  cards by keys; it met a second offer while waiting for the predator. Once, `hud` read the dev handle before it was there (fixed).
- CHECK on a phone: is "tap, then tap again" found without the hint, and does the pool's dim and stop read as a moment of evolution?
- 2026-12-23 M1.D1: `pnpm e2e dev --all` passes: on each project a run saved from the panel replays with `pnpm play` to the same hash. Pictures looked
  at on small and sideways: on 360 × 640 the open panel covers part of the creature (it folds). Alone on the upright phone project the lines
  cost one draw call and no steps (61 a second with or without). `dev --all` first failed on a 5 s wait: pages side by side step slowly.
- CHECK on a phone: does Save run (`/?play&dev`) give a file that `pnpm play` takes to the same hash?
- 2026-12-23 M1.C4: `pnpm e2e flow --all` (12 passed): Play on the title by tap or Enter, the run, quit by tap or Escape and Tab, the
  result (Run given up, 0:01, class 1, no mutations) fits every project, Play again opens seed 2; restart from seed 4 opens 5. `smoke hud
  --all` green (63) with the three-button pause menu and the title without its "opens soon" line.
- CHECK on a phone: does the result after a death or the goal come at the right moment (1.6 s), and is a quit worth a result at all?
- 2026-12-23 M1.D2: `pnpm e2e run --all -g "evolves twice|dies to the predator"` (12 passed, 4.1 min): seed 1 fed by the nearest
  food first wakes the Node at 1:09 game time, class 3, Reinforced Membrane rank III (the driver always takes the first card); left
  at the den the Blob dies to the predator; both replay in Node to the page's hash on every project. Shots `run-grown`, `run-won`,
  `run-died`.
- 2026-12-23 M2.G0: the machine half of M1.G1: `pnpm check` green (154 s, slow tests included); `pnpm e2e --all` 226 passed, 6 skipped,
  2 failed on the small project (`run` evolves twice: the driver's food had no way for its radius; `effects`: the log read after the
  result took the run), both green alone twice (debt.md, M2.D3). No director's verdict yet on M1.G1 or M0.G1.
