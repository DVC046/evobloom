# HUD

The interface over a running pool; the shell and the session it stands on: client.md.

## The HUD

`src/ui/hud/` (docs/game/13-ui-ux.md#the-hud). React never reads the world:

- `projection.ts`: `hudOf(world, sight)` is what the HUD shows as rounded plain data; `edge.ts` puts an arrow on the edge of a box.
- `feed.ts`: `HudDrive` (in the canvas, after the camera) ticks the `HudFeed` every frame; it writes its store at most ten times a
  second and keeps every part that did not change, so only the pieces whose numbers changed render. `window.__game.renders()` counts them.
- `Hud.tsx`: the bar, the arrows, the paused panel. The arrows keep to `.eb-hud-edge`, a box that only the CSS places (under the bar, in the
  safe area, above the thumb's 40 % in `column`); the HUD measures it into `feed.edge`.
- An arrow is for whatever hunts the player's creature from out of view (amber, an eye), and turns to danger once it attacks (red, a warning
  sign, pulsing): a lunge is so short that its warning alone is nearly always in view.
- The compass (`compassOf`), one arrow at most: to the goal in its step; before it to the nearest food the creature may eat, in a
  straight line and only while none is in the window. An open chevron without a ring (pale for food, green for the goal), under the threats.
- A synergy turned on (hidden ones too): its name under the bar for 3 s.
- The event of the pool (`eventOf`, from `world.director.now`, never the heard events, so a replay that jumps shows it right): a banner
  under the bar, above a synergy's line, edged in its kind's colour (bloom life, surge energy, migration warning) with the kind's icon. While it
  warns: its name, `in N s` to its beginning and its hint; begun, a slim pill with `N s left`. Read out as it warns and as it begins, not
  every second. A migration also has an arrow (`eventArrowOf`, a hunter's ringed arrow in amber that does not pulse): to where it enters
  while it warns, then to the nearest predator it brought, while none is in view.
  No banner while an offer is open: it would lie over a card.
- The first session's line and what it lights up: lessons.md#on-screen.
- A rare find (`find.ts`: an organism or food `fx_discovery` marks; a hidden synergy has its line): its name over its place for 2.5 s of the
  run's time, whole in the window.
- `sounds.ts`: `EVENT_SOUNDS` names the event's moments for the audio (`sfx_event`, the horn, as it warns, `sfx_event_begin`, `sfx_event_end`);
  `eventSoundOf(heard, content.events)` gives the sound, the event's kind and its place. The audio plays them (audio.md).
