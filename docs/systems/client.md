# Client

`apps/client`: Vite, React, zustand; three.js through React Three Fiber in a lazy chunk
(docs/architecture/technical-design.md#client). Today it is the adaptive shell: the title with its pool, Settings, the
development gallery, and the game canvas with its materials, light and camera. Input: input.md. The session arrives with M0.C3.

## The shell

`src/app/App.tsx`: `I18nProvider` → `main.eb-app` (the whole window, `data-screen`, `data-class`, `data-layout`) → the
screen. The page never scrolls; a screen that needs it scrolls inside.

`src/app/flow.ts`: the flow store (`screen`, `go`). Screens: `title`, `settings`, `gallery`, `field` and `input` (development: `/?gallery`, `/?field`, `/?input`). One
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

`src/settings/settings.ts`: one versioned document per device (`eb.settings` in localStorage through the guarded
`platform/storage.ts`), a zustand store, `updateSettings(patch)`, `sanitize` for anything read back. Today: `language`.
Progress never lives here: it goes through the host seam (M0.D1), which takes the settings over too.

## Platform

`src/platform/`: `platform.ts` (web, android, ios, desktop: Capacitor and `window.evobloomDesktop` are detected by their
globals), `storage.ts`. No other code asks where it runs (ADR 0009).

## Rendering

- **The canvas**, `src/game/GameCanvas.tsx`: the root of the lazy three.js chunk, for the title and the game alike. It holds
  the renderer (`rendering/renderer.tsx`: WebGPU, WebGL 2 with `?gl=webgl2`, instance matrices as attributes so that one
  material is one program), the material library and the frame probe. `onDemand` draws only on a change (reduced motion).
- **Materials**, `rendering/materials/`: `looks.ts` is the table (colour, roughness, light per slot; plain numbers, also read by
  the asset sheets), `library.ts` makes one TSL material per slot. In a scene: `useMaterials().slots.<slot>`. The creature's
  colour is `slots.membrane.color`; a glow is `glow.<slot>.value`, 0 to 1, set from a frame; `glow_danger` rests at 0. A level
  is shared by all that wear the slot.
- **Camera**, `rendering/camera/`: `view.ts` holds the numbers (the span shown per layout, the zoom per size class, lag and
  lead), `CameraRig.tsx` follows a target read by reference and writes `focus`; it also sets the scene's fog by its distance.
- **Light**, `rendering/scene/Lights.tsx`: the key with shadows over what `focus` sees, the blue fill, four lamps always there.
- **Pixel ratio**, `rendering/quality/pixel-ratio.ts`: the device's, up to 2; a quarter less whenever 45 frames average under
  45 a second, never back up in the same visit.
- **Colours**: `rendering/palette.ts`, nowhere else.

`rendering/title/` is the title's stand-in pool on the same canvas (M4.C4 replaces it).

**The field**, `/?field` (development; `/?field=5`: seen by size class 5): 306 boxes and spheres in every slot, with a follower.
Change a material, a light or the camera there first; `pnpm e2e canvas --all` takes its pictures.

## What a frame costs

`?perf` writes it over the canvas in any build; `window.__game.renderer()` has the same numbers. The budget is
`DRAW_BUDGET` (`rendering/probe/probe-store.ts`): 150 draw calls, the shadow pass included.

| 2026-12-23, the field, no frame cap | Draws | Frame time |
| ----------------------------------- | ----- | ---------- |
| Desktop (Radeon RX 580), 390 × 844 at ×2 and 1440 × 900 | 73 | 1.2–1.4 ms, WebGPU and WebGL 2 alike |
| The reference phone | | not measured yet (M0.G1) |

## The dev handle

Development builds set `window.__game` (`main.tsx`): the platform, the flow store and the renderer's state. The e2e
GameDriver reads it; it grows with the session (testing.md#the-dev-handle).

## Ports

`vite.config.ts`: client `5490 + 10 × DEV_SLOT` (`CLIENT_PORT` overrides); e2e uses `5495 + 10 × DEV_SLOT`.
