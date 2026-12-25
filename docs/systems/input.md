# Input

`apps/client/src/input/`: devices → `InputState` → one `InputFrame` per step (ADR 0004). What the player's hands do:
docs/game/14-controls.md. What a frame holds: simulation.md#input.

| File | Holds |
| ---- | ----- |
| `controls.ts` | `CONTROLS`, the one table of the feel (dead zones, full reach), the keys by `event.code`, the arithmetic to a move no longer than 1 |
| `state.ts` | `InputState`: what is held down now, the device used last, `takeFrame(aim)` |
| `devices.ts` | `connectDevices(input, area)`: the DOM events; `likelyDevice()` before any was used |
| `PlayArea.tsx`, `input.css` | the layer that takes thumb and mouse, and the stick drawn on it |
| `InputBench.tsx` | the bench, `/?input` (development) |

## Using it

```tsx
const input = new InputState(likelyDevice());   // one per session
<GameCanvas … /> <PlayArea input={input} /> <Hud />   // siblings in this order
step(world, input.takeFrame(aim));               // once a step, never more
```

- `PlayArea` lies over the canvas and under the HUD, as its sibling: a tap on a button never reaches it.
- `aim(clientX, clientY)` says where a place in the window lies from the creature, in world units (x east, y south), or null.
  It is asked at every step, because the creature moves under a resting cursor. The session answers it from its camera.
- `input.release()` lets everything go: call it when the run pauses, resumes or ends.
- `input.subscribe` tells of a new device (the hints) or a moved pointer (the stick), never of keys.

## The devices

- **Touch, the stick** (`touchMode: 'stick'`): it appears where the thumb lands and stays there; strength rises from the dead
  zone to full reach. **Follow** (`touchMode: 'follow'`): the creature swims to where the finger is held, slower when near.
  **Fixed** (`touchMode: 'fixed'`): the stick stands in a lower corner (its dock, placed by CSS clear of the safe area; the left one
  when left-handed) and is on show while touch is the device; a thumb landing anywhere steers from its middle (`InputState.anchor`).
  The settings choose (`touch`, `stickSize`, `leftHanded`): `PlayArea` hands them to `input.configure(mode, scale)`;
  `STICK_SCALE` sizes the full reach and the stick drawn. A pen is a thumb.
- **Mouse:** the left button held steers as follow does. **Keys:** opposite keys cancel; a browser's shortcut
  (Ctrl, Command, Alt) lets all keys go; typing in a field is left alone.
- **One pointer steers:** a second finger is ignored. With keys and a pointer held, the one used last steers; when the keys come
  up the pointer has it again.
- **Pause** is Escape as a button of the frame; a tap shorter than a step still reaches one frame. The cards' keys (1, 2, 3, Enter)
  belong to the mutation choice (M1), not here.
- **Lost focus** (blur, a hidden tab, leaving the page) and the play area's end release everything; a finger still down must land again.
- **Browser gestures** are off over the play area: `touch-action: none`, and the long-press menu, the wheel and Safari's pinch are
  refused.

## Tests

`input.test.ts` sends each device's events to bare event targets and compares frames. `pnpm e2e input` swims the bench's
marker with real touches, the mouse and keys; the marker's `data-x`, `data-y`, `data-frame` and `data-device` tell the rest.
The bench plays as the settings say, or as `/?input=follow` and `/?input=fixed` say. `pnpm e2e controls` chooses each touch mode in
Settings and swims the bench with it, the fixed stick in a run too.
