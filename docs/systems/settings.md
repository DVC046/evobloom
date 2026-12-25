# Settings

`apps/client/src/settings/settings.ts`: a zustand store over the profile's settings, `updateSettings(patch)`. The host keeps them (host.md);
the schema is `Settings` in `packages/shared/src/schemas/profile.ts`, each field with its fallback. The screen
(`ui/screens/Settings.tsx`) is in groups: sound, picture, text, controls, the profile; a new setting is a field, a control in its group and its
texts. The pause menu opens the same screen over the paused run (`inRun`: no profile's file there); Back or Escape returns to the menu
and the run goes on from Resume.

| Setting | What reads it |
| ------- | ------------- |
| `music`, `effects` (percent), `muted` | the mix, at once (audio.md#the-mix) |
| `quality`: `auto`, `high`, `low` | `GameCanvas`: the pixel ratio at once; `low` has no shadows, from the next canvas on |
| `motion`: `device`, `reduced` | `settings/motion.ts` |
| `textSize`: `normal`, `large`, `largest` | `data-text` on the root: 100, 115 or 130 % of every `rem` |
| `patterns` | the effects: a mark of its own on every danger and coming event |
| `language` | i18n.md |
| `touch`: `stick`, `follow`, `fixed`; `stickSize`: `small`, `normal`, `large`; `leftHanded` | `PlayArea`, at once (input.md#the-devices) |
| `metrics` | `platform/metrics.ts`: playtest metrics sent while on (metrics.md); its group shows only where the build has a collector |
| `vibration` | `platform/vibration.ts`, from `RunAudio`'s frame: a buzz when the creature is hurt, a longer one when a mutation grows; silent where the browser has none |

**The profile's file** (the Profile group, from the title only): Save writes `evobloom-profile-<day>.json` to the downloads
(`platform/files.ts`); Load reads a file the player picks, asks to confirm, and replaces the whole profile (host.md#export-and-import).
Each refusal has its text (`ui.settings.refused.*`); a loaded profile's settings and language take over at once.

**Reduced motion** is asked in `settings/motion.ts` alone, which joins the setting and the device: `useReducedMotion()` in
React, `reducedMotion()` elsewhere, `data-motion="reduced"` on the root for CSS. Never `matchMedia`.

**Patterns** (what hurts is drawn over all and has a dark rim, with or without them): `Effects.tsx` hands the setting to `Sprites.patterns` each frame; `PATTERN` (`rendering/effects/sprites.ts`) has one mark a danger or
event kind, drawn by the effects' one shader. A new danger or event kind takes a new mark. `pnpm e2e effects -g "three dangers"` takes
the pictures, in grey too.
