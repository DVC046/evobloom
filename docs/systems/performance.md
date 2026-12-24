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

The build (`vite preview`, seed 7, the phone's screen and the desktop's alike): every file is in 0.8 s after Play; then
two frames stand 0.8 and 1.7–1.8 s while three prepares its shaders, so the pool moves smoothly 3.1–3.6 s after Play
(M5.D2: shaders prepared before a run). On the dev server, compiling counted: 3.6–5.0 s from the title to the first frame
with the creature, 2.4–3.9 s from a link (`perf.spec.ts`).
