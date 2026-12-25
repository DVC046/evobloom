// The InputState (ADR 0004, docs/systems/input.md): what every device holds down right now. The devices
// (devices.ts) write it; once a step the session takes one InputFrame from it.
import { buttonsOf, type InputFrame, quantizeMove } from '@eb/game-core';
import { aimMove, isSwimKey, keysMove, PAUSE_KEY, stickMove, type TouchMode, type Vec } from './controls';

export type Device = 'touch' | 'mouse' | 'keys';

/**
 * Where a place in the window (client pixels) lies from the creature, in world units, x east and y
 * south; null while nobody can tell. The session answers it from its camera, afresh every step: the
 * creature moves under a cursor that stands still.
 */
export type Aim = (clientX: number, clientY: number) => Vec | null;

/** The pointer that steers: where it landed and where it is, in client pixels. */
export interface Held {
  readonly id: number;
  readonly device: 'touch' | 'mouse';
  readonly from: Vec;
  readonly at: Vec;
}

const STILL: Vec = { x: 0, y: 0 };

export class InputState {
  touchMode: TouchMode = 'stick';
  /** The stick's full reach is `CONTROLS.stick.full` times this (STICK_SCALE). */
  stickScale = 1;
  /** Where the fixed stick stands, in client pixels: asked as a thumb lands in `fixed` mode. */
  anchor: (() => Vec | null) | null = null;
  private used: Device;
  private pointer: Held | null = null;
  private readonly keys = new Set<string>();
  private pauseHeld = false;
  /** A press shorter than a step still reaches one frame. */
  private pauseTapped = false;
  private readonly listeners = new Set<() => void>();

  /** `device`: the one to assume until one is used. */
  constructor(device: Device = 'touch') {
    this.used = device;
  }

  /** The device used last: it decides the hints shown. */
  get device(): Device {
    return this.used;
  }

  get held(): Held | null {
    return this.pointer;
  }

  /** The stick to draw: only a thumb has one, in stick or fixed mode. */
  get stick(): Held | null {
    return this.pointer?.device === 'touch' && this.touchMode !== 'follow' ? this.pointer : null;
  }

  /** How a thumb plays from now on (the settings); a thumb down keeps where it landed until it lifts. */
  configure(touchMode: TouchMode, stickScale: number): void {
    if (this.touchMode === touchMode && this.stickScale === stickScale) return;
    this.touchMode = touchMode;
    this.stickScale = stickScale;
    this.tell();
  }

  /** Called when the device or the steering pointer changed. */
  readonly subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  private tell(): void {
    for (const listener of this.listeners) listener();
  }

  /** A device was used anywhere, on a button too. */
  use(device: Device): void {
    if (this.used === device) return;
    this.used = device;
    this.tell();
  }

  /** A pointer lands on the play area. False when another one steers already: one thumb plays. */
  point(id: number, device: 'touch' | 'mouse', x: number, y: number): boolean {
    if (this.pointer) return false;
    // The fixed stick steers from its own middle, wherever the thumb lands.
    const from = (device === 'touch' && this.touchMode === 'fixed' && this.anchor?.()) || { x, y };
    this.pointer = { id, device, from, at: { x, y } };
    this.used = device;
    this.tell();
    return true;
  }

  drag(id: number, x: number, y: number): void {
    if (this.pointer?.id !== id) return;
    this.pointer = { ...this.pointer, at: { x, y } };
    this.tell();
  }

  lift(id: number): void {
    if (this.pointer?.id !== id) return;
    this.pointer = null;
    this.tell();
  }

  /** True when the key is one of the game's. */
  press(code: string, repeat = false): boolean {
    if (code !== PAUSE_KEY && !isSwimKey(code)) return false;
    // The keyboard repeats a held key: that is no new use of it, and no second pause.
    if (code === PAUSE_KEY ? repeat : this.keys.has(code)) return true;
    if (code === PAUSE_KEY) this.pauseHeld = this.pauseTapped = true;
    else this.keys.add(code);
    this.use('keys');
    return true;
  }

  unpress(code: string): void {
    if (code === PAUSE_KEY) this.pauseHeld = false;
    this.keys.delete(code);
  }

  /** Everything let go: the window lost its focus, the run paused or ended. */
  release(): void {
    this.keys.clear();
    this.pauseHeld = this.pauseTapped = false;
    if (!this.pointer) return;
    this.pointer = null;
    this.tell();
  }

  /** The frame of the next step. Call it once a step: it uses up a tapped pause. */
  takeFrame(aim: Aim): InputFrame {
    const { x, y } = this.move(aim);
    const buttons = buttonsOf({ pause: this.pauseHeld || this.pauseTapped });
    this.pauseTapped = false;
    return { ...quantizeMove(x, y), buttons };
  }

  /** Keys and a pointer held at once: the one used last steers. */
  private move(aim: Aim): Vec {
    const p = this.pointer;
    if (!p || (this.keys.size > 0 && this.used === 'keys')) return keysMove(this.keys);
    if (this.stick) return stickMove(p.at.x - p.from.x, p.at.y - p.from.y, this.stickScale);
    const to = aim(p.at.x, p.at.y);
    return to ? aimMove(to.x, to.y) : STILL;
  }
}
