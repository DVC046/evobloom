// Every device through its real events to the frames a step gets. Node has EventTarget but no DOM: the
// play area, the window and the document are bare targets, the events carry the fields the devices read.
import { BUTTON, isInputFrame, NEUTRAL_FRAME } from '@eb/game-core';
import { beforeEach, describe, expect, it } from 'vitest';
import { connectDevices } from './devices';
import { type Aim, InputState } from './state';

class Area extends EventTarget {
  readonly captured: number[] = [];
  setPointerCapture(id: number) {
    this.captured.push(id);
  }
}
class Doc extends EventTarget {
  hidden = false;
}

const EAST = { x: 127, y: 0, buttons: 0 };
const NORTH_WEST = { x: -90, y: -90, buttons: 0 };
/** The creature stands at (200, 400) in the window; 40 pixels are a unit. */
const aim: Aim = (x, y) => ({ x: (x - 200) / 40, y: (y - 400) / 40 });

let input: InputState;
let area: Area;
let win: EventTarget;
let doc: Doc;
let disconnect: () => void;

beforeEach(() => {
  input = new InputState('touch');
  area = new Area();
  win = new EventTarget();
  doc = new Doc();
  disconnect = connectDevices(
    input,
    area as unknown as HTMLElement,
    win as unknown as Window,
    doc as unknown as Document,
  );
});

function send(target: EventTarget, type: string, fields: object = {}): Event {
  const event = new Event(type, { cancelable: true });
  for (const [name, value] of Object.entries(fields)) Object.defineProperty(event, name, { value });
  target.dispatchEvent(event);
  return event;
}
/** A pointer event on the area; its press passes the window first, as in a page. */
function pointer(type: string, pointerType: string, x: number, y: number, more: object = {}) {
  const fields = { pointerId: 1, pointerType, clientX: x, clientY: y, button: 0, buttons: 1, ...more };
  if (type === 'pointerdown') send(win, type, fields);
  send(area, type, fields);
}
const key = (type: 'keydown' | 'keyup', code: string, more: object = {}) =>
  send(win, type, { code, repeat: false, ...more });
const frame = () => input.takeFrame(aim);

describe('every device gives the same frames', () => {
  const ways: Record<string, (dx: number, dy: number) => void> = {
    'the stick': (dx, dy) => {
      pointer('pointerdown', 'touch', 100, 700);
      pointer('pointermove', 'touch', 100 + dx * 60, 700 + dy * 60);
    },
    'a followed finger': (dx, dy) => {
      input.touchMode = 'follow';
      pointer('pointerdown', 'touch', 200 + dx * 100, 400 + dy * 100);
    },
    'the mouse': (dx, dy) => pointer('pointerdown', 'mouse', 200 + dx * 100, 400 + dy * 100),
    WASD: (dx, dy) => {
      if (dx) key('keydown', dx > 0 ? 'KeyD' : 'KeyA');
      if (dy) key('keydown', dy > 0 ? 'KeyS' : 'KeyW');
    },
    'the arrows': (dx, dy) => {
      if (dx) key('keydown', dx > 0 ? 'ArrowRight' : 'ArrowLeft');
      if (dy) key('keydown', dy > 0 ? 'ArrowDown' : 'ArrowUp');
    },
  };
  it.each(Object.entries(ways))('%s', (_, steer) => {
    expect(frame()).toEqual(NEUTRAL_FRAME);
    steer(1, 0);
    expect(frame()).toEqual(EAST);
    input.release();
    steer(-1, -1);
    expect(frame()).toEqual(NORTH_WEST);
    expect(isInputFrame(frame())).toBe(true);
    input.release();
    expect(frame()).toEqual(NEUTRAL_FRAME);
  });
});

describe('the thumb', () => {
  it('sets the speed by its distance: a 6 px dead zone, full at 48 px', () => {
    pointer('pointerdown', 'touch', 100, 700);
    expect(area.captured).toEqual([1]);
    const at = (dx: number) => {
      pointer('pointermove', 'touch', 100 + dx, 700);
      return frame().x;
    };
    expect([at(6), at(27), at(48), at(300)]).toEqual([0, 64, 127, 127]);
    pointer('pointerup', 'touch', 400, 700, { buttons: 0 });
    expect(frame()).toEqual(NEUTRAL_FRAME);
  });

  it('shows a stick where it landed, and none when the creature follows it', () => {
    pointer('pointerdown', 'touch', 100, 700);
    expect(input.stick?.from).toEqual({ x: 100, y: 700 });
    pointer('pointercancel', 'touch', 100, 700);
    expect(input.stick).toBeNull();
    input.touchMode = 'follow';
    pointer('pointerdown', 'touch', 100, 700);
    expect(input.stick).toBeNull();
  });

  it('steers the fixed stick from its corner, wherever it lands', () => {
    input.configure('fixed', 1);
    input.anchor = () => ({ x: 300, y: 760 });
    pointer('pointerdown', 'touch', 100, 700);
    expect(input.stick?.from).toEqual({ x: 300, y: 760 });
    pointer('pointermove', 'touch', 400, 760);
    expect(frame()).toEqual(EAST);
    pointer('pointerup', 'touch', 400, 760, { buttons: 0 });
    expect(input.stick).toBeNull();
  });

  it('needs the reach of its size for full speed', () => {
    input.configure('stick', 1.5);
    pointer('pointerdown', 'touch', 100, 700);
    pointer('pointermove', 'touch', 148, 700);
    expect(frame().x).toBeLessThan(127);
    pointer('pointermove', 'touch', 172, 700);
    expect(frame().x).toBe(127);
  });

  it('is one: a second finger neither steers nor stops the first', () => {
    pointer('pointerdown', 'touch', 100, 700);
    pointer('pointermove', 'touch', 160, 700);
    pointer('pointerdown', 'touch', 300, 300, { pointerId: 2 });
    pointer('pointermove', 'touch', 300, 200, { pointerId: 2 });
    pointer('pointerup', 'touch', 300, 200, { pointerId: 2 });
    expect(frame()).toEqual(EAST);
  });
});

describe('the mouse', () => {
  it('steers towards the cursor afresh each step, slower when near, still on the creature', () => {
    pointer('pointerdown', 'mouse', 260, 400);
    expect(frame()).toEqual(EAST);
    // The creature swam under the resting cursor.
    expect(input.takeFrame(() => ({ x: 0.96, y: 0 })).x).toBe(76);
    expect(input.takeFrame(() => ({ x: 0.1, y: 0 }))).toEqual(NEUTRAL_FRAME);
    expect(input.takeFrame(() => null)).toEqual(NEUTRAL_FRAME);
  });

  it('steers by the left button only, and lets go when that came up unseen', () => {
    pointer('pointerdown', 'mouse', 300, 400, { button: 2, buttons: 2 });
    expect(frame()).toEqual(NEUTRAL_FRAME);
    pointer('pointerdown', 'mouse', 300, 400);
    pointer('pointermove', 'mouse', 300, 400, { button: 0, buttons: 2 });
    expect(frame()).toEqual(NEUTRAL_FRAME);
  });
});

describe('the keys', () => {
  it('cancel when opposite, count once when doubled, and leave shortcuts and typing alone', () => {
    key('keydown', 'KeyD');
    key('keydown', 'ArrowRight');
    expect(frame()).toEqual(EAST);
    key('keydown', 'KeyA');
    expect(frame()).toEqual(NEUTRAL_FRAME);
    key('keyup', 'KeyA');
    key('keyup', 'KeyD');
    expect(frame()).toEqual(EAST);
    key('keydown', 'KeyS', { ctrlKey: true });
    expect(frame()).toEqual(NEUTRAL_FRAME);

    const field = Object.assign(new EventTarget(), { tagName: 'INPUT' });
    const typed = key('keydown', 'KeyD', { target: field });
    expect(typed.defaultPrevented).toBe(false);
    expect(frame()).toEqual(NEUTRAL_FRAME);
    expect(key('keydown', 'ArrowDown').defaultPrevented).toBe(true);
    expect(key('keydown', 'KeyQ').defaultPrevented).toBe(false);
  });

  it('pause: a tap between two steps reaches one frame, a repeat is no second press', () => {
    key('keydown', 'Escape');
    key('keyup', 'Escape');
    expect(frame().buttons).toBe(BUTTON.pause);
    expect(frame().buttons).toBe(0);
    key('keydown', 'Escape', { repeat: true });
    expect(frame().buttons).toBe(0);
  });
});

describe('the devices together', () => {
  it('know the one used last, on the HUD too, and tell who listens', () => {
    const seen: string[] = [];
    input.subscribe(() => seen.push(input.device));
    key('keydown', 'KeyW');
    key('keyup', 'KeyW');
    send(win, 'pointerdown', { pointerType: 'mouse' });
    send(win, 'pointerdown', { pointerType: 'pen' });
    expect(seen).toEqual(['keys', 'mouse', 'touch']);
    expect(frame()).toEqual(NEUTRAL_FRAME);
  });

  it('let the last one steer when two are held', () => {
    key('keydown', 'KeyD');
    pointer('pointerdown', 'mouse', 100, 300);
    key('keydown', 'KeyD', { repeat: true });
    expect(frame()).toEqual(NORTH_WEST);
    key('keydown', 'ArrowRight');
    expect(frame()).toEqual(EAST);
    key('keyup', 'KeyD');
    key('keyup', 'ArrowRight');
    expect(frame()).toEqual(NORTH_WEST);
  });

  const losses: Record<string, () => void> = {
    'the window loses focus': () => send(win, 'blur'),
    'the page is left': () => send(win, 'pagehide'),
    'the tab is hidden': () => {
      doc.hidden = true;
      send(doc, 'visibilitychange');
    },
    'the play area goes': () => disconnect(),
  };
  it.each(Object.entries(losses))('let everything go when %s', (_, lose) => {
    key('keydown', 'KeyD');
    key('keydown', 'Escape');
    pointer('pointerdown', 'touch', 100, 700);
    pointer('pointermove', 'touch', 160, 700);
    lose();
    expect(input.held).toBeNull();
    expect(frame()).toEqual(NEUTRAL_FRAME);
    // The finger is still down: it must land again to steer.
    pointer('pointermove', 'touch', 170, 700);
    expect(frame()).toEqual(NEUTRAL_FRAME);
  });

  it('keep the browser gestures off the pool', () => {
    for (const type of ['contextmenu', 'wheel', 'gesturestart'])
      expect(send(area, type).defaultPrevented, type).toBe(true);
  });
});
