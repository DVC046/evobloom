# Lane C · Client and feel

What the player touches: the canvas and camera, input, the session, the creature on screen, the HUD, the mutation choice,
every screen, audio playback, and how it all feels in the hand.

**Owns:** `apps/client/src/**` except lane B's `rendering/effects` and `rendering/pool` and lane D's `platform/`,
`packages/game-data/locales/en/ui.json`, `packages/i18n/**`. **Shared hubs** (additive edits, fresh read first):
`game/session.ts`, `app/flow.ts` (one line per screen), `ui/kit/kit.tsx` and `kit.css` (a new piece at the end), the locale
files (your own block of keys).

**Two screens, one game.** Design the upright phone first (390 × 844, still whole at 360 × 640), then sideways, tablet and
desktop: each gets its own arrangement, not a stretched one (ADR 0008). One thumb plays (ADR 0010); the creature is never
under the finger. Then the desktop with the same care: keys on everything, the mouse as a steering hand.

**Golden rules that bite here:** the interface reads, the simulation decides; one input boundary; no React state per frame
(refs and the projection); texts by key, colours by token, pieces from the kit; reduced motion and 44 px targets are part of
"done", not a later pass.

**Feel:** answer a touch in the next frame; everything else may be animated. Softness is drawn, never simulated (ADR 0016):
squash on a bite does not change the step. Values in one table, tuned on a real phone.

**Models to look at** (read, never edit): `underkeep/apps/client` (session, camera, input, HUD projection), `verdant_crown/apps/client`
for touch, screen classes and audio by recipe.

**Verify:** the spec on the phone project while building, `--all` when input or layout changed, `?gallery`, `?lang=qps`, and
the screenshots with your own eyes. Drive by touch in the browser's device view at least once per card.

**Docs you keep:** `docs/systems/client.md`, `hud.md`, `menus.md`, `pool-scene.md`, `audio.md`, `input.md`; docs/game/13-ui-ux.md and 14-controls.md when a rule
changes; docs/project/playable.md when a player can do something new.

**Talks to:** A for events and the projection · B for materials, effects and the creature's parts · D for the host's ops.
