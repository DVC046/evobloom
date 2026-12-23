# Client

`apps/client`: Vite, React, zustand; three.js through React Three Fiber in a lazy chunk
(docs/architecture/technical-design.md#client). Today it is the adaptive shell: the title with its pool, Settings, the
development gallery, the game canvas with its materials, light and camera, and a run on a sample pool. Input: input.md.

## The shell

`src/app/App.tsx`: `I18nProvider` → `main.eb-app` (the whole window, `data-screen`, `data-class`, `data-layout`) → the
screen. The page never scrolls; a screen that needs it scrolls inside.

`src/app/flow.ts`: the flow store (`screen`, `go`). Screens: `title`, `settings`, `run` (until M1.C4 only by `/?play=<sample>`, development), `gallery`, `field` and `input` (development: `/?gallery`, `/?field`, `/?input`). One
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
  rank). Pieces take translated strings; they hold no text and no state of the game.
- `icons.tsx`: line icons as inline SVG (docs/game/compendium/ui-and-audio.md#icons).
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
  is shared by all that wear the slot; organisms and food light each instance on its own instead ([below](#organisms-and-food)).
- **Camera**, `rendering/camera/`: `view.ts` holds the numbers (the span shown per layout, the zoom per size class, lag and
  lead), `CameraRig.tsx` follows a target read by reference and writes `focus`; it also sets the scene's fog by its distance.
- **Light**, `rendering/scene/Lights.tsx`: the key with shadows over what `focus` sees, the blue fill, four lamps always there.
- **Pixel ratio**, `rendering/quality/pixel-ratio.ts`: the device's, up to 2; a quarter less whenever 45 frames average under
  45 a second, never back up in the same visit.
- **Colours**: `rendering/palette.ts`, nowhere else.

`rendering/title/` is the title's stand-in pool on the same canvas (M4.C4 replaces it).

**The field**, `/?field` (development; `/?field=5`: seen by size class 5): 306 boxes and spheres in every slot, with a follower.
Change a material, a light or the camera there first; `pnpm e2e canvas --all` takes its pictures.

## Effects

`rendering/effects/` draws the Compendium's effects (compendium/effects.md) from `session.heard`, the events of the last `advance`.

- `cues.ts` turns an event into an effect, by kind only; `show.ts` holds the table (`EFFECTS`: seconds, priority), 24 places and how
  each looks; with all places taken the least important gives way, a warning never. A new effect: a line in `EFFECTS`, one in `DRAW`, its cue.
- `sprites.ts` and `Effects.tsx`: discs, streaks, rings and lanes in **one** instanced mesh, one draw call however many play. No `select` in
  its shader: what the branches share came out as 0 in one of them.
- `body.ts`: the creature swells 8 % past a new size and settles, flashes (a hit, a family's colour) and is squashed away from a hit.
- Reduced motion: nothing flies, swells or squashes; it fades in its place. A warning's lane fills all the same.

`/?field&fx` (development) plays all of them round the swimmer; `pnpm e2e effects` films a run that shows each.

## The session

`src/game/session.ts` (no React, no three): one `Session` per visit owns the world, the time owed and the input log.

- `advance(seconds, aim)`, once a drawn frame, takes the 60 Hz steps owed, at most 5 (`MAX_CATCH_UP`), and drops the rest. Then
  `view` holds the creature between the last two steps: read it by reference, never `world.creature`'s place, for a picture.
- `pause()` and `resume()` let the input go; the pause is no time of the run. `RunScreen` calls them for a hidden tab, the pause
  button and Escape; a tab that comes back does not end the player's own pause.
- `organismAt(who, out)` is an organism between the last two steps, like `view` (`share`: how far, 0 to 1).
- `log()` is what game-core's `run` replays; `projection()` is the plain data of the dev handle.

`RunScreen.tsx` stacks canvas, `PlayArea` and HUD; `RunScene.tsx` starts stepping once the pool kit, the creature's model and the pool's life are loaded: nothing bites unseen; its `Drive` mounted
before all that reads the view. `aim.ts` finds the place under a pointer through the camera, at the height of the creature's
middle. `samples.ts` names the fixed maps (`first_pool`), with the biome's organisms.

## The HUD

`src/ui/hud/` (docs/game/13-ui-ux.md#the-hud). React never reads the world:

- `projection.ts`: `hudOf(world, sight)` is what the HUD shows as rounded plain data; `edge.ts` puts an arrow on the edge of a box.
- `feed.ts`: `HudDrive` (in the canvas, after the camera) ticks the `HudFeed` every frame; it writes its store at most ten times a
  second and keeps every part that did not change, so only the pieces whose numbers changed render. `window.__game.renders()` counts them.
- `Hud.tsx`: the bar, the arrows, the paused panel. The arrows keep to `.eb-hud-edge`, a box that only the CSS places (under the bar, in the
  safe area, above the thumb's 40 % in `column`); the HUD measures it into `feed.edge`.
- An arrow is for whatever hunts the player's creature from out of view (amber, an eye), and turns to danger once it attacks (red, a warning
  sign, pulsing): a lunge is so short that its warning alone is nearly always in view.

## The creature and the pool

**The creature**, `src/game/creature/` (ADR 0016): drawn only, it reads `view` and never writes to the world.

- `feel.ts`: `FEEL` is the one table to tune (turn, stretch, lean, breath, stroke, blend); `feelStep` moves the numbers once a
  frame, the same at any frame rate; `shapeOf` keeps the volume. Reduced motion only turns and fades between clips.
- `model.ts` loads the body's `asset`, dresses its nodes in the material slots and poses the clips. `stateOf` picks the clip:
  `idle`, `swim`, `dissolve` when the run ended `died`. `startAct` plays `feed`, `hurt` or `evolve` once.

**The pool**, `src/rendering/pool/`: `layout.ts` places the kit's pieces on a `PoolMap` as plain data (the same map always looks the
same; fronds never on a marked cell; `RIM` rows of rock round the map, plain slabs behind), `kit.ts` loads its models
(`rendering/models.ts`: any glb by the manifest, freed with its canvas), `Pool.tsx` draws one instanced mesh per look and slot.

## Organisms and food

`src/game/organisms/` and `src/game/food/` draw what lives and grows in the pool, read from the world by reference once a frame.

- `life.ts`: `useLife(world)` loads one **herd** per organism kind and per resource, sized to how many the world holds, and the
  Genesis Node on the map's goal (`GOAL_ASSET`). A model not made yet is a placeholder: a low ball in `flesh`.
- `herd.ts`: one instanced mesh per node and slot of a model, so draw calls grow with the kinds, never the numbers. The glb stays a
  template: posed for each instance by its clips and motions, each mesh's place written into the instance. Eyes and lights cast no shadow.
- `glow.ts`: the glow slots again, lit by the instance's own `instanceGlow` attribute instead of the library's one level per slot:
  one hunter's warning lights that hunter only. `flash.ts` does the same for a hit: the body turns to the danger colour by its own
  `instanceFlash` and fades over `BODY.hurt.flash`, like the creature's.
- `states.ts` picks the clip by the world's state, by the contract's names, never by id: `swim` (or `drift`) at ease; `warn` stretched
  to the data's `warn` steps, its `glow_danger` from 0.45 to full; `lunge` by how far along its reach; `bite` over `BITE_STEPS`; the danger
  dark again over `COOL_SECONDS`; `stunned`; the dead `dissolve`, then go. Loops last `LOOP_SECONDS`; reduced motion holds them, never a warning.
- Food: a bite plays `bitten` and hides its share of the model's nodes (the algae's fronds, in order); eaten food keeps its stump, or
  is gone until it grows back when it has no nodes.
- The Genesis Node (`GenesisNode.tsx`): `dormant`; `waking` by the hold's share once the last step comes up, eased, closing when the
  creature leaves the light; `awake` once the run is won. `cutaway.ts` leaves out what of it stands between the camera and the
  creature, in a circle a little wider than its body, whatever the model or its pose.

`pnpm e2e life` shoots the pool with its life (`e2e-life-start`), a predator halfway through its warning (`e2e-life-warning`), the creature
behind the closed node (`e2e-life-node`) and a film of a bitten hunter (`e2e-life-hurt`).

**Leaving frees everything.** A canvas owns its geometries; `createRenderer` also disposes the textures its renderer uploaded,
because three keeps a listener per renderer on its shared lighting table. `pnpm e2e run` counts the canvases still alive after
seven visits, with React's hot reload off: in development that keeps every root by itself, a build does not.

## What a frame costs

`?perf` writes it over the canvas in any build; `window.__game.renderer()` has the same numbers. The budget is
`DRAW_BUDGET` (`rendering/probe/probe-store.ts`): 150 draw calls, the shadow pass included.

| 2026-12-23, the field, no frame cap | Draws | Frame time |
| ----------------------------------- | ----- | ---------- |
| Desktop (Radeon RX 580), 390 × 844 at ×2 and 1440 × 900 | 73 | 1.2–1.4 ms, WebGPU and WebGL 2 alike |
| The first pool, the same windows: 208k triangles | 26 | 1.3–1.5 ms, WebGPU and WebGL 2 alike |
| The first pool with its life (15 organisms, 31 food, the node), 390 × 844 at ×2 | 97 | holds the display's 75 Hz, as without it; WebGL 2 the same |
| The reference phone | | not measured yet (M0.G1, M1.G1) |

## The dev handle

Development builds set `window.__game` (`main.tsx`): the platform, the flow store, the renderer's state, the
run's `world()` and its `log()`, `effects()` (testing.md#the-dev-handle).

## Ports

`vite.config.ts`: client `5490 + 10 × DEV_SLOT` (`CLIENT_PORT` overrides); e2e uses `5495 + 10 × DEV_SLOT`.
