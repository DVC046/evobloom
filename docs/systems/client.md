# Client

`apps/client`: Vite, React, zustand; three.js through React Three Fiber in a lazy chunk
(docs/architecture/technical-design.md#client). Today it is the adaptive shell: the title with its pool, Settings, the
development gallery, the game canvas with its materials, light and camera, and a run on a sample pool. Input: input.md. What the pool draws: pool-scene.md.
The HUD: hud.md. The menus: menus.md.

## The shell

`src/app/App.tsx`: `I18nProvider` → `main.eb-app` (the whole window, `data-screen`, `data-class`, `data-layout`) → the
screen. The page never scrolls; a screen that needs it scrolls inside.

`src/app/flow.ts`: the flow store (`screen`, `go`). Screens: `title`, `settings`, `run`, `result` and the menus' (menus.md); in development, by `/?<screen>`,
`gallery`, `field`, `input`, `creatures`, `watch`.

## Screen classes

`src/app/screen-class.ts` (ADR 0008): the viewport gives `phone` (short side < 600), `tablet` (width < 1100) or `desktop`, and
one of four layouts: `column`, `sideways`, `wide`, `docked`. CSS reads `[data-layout='…']`; a component reads `useScreen()`
only when it renders something different. It follows the window live.

Rules: safe areas through `env(safe-area-inset-*)`; heights in `dvh`; logical properties; no fixed pixel widths beyond
the tokens.

## The kit

`src/ui/kit/` (ADR 0011, docs/game/13-ui-ux.md), all of it at `/?gallery`:

- `tokens.css`: every colour, size and duration as `--eb-*`: the abyss and foam, the bio-green action, the roles (life,
  evolution, warning, danger, rare) and a colour per mutation family. Reduced motion sets the durations to zero. A test
  refuses colour literals elsewhere in the client.
- `kit.css` and `kit.tsx`: buttons, chips, meters, panels, toggles, options, `Choices`, `Slider`, `Group`, `MutationCard` (family, rarity, name, one line,
  rank, picture, change, synergy). Pieces take translated strings; they hold no text and no state of the game.
- `icons.tsx`: line icons as inline SVG (docs/game/compendium/ui-and-audio.md#icons), per family and per mutation id.
- `pictures/`: each mutation's card still, `partPicture(id)` (assets.md#the-stills); a test wants an icon and a still each. `biomes.tsx`: an open biome's render (`BiomePicture`), the outlines of those to come (`BiomeShape`, `LOCKED_BIOMES`) and an undiscovered organism's `Silhouette` (assets.md#the-pictures); a test wants a picture per open biome and a silhouette per organism.
- `format.ts`: numbers and class names.

Fonts: Baloo 2 (titles, numbers) and Nunito Sans (text) through `@fontsource` in `main.tsx`. A new piece joins the gallery in
the same change; `pnpm e2e ui-gallery` checks that it fits every screen and that buttons are at least 44 px.

## Settings

settings.md: the store, the screen, what reads each setting. Reduced motion is asked of `settings/motion.ts`, never of
`matchMedia`.

## Platform

`src/platform/`: `platform.ts` (web, android, ios, desktop: Capacitor and `window.evobloomDesktop` are detected by their
globals), `host.ts` and `storage.ts` (host.md), `files.ts`, `vibration.ts`, `install.ts`, `awake.ts`, `offline.ts`. No other code
asks where it runs (ADR 0009).

## Offline

The web build installs and plays without a network (M5.D1). `vite build` writes `sw.js` from `src/platform/sw.js`
(vite.config.ts, `offlinePlugin`): every file of the build but the source maps, models too, kept in one cache named after
their hash (`evobloom-<12 hex>`). Pages are always its `index.html`; a miss goes to the network. A new version installs
beside the old one and waits; `offline.ts` puts it in `useUpdate` and `ui/UpdateNotice.tsx` says so at the top of the
title only, with Restart (`skip-waiting`, then a reload) and Later. The new worker drops the old cache as it takes over, so
a page never mixes two versions; another tab whose worker changed under it reloads once it is out of a run and its result.
The development server has no worker. `install.ts` keeps the browser's install prompt for Settings' row (Safari: Share,
then Add to Home Screen; installed: says so). `awake.ts` holds a screen wake lock while the screen is `run`. Icons:
`public/icons/` (the SVG, PNGs drawn from it by `node tools/scripts/icons.mjs`: 32, 192, 512, maskable, Apple's 180).

## Rendering

- **The canvas**, `src/game/GameCanvas.tsx`: the root of the lazy three.js chunk, for the title and the game alike. It holds
  the renderer (`rendering/renderer.tsx`: WebGPU, WebGL 2 with `?gl=webgl2`, instance matrices as attributes so that one
  material is one program), the material library and the frame probe. `onDemand` draws only on a change (reduced motion).
- **Materials**, `rendering/materials/`: `looks.ts` is the table (colour, roughness, light per slot; plain numbers, also read by
  the asset sheets), `library.ts` makes one TSL material per slot. In a scene: `useMaterials().slots.<slot>`. The creature wears
  its own copy of the membrane (`CreatureModel.skin`), whose `color` is its colour; a glow is `glow.<slot>.value`, 0 to 1, set from a frame; `glow_danger` rests at 0. A level
  is shared by all that wear the slot; organisms and food light each instance on its own instead (pool-scene.md#organisms-and-food).
- **Camera**, `rendering/camera/`: `view.ts` holds the numbers (the span per layout, the zoom per size class, lag and
  lead, longer in a burst: `lagOf`), `CameraRig.tsx` follows a target read by reference and
  writes `focus`, and the fog by its distance.
- **Light**, `rendering/scene/Lights.tsx`: the key with shadows over what `focus` sees, the blue fill, four lamps always there.
- **Pixel ratio**, `rendering/quality/pixel-ratio.ts`: the device's, up to 2; at the automatic quality a quarter less whenever 45 frames average under
  45 a second, never back up in a visit.
- **Colours**: `rendering/palette.ts`, nowhere else.

**Leaving frees everything.** A canvas owns its geometries; `createRenderer` also disposes the textures its renderer uploaded,
because three keeps a listener per renderer on its shared lighting table. `pnpm e2e run` counts the canvases still alive after
seven visits, with React's hot reload off (development keeps every root).

`rendering/title/`: the title's little pool; `rendering/stage/`: the result's
(pool-scene.md#the-result-stage).

**The field**, `/?field` (development; `/?field=5`: seen by size class 5): 306 boxes and spheres in every slot, with a follower.
Change a material, a light or the camera there first; `pnpm e2e canvas --all` takes its pictures.

## Effects

`rendering/effects/` draws the Compendium's effects (compendium/effects.md) from `session.heard`, the events of the last `advance`.

- `cues.ts` turns an event into an effect, by kind only; `show.ts` holds the table (`EFFECTS`: seconds, priority), 24 places and how
  each looks; with all places taken the least important gives way, a warning never. A new effect: a line in `EFFECTS`, one in `DRAW`, its cue.
- `ambience.ts`: what drifts all the time (200 motes round the camera, a wake behind a creature above 80 % of its top speed, bubbles from
  the vents in view); written into the same batch after the effects. `caustics.tsx`: the light on the floor, one plane in TSL.
  An event's tint (`fx_event`) takes its colour by the event's effect kind (`cues.ts`).
- `sprites.ts` and `Effects.tsx`: discs, streaks, rings and lanes in **one** instanced mesh, one draw call. No `select` in
  its shader: what the branches share came out as 0 in one of them.
- `mutations.ts`; `veil.ts`: camouflage. Order: `show.ts#LAYER`. Patterns: settings.md.
- `body.ts`: the creature swells 8 % past a new size and settles, flashes (a hit, a family's colour) and is squashed away from a hit.
- Reduced motion: nothing flies, swells or squashes; it fades in place; a warning's lane still fills.

`/?field&fx` (dev) plays them round the swimmer (`fx=a,b`: those only); `pnpm e2e effects` films them.

## The session

`src/game/session.ts` (no React, no three): one `Session` per visit owns the world, the time owed and the input log.

- `advance(seconds, aim)`, once a drawn frame, takes the 60 Hz steps owed, at most 5 (`MAX_CATCH_UP`), and drops the rest. Then
  `view` holds the creature between the last two steps: read it by reference, never `world.creature`'s place, for a picture.
- `pause()` and `resume()` let the input go; the pause is no time of the run. `RunScreen` calls them for a hidden tab, the pause
  button and Escape; a tab that comes back keeps the player's own pause.
- An open offer stops the steps: `choosing` is true until `choose(card)` picks one, which the next step takes as its frame's
  `choose`; the log holds no frame of the wait, and the input is let go when it opens. `subscribe` tells when an offer opens or
  closes. `pace` (1 to 0) is how fast all that keeps its own time is drawn: 0 while paused, slowing to 0 over `SLOW_SECONDS`
  (0.3 s, `--eb-slow`) while an offer waits.
- `organismAt(who, out)` is an organism between the last two steps, like `view` (`share`: how far, 0 to 1).
- `rate`, `pace` and `nudge()` are for the dev panel (testing.md#the-dev-panel); whatever moves in the picture alone counts its time by `pace`.
- `quit()` gives the run up in one frame with `BUTTON.quit`, taken and logged at once, also while paused or choosing.
  `subscribe` also tells when the run ends. A `RunTally` takes every step; `summary()` is its `RunSummary`.
- `log()` is what game-core's `run` replays; `projection()` is the plain data of the dev handle.

`RunScreen.tsx` stacks canvas, `PlayArea` and HUD; `RunScene.tsx` starts stepping once the pool kit, the creature's model and the pool's life are loaded: nothing bites unseen; its `Drive` mounted
before all that reads the view. `aim.ts` finds the place under a pointer through the camera, at the height of the creature's
middle. `samples.ts` makes the pool of the seed (`seeded`) or a fixed one (`first_pool`); `runOptions` gives every run its map, its seed (`?seed`, or one
drawn once a visit; then one more a run) and the profile's start (host.md#a-run-starts-from-the-profile).

**Title, run, result.** The flow store (`app/flow.ts`) counts the runs of a visit (`runs`, the run screen's key: a new run is a new
session) and keeps the last `RunResult`. Play and Play again call `play()`; Restart quits the
run and calls it too; Quit the run is `session.quit()`. An ended run stays `END_SHOWN_MS` (1.6 s; a quit none), then
`finishRun` counts it (host.md#what-a-run-adds), `game/result.ts` makes its `RunResult`, and `finish` shows `ui/screens/results/`, a
lazy chunk fetched at a pause or end. Play again has the focus, arrows scroll, Escape goes to `main`. News plays once seen.

**The mutation choice**, `src/ui/choice/MutationChoice.tsx` (docs/game/13-ui-ux.md#the-mutation-choice), over the pool and under
the HUD, gone while paused; it only calls `session.choose` and `session.reroll` (a frame, logged at once). `change.ts`: a card's line by effect kind, the synergies it opens.
Upright, the line is beside the icon; on its side or under 700 px high the title is for screen readers only.

## What a frame costs

`?perf` writes it over the canvas in any build; `window.__game.renderer()` has the same numbers. The budget is
`DRAW_BUDGET` (`rendering/probe/probe-store.ts`): 150 draw calls, the shadow pass included.

| 2026-12-23, the field, no frame cap | Draws | Frame time |
| ----------------------------------- | ----- | ---------- |
| Desktop (Radeon RX 580), 390 × 844 at ×2 and 1440 × 900 | 73 | 1.2–1.4 ms, WebGPU and WebGL 2 alike |
| Pools by seed: 100k triangles, as the first | 101 | 75 Hz held |
| The first pool with its life (15 organisms, 31 food, the node), 390 × 844 at ×2 | 97 | 75 Hz held; WebGL 2 the same |
| The creature, 2026-12-23 (`window.__game.creature()`): the Blob alone, and with each part | 7; pores +2, tail +3, plates +3: 15 with all three | |
| The first pool swum start to goal after M1.C4, 9 runs, processor 70–90 % busy, headless | 97–103 | median 13.3 ms (the 75 Hz screen); 99 % within 13.6 ms in 7 runs, within 27 and 53 ms in two at 390 × 844; longest 27–440 ms |
| The same with no frame cap | 97 | median 7.8 ms (390 × 844), 9.6 (WebGL 2), 8.3 (1440 × 900) |
| 2026-12-24, the first pool with the ambience and a nutrient bloom, `pnpm e2e effects` (headless, the local GPU) | 125 | 17.9 ms |
| 2026-12-24, the first pool at step 1200 (30 alive), at its most crowded place (15), `pnpm e2e life`, all six projects | 83 | 13.3 ms, 75 Hz held (phone, desktop) |
| The reference phone | | not measured yet (M0.G1, M1.G1, M3.G1) |

A full pool of 300 things, the processor slowed, and how long a run takes to open: performance.md.

## The dev handle

Development builds set `window.__game` (`main.tsx`): the platform, the flow store, the renderer's state, the
run's `world()` and its `log()`, `effects()`, `creature()`, `perf` (testing.md#the-dev-handle). `?crowd=<things>` fills a dev
run's pool with organisms to that many things (`perf/crowd.ts`; such a run does not replay).

## Ports

`vite.config.ts`: client `5490 + 10 × DEV_SLOT` (`CLIENT_PORT` overrides); e2e uses `5495 + 10 × DEV_SLOT`.
