# 14 · Controls

**One thumb.** The whole game plays with one thumb on a phone held upright, and just as well with keys or a mouse on a
desktop. Every device feeds one boundary: input → InputState → one InputFrame per step (ADR 0004).

## Touch

- **The floating stick:** touch anywhere in the play area; a stick appears under the thumb. Drag to swim that way; how far
  the thumb moves from where it touched sets the speed (full speed at 48 px; a 6 px dead zone). Lift to coast to rest.
- **Follow the finger** (a setting): the creature swims towards where the thumb is held, at full speed beyond 1.5 u.
- **Fixed stick** (a setting): the stick stays at a set place in the lower right corner, for players who prefer it; a thumb
  anywhere steers from its middle. Left-handed puts it in the lower left.
- **Stick size** (a setting): small, normal or large; full speed at 36, 48 or 65 px.
- **Vibration** (a setting, on): a short buzz when hurt, a longer one when a mutation grows, where the device can.
- Taps on HUD buttons never move the creature. Browser gestures (scroll, zoom, pull-to-refresh) are off over the pool.

## Keyboard

- WASD or arrows to swim (eight directions; by `event.code`, so any layout works).
- 1, 2, 3 to select a mutation card, Enter to confirm, R to draw them again (Second Look); Escape to pause and to go back; Space to resume.

## Mouse

- Hold the left button to swim towards the cursor; release to coast.
- Click a mutation card to select, again to confirm.

## Rules

- The device used last decides the hints shown (a stick or keys).
- A lost focus (tab change, a call) releases everything and pauses the run.
- No ability buttons in the MVP: mutations act by themselves (ADR 0013). An optional one-button active ability may come
  after the MVP; it must never be necessary.
- A gamepad comes with the desktop shell (M7) through the same boundary.
