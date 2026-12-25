# Settings

`apps/client/src/settings/settings.ts`: a zustand store over the profile's settings, `updateSettings(patch)`. The host keeps them (host.md);
the schema is `Settings` in `packages/shared/src/schemas/profile.ts`, each field with its fallback. The screen
(`ui/screens/Settings.tsx`) is in groups; a new setting is a field, a control in its group and its texts.

| Setting | What reads it |
| ------- | ------------- |
| `music`, `effects` (percent), `muted` | the mix, at once (audio.md#the-mix) |
| `quality`: `auto`, `high`, `low` | `GameCanvas`: the pixel ratio at once; `low` has no shadows, from the next canvas on |
| `motion`: `device`, `reduced` | `settings/motion.ts` |
| `textSize`: `normal`, `large`, `largest` | `data-text` on the root: 100, 115 or 130 % of every `rem` |
| `patterns` | nothing yet: M5.B3 |
| `language` | i18n.md |

**Reduced motion** is asked in `settings/motion.ts` alone, which joins the setting and the device: `useReducedMotion()` in
React, `reducedMotion()` elsewhere, `data-motion="reduced"` on the root for CSS. Never `matchMedia`.
