# Performance

What a full pool costs in the page, and how long a run takes to open (M3.D1). The draw budget and the frames of the
first pools: client.md#what-a-frame-costs; the step's cost in Node: simulation.md#the-cost. A real phone: M0.G1, M3.G1.

## The perf spec

`e2e/specs/perf.spec.ts` (`pnpm e2e perf -j 1`: it measures time, so alone). A generated pool, seed 7, is crowded to 300
things before its scene mounts (`?crowd=300`, `apps/client/src/perf/crowd.ts`: organisms in the biome's proportions, biters
clear of the start; a generated pool holds some 120 at most, 52 organisms and its food, so it is three times as many
organisms as can be). Its three events come in turn, the driver feeds and evolves for 1,800 steps, the creature cannot
die and the dead live again. Every frame is recorded (`window.__game.perf`, `perf/frames.ts`): its time, its draw calls,
the pixel ratio. It fails when a frame passes the draw budget; the times are noted, the machine's own. The same again
with the processor 4 times slower (Chrome's throttling). Then 600 steps more are timed in the page, in batches of 100
(`perf/steps.ts`: a page that is not cross-origin isolated reads its clock only to 0.1 ms, so one step cannot be timed).

## Numbers

2026-12-24, i5-10400 and Radeon RX 580, headless Chrome, the dev server, 390 × 844 at ×2:

| Full pool, ~160 organisms alive | Draws | Frame | Step in the page |
| ------------------------------- | ----- | ----- | ---------------- |
| Whole | 132–139 at most, 110 on average | median 13.3 ms, 99 % within 13.5–26.7: the display's 75 Hz held; the longest 230–400 ms (shaders) | 106–162 µs, the dearest 100 steps 117–194 |
| The processor 4 times slower | 132–139 | median 27–40 ms, 99 % within 107–134; the pixel ratio falls to 1 | 590, the dearest 662 |
| A generated pool as it comes (52 organisms) | | | 40–47 µs |

A profile of the whole run: three's render takes 25 % of the main thread, the simulation 3 %, the rest is idle. So the
slow processor's frames are three's: the place to look when a phone misses its 60 fps.

## Opening a run

Three builds the nodes of each instanced mesh on its own (some 90 in a pool, 30 ms each) and waits for each program in
turn: drawn at once, a run's first frames stood 1 and 2 s. So the run's scene is prepared before its first frame
(`rendering/prepare/Prepare.tsx`, mounted last in `RunScene`): the canvas draws nothing and the session takes no step
while `compileAsync` builds every program, hidden and culled things too, six pieces side by side; then the frames draw.

`e2e/specs/perf.build.spec.ts` (`pnpm e2e perf.build -j 1`, the build under `vite preview`, no service worker, seed 7)
fails on a frame over 200 ms in the 6 s after Play, on a first visit over 1.5 MB or a game over 4 MB, gzip, and on a
median frame over 33 ms with the processor 4 times slower (#the-automatic-quality). 2026-12-25:

| The build | Before | Prepared |
| --------- | ------ | -------- |
| Longest frame after Play, phone and desktop | 2.1–2.3 s | 150–200 ms; about 10 fps while it prepares, the HUD over still water |
| Smooth after Play | 4.0–4.3 s | 5.0–5.3 s (prepared in 3.5–4.4 s) |
| First visit, the title drawn | 615 kB in 20 files | |
| The whole game | 1,667 kB in 124 files; three's chunk 435 kB | 1,668 kB in 125: three in two chunks, 100 and 342 kB |

On the dev server, compiling counted: 3.6–5.0 s from the title to the first frame with the creature, 2.4–3.9 s from a
link (`perf.spec.ts`).

## The automatic quality

`rendering/quality/governor.ts`, at the setting `auto`: when 45 frames average under 45 a second it takes a step. The
pixel ratio falls a quarter, to 1; the key light's shadows go once the ratio is 1, or as soon as a step of the ratio did
not help (the frames after it not 10 % shorter): then the processor is what is slow. Shadows off mid-run is a uniform
(the shadow's intensity 0, its map no longer drawn), so nothing compiles; the next canvas is built without them. No step
back in a visit; the frames Prepare holds are not judged (they had taken the ratio to 1 before a run was drawn).

On a slow processor three's work per object is the cost, not the pixels: the shadow pass draws every caster again and
every receiver updates its shadow's uniforms. The build, the processor 4 times slower (`perf.build.spec.ts`, seed 7, the
creature swimming a square, 8 s after slowing), 2026-12-25:

| A run as it comes | Frame, median | 95 % within | fps |
| ----------------- | ------------- | ----------- | --- |
| Ratio 1, shadows (before) | 40 ms | 93–159 ms | 19–25 |
| Ratio 1, no shadows (the automatic quality's last step, or `low`) | 26.7 ms | 40–67 ms | 32–39 |

The display is 75 Hz: a frame lasts 13.3, 26.7 or 40 ms. What a frame draws, grouped by asset, look and slot, for an
agent: `window.__game.perf.draws()` (`perf/draws.ts`): some 60 meshes in a run, 24 of them throwing shadows.

