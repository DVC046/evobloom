# Client

`apps/client`: Vite, React, zustand; three.js through React Three Fiber in a lazy chunk
(docs/architecture/technical-design.md#client). Today it is the adaptive shell: the title with its pool, Settings, the
development gallery, the game canvas with its materials, light and camera, and a run on a sample pool. Input: input.md. What the pool draws: pool-scene.md.

## The shell

`src/app/App.tsx`: `I18nProvider` → `main.eb-app` (the whole window, `data-screen`, `data-class`, `data-layout`) → the
screen. The page never scrolls; a screen that needs it scrolls inside.

`src/app/flow.ts`: the flow store (`screen`, `go`). Screens: `title`, `settings`, `run` (until M1.C4 only by `/?play=<sample>`, development), `gallery`, `field`, `input`, `creatures` (development: `/?<screen>`). One
line per screen.

## Screen classes

`src/app/screen-class.ts` (ADR 0008): the viewport gives `phone` (short side < 600), `tablet` (width < 1100) or `desktop`, and
one of four layouts: `column`, `sideways`, `wide`, `docked`. CSS reads `[data-layout='…']`; a component reads `useScreen()`
only when it renders something different. It follows the window live (turning a phone, resizing a desktop window).

Rules: safe areas through `env(safe-area-inset-*)`; heights in `dvh`; logical properties; no fixed pixel widths beyond
the tokens.

## The kit

`src/ui/kit/` (ADR 0011, docs/game/13-ui-ux.md), all of it at `/?gallery`:

- `tokens.css`: every colour, size and duration as `--eb-*`: the abyss and foam, the bio-green action, the roles (life,
  evolution, warning, danger, rare) and a colour per mutation family. Reduced motion sets the durations to zero. A test
  refuses colour literals elsewhere in the client.
- `kit.css` and `kit.tsx`: buttons, chips, meters, panels, toggles, options, `MutationCard` (family, rarity, name, one line,
  rank, picture, what it changes, the synergy it opens). Pieces take translated strings; they hold no text and no state of the game.
- `icons.tsx`: line icons as inline SVG (docs/game/compendium/ui-and-audio.md#icons), per family and per mutation id.
- `pictures/`: each mutation's card still, `partPicture(id)` (assets.md#the-stills); a test wants an icon and a still each.
- `format.ts`: numbers and class names.

Fonts: Baloo 2 (titles, numbers) and Nunito Sans (text) through `@fontsource` in `main.tsx`. A new piece joins the gallery in
the same change; `pnpm e2e ui-gallery` checks that it fits every screen and that buttons are at least 44 px.

## Settings

`src/settings/settings.ts`: a zustand store over the profile's settings, `updateSettings(patch)`. The host keeps them (host.md);
the schema is `Settings` in `packages/shared/src/schemas/profile.ts`. Today: `language`.

## Platform

`src/platform/`: `platform.ts` (web, android, ios, desktop: Capacitor and `window.evobloomDesktop` are detected by their
globals), `host.ts` and `storage.ts` (host.md). No other code asks where it runs (ADR 0009).

## Rendering

- **The canvas**, `src/game/GameCanvas.tsx`: the root of the lazy three.js chunk, for the title and the game alike. It holds
  the renderer (`rendering/renderer.tsx`: WebGPU, WebGL 2 with `?gl=webgl2`, instance matrices as attributes so that one
  material is one program), the material library and the frame probe. `onDemand` draws only on a change (reduced motion).
- **Materials**, `rendering/materials/`: `looks.ts` is the table (colour, roughness, light per slot; plain numbers, also read by
  the asset sheets), `library.ts` makes one TSL material per slot. In a scene: `useMaterials().slots.<slot>`. The creature wears
  its own copy of the membrane (`CreatureModel.skin`), whose `color` is its colour; a glow is `glow.<slot>.value`, 0 to 1, set from a frame; `glow_danger` rests at 0. A level
  is shared by all that wear the slot; organisms and food light each instance on its own instead (pool-scene.md#organisms-and-food).
- **Camera**, `rendering/camera/`: `view.ts` holds the numbers (the span shown per layout, the zoom per size class, lag and
  lead), `CameraRig.tsx` follows a target read by reference and writes `focus`; it also sets the scene's fog by its distance.
- **Light**, `rendering/scene/Lights.tsx`: the key with shadows over what `focus` sees, the blue fill, four lamps always there.
- **Pixel ratio**, `rendering/quality/pixel-ratio.ts`: the device's, up to 2; a quarter less whenever 45 frames average under
  45 a second, never back up in the same visit.
- **Colours**: `rendering/palette.ts`, nowhere else.

**Leaving frees everything.** A canvas owns its geometries; `createRenderer` also disposes the textures its renderer uploaded,
because three keeps a listener per renderer on its shared lighting table. `pnpm e2e run` counts the canvases still alive after
seven visits, with React's hot reload off: in development that keeps every root by itself, a build does not.

`rendering/title/` is the title's stand-in pool on the same canvas (M4.C4 replaces it).

**The field**, `/?field` (development; `/?field=5`: seen by size class 5): 306 boxes and spheres in every slot, with a follower.
Change a material, a light or the camera there first; `pnpm e2e canvas --all` takes its pictures.

## Effects

`rendering/effects/` draws the Compendium's effects (compendium/effects.md) from `session.heard`, the events of the last `advance`.

- `cues.ts` turns an event into an effect, by kind only; `show.ts` holds the table (`EFFECTS`: seconds, priority), 24 places and how
  each looks; with all places taken the least important gives way, a warning never. A new effect: a line in `EFFECTS`, one in `DRAW`, its cue.
- `mutations.ts`: mutations; `veil.ts`: camouflage.
- `sprites.ts` and `Effects.tsx`: discs, streaks, rings and lanes in **one** instanced mesh, one draw call however many play. No `select` in
  its shader: what the branches share came out as 0 in one of them.
- `body.ts`: the creature swells 8 % past a new size and settles, flashes (a hit, a family's colour) and is squashed away from a hit.
- Reduced motion: nothing flies, swells or squashes; it fades in place; a warning's lane still fills.

`/?field&fx` (dev) plays them round the swimmer (`fx=a,b`: those only); `pnpm e2e effects` films them.

## The session

`src/game/session.ts` (no React, no three): one `Session` per visit owns the world, the time owed and the input log.

- `advance(seconds, aim)`, once a drawn frame, takes the 60 Hz steps owed, at most 5 (`MAX_CATCH_UP`), and drops the rest. Then
  `view` holds the creature between the last two steps: read it by reference, never `world.creature`'s place, for a picture.
- `pause()` and `resume()` let the input go; the pause is no time of the run. `RunScreen` calls them for a hidden tab, the pause
  button and Escape; a tab that comes back does not end the player's own pause.
- An open offer stops the steps: `choosing` is true until `choose(card)` picks one, which the next step takes as its frame's
  `choose`; the log holds no frame of the wait, and the input is let go when it opens. `subscribe` tells when an offer opens or
  closes. `pace` (1 to 0) is how fast all that keeps its own time is drawn: 0 while paused, slowing to 0 over `SLOW_SECONDS`
  (0.3 s, `--eb-slow`) while an offer waits.
- `organismAt(who, out)` is an organism between the last two steps, like `view` (`share`: how far, 0 to 1).
- `rate`, `pace` and `nudge()` are for the dev panel (testing.md#the-dev-panel); whatever moves in the picture alone counts its time by `pace`, 0 while paused.
- `quit()` gives the run up in one frame with `BUTTON.quit`, taken and logged at once, also while paused or choosing.
  `subscribe` also tells when the run ends. A `RunTally` takes every step; `summary()` is its `RunSummary`.
- `log()` is what game-core's `run` replays; `projection()` is the plain data of the dev handle.

`RunScreen.tsx` stacks canvas, `PlayArea` and HUD; `RunScene.tsx` starts stepping once the pool kit, the creature's model and the pool's life are loaded: nothing bites unseen; its `Drive` mounted
before all that reads the view. `aim.ts` finds the place under a pointer through the camera, at the height of the creature's
middle. `samples.ts` names the fixed maps (`first_pool`), with the biome's organisms; `seedOf(search, run)` is `?seed` (or 1) for a visit's
first run and one more for each run after it.

**Title, run, result.** The flow store (`app/flow.ts`) counts the runs of a visit (`runs`, the run screen's key: a new run is a new
session) and keeps the last `RunResult`. Title's Play and the result's Play again call `play()`; the pause menu's Restart quits the
run and calls it too; Quit the run is `session.quit()`. An ended run stays `END_SHOWN_MS` (1.6 s; a quit none), then
`game/result.ts` turns the summary into the `RunResult` (names as text keys) and `finish` shows `ui/screens/Result.tsx`: the
outcome, time, size class and the mutations taken; Play again has the focus, Escape goes to the title. M4.C1 makes it the full results.

**The mutation choice**, `src/ui/choice/MutationChoice.tsx` (docs/game/13-ui-ux.md#the-mutation-choice), over the pool and under
the HUD, gone while paused: the pool dims (`--eb-scrim`), the cards rise; a tap or click selects, a second one on the same card or
the Evolve button takes it; 1, 2, 3 select and Enter takes. A hint by the device used last. Upright phone: one card a row in the lower
half; the other layouts side by side. Each card says what it changes in one line (`choice/change.ts`: its rank's first effect by
kind, the rank before it on a rank up, `Speed +12% → +20%`; upright, between the icon and the rarity, so the card grows no taller)
and the synergies it would open (`newlyOn`, never a `hidden` one). On a window under 700 px high (a container query) the upright
title steps aside for the cards, kept for screen readers. It only calls `session.choose`. Not yet: the preview of the part on the card (M4.C5).

## The HUD

`src/ui/hud/` (docs/game/13-ui-ux.md#the-hud). React never reads the world:

- `projection.ts`: `hudOf(world, sight)` is what the HUD shows as rounded plain data; `edge.ts` puts an arrow on the edge of a box.
- `feed.ts`: `HudDrive` (in the canvas, after the camera) ticks the `HudFeed` every frame; it writes its store at most ten times a
  second and keeps every part that did not change, so only the pieces whose numbers changed render. `window.__game.renders()` counts them.
- `Hud.tsx`: the bar, the arrows, the paused panel. The arrows keep to `.eb-hud-edge`, a box that only the CSS places (under the bar, in the
  safe area, above the thumb's 40 % in `column`); the HUD measures it into `feed.edge`.
- An arrow is for whatever hunts the player's creature from out of view (amber, an eye), and turns to danger once it attacks (red, a warning
  sign, pulsing): a lunge is so short that its warning alone is nearly always in view.
- A synergy that turns on (`creature.synergies` grows; a hidden one too, it is the moment it is found): its name under the bar for
  three seconds, read out once, moving nothing.

## What a frame costs

`?perf` writes it over the canvas in any build; `window.__game.renderer()` has the same numbers. The budget is
`DRAW_BUDGET` (`rendering/probe/probe-store.ts`): 150 draw calls, the shadow pass included.

| 2026-12-23, the field, no frame cap | Draws | Frame time |
| ----------------------------------- | ----- | ---------- |
| Desktop (Radeon RX 580), 390 × 844 at ×2 and 1440 × 900 | 73 | 1.2–1.4 ms, WebGPU and WebGL 2 alike |
| The first pool, the same windows: 208k triangles | 26 | 1.3–1.5 ms, WebGPU and WebGL 2 alike |
| The first pool with its life (15 organisms, 31 food, the node), 390 × 844 at ×2 | 97 | holds the display's 75 Hz, as without it; WebGL 2 the same |
| The creature, 2026-12-23 (`window.__game.creature()`): the Blob alone, and with each part | 7; pores +2, tail +3, plates +3: 15 with all three | |
| The first pool swum start to goal after M1.C4, 9 runs, processor 70–90 % busy, headless | 97–103 | median 13.3 ms (the 75 Hz screen); 99 % within 13.6 ms in 7 runs, within 27 and 53 ms in two at 390 × 844; longest 27–440 ms |
| The same with no frame cap | 97 | median 7.8 ms (390 × 844), 9.6 (WebGL 2), 8.3 (1440 × 900) |
| The reference phone | | not measured yet (M0.G1, M1.G1) |

## The dev handle

Development builds set `window.__game` (`main.tsx`): the platform, the flow store, the renderer's state, the
run's `world()` and its `log()`, `effects()`, `creature()` (testing.md#the-dev-handle).

## Ports

`vite.config.ts`: client `5490 + 10 × DEV_SLOT` (`CLIENT_PORT` overrides); e2e uses `5495 + 10 × DEV_SLOT`.
