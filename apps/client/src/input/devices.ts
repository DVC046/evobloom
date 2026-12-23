// The devices: DOM events of the play area and the window into the InputState. The play area is a layer
// under the HUD, never its parent, so a tap on a button cannot move the creature.
import type { Device, InputState } from './state';

/** What a visitor most likely plays with, until a device is used. */
export function likelyDevice(): Device {
  return globalThis.matchMedia?.('(pointer: coarse)').matches ? 'touch' : 'keys';
}

/** A pen steers as a thumb does. */
const deviceOf = (e: PointerEvent) => (e.pointerType === 'mouse' ? 'mouse' : 'touch');

/** Typing a name is not swimming. */
function isTyping(target: EventTarget | null): boolean {
  const el = target as Partial<HTMLElement> | null;
  return el?.isContentEditable === true || /^(INPUT|TEXTAREA|SELECT)$/.test(el?.tagName ?? '');
}

/** Connects the devices; the returned function lets everything go and disconnects them. */
export function connectDevices(
  input: InputState,
  area: HTMLElement,
  win: Window = window,
  doc: Document = document,
): () => void {
  const off = new AbortController();
  const { signal } = off;
  const release = () => input.release();

  area.addEventListener(
    'pointerdown',
    (e) => {
      if (e.button !== 0 || !input.point(e.pointerId, deviceOf(e), e.clientX, e.clientY)) return;
      // The drag goes on outside the area and over the HUD. A pointer already gone cannot be captured.
      try {
        area.setPointerCapture(e.pointerId);
      } catch {
        input.lift(e.pointerId);
      }
    },
    { signal },
  );
  area.addEventListener(
    'pointermove',
    (e) => {
      // The left button came up while another stayed down: browsers send a move, no pointerup.
      if (e.pointerType === 'mouse' && (e.buttons & 1) === 0) input.lift(e.pointerId);
      else input.drag(e.pointerId, e.clientX, e.clientY);
    },
    { signal },
  );
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'] as const)
    area.addEventListener(type, (e) => input.lift(e.pointerId), { signal });

  // Browser gestures over the pool: `touch-action: none` (input.css) stops scroll, pinch and
  // pull-to-refresh; these stop the long-press menu, the wheel and a trackpad's or Safari's zoom.
  for (const type of ['contextmenu', 'wheel', 'gesturestart'])
    area.addEventListener(type, (e) => e.preventDefault(), { signal, passive: false });

  win.addEventListener('pointerdown', (e) => input.use(deviceOf(e)), { signal, capture: true });
  win.addEventListener(
    'keydown',
    (e) => {
      // A browser's shortcut; macOS also sends no keyup for keys held with Command.
      if (e.ctrlKey || e.metaKey || e.altKey) release();
      else if (!isTyping(e.target) && input.press(e.code, e.repeat)) e.preventDefault();
    },
    { signal },
  );
  win.addEventListener('keyup', (e) => input.unpress(e.code), { signal });
  win.addEventListener('blur', release, { signal });
  win.addEventListener('pagehide', release, { signal });
  doc.addEventListener('visibilitychange', () => doc.hidden && release(), { signal });

  return () => {
    off.abort();
    release();
  };
}
