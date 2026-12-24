// The one input boundary (ADR 0004, docs/systems/simulation.md#input): devices fill an InputState in the
// client; once a step it becomes this frame of small integers, and only frames reach `step`. The
// quantizing helpers run before the boundary; the reading helpers inside it use only deterministic
// arithmetic. Axes follow the grid: x east, y south.

/** The stick's reach on each axis. */
export const STICK_MAX = 127;
/** A mutation choice offers this many cards. */
export const CHOICES = 3;
/** `choose` with this number draws the open offer again (Second Look) instead of taking a card. */
export const REROLL = CHOICES;

/** One bit per button. `quit` gives the run up: the pause menu sends it, no device holds it. */
export const BUTTON = { pause: 1, quit: 2 } as const;
export type ButtonName = keyof typeof BUTTON;
/** Every bit a frame may carry; others are dropped. */
export const BUTTON_MASK = 0x03;

export interface InputFrame {
  /** Swim, east positive, −127..127; the vector's length is the strength. */
  readonly x: number;
  /** Swim, south positive, −127..127. */
  readonly y: number;
  /** Held buttons, a mask of BUTTON. */
  readonly buttons: number;
  /** The card taken in a mutation choice, 0..2, or `REROLL`; absent in every other frame. */
  readonly choose?: number;
}

export const NEUTRAL_FRAME: InputFrame = Object.freeze({ x: 0, y: 0, buttons: 0 });

const int = (value: number) => (Number.isFinite(value) ? Math.trunc(value) : 0);
// `| 0` also turns −0 into 0.
const clampInt = (value: number, min: number, max: number) => Math.min(max, Math.max(min, int(value))) | 0;
const isChoice = (value: number | undefined): value is number =>
  value !== undefined && Number.isInteger(value) && value >= 0 && value <= REROLL;

/** True when every field is an integer in its range: what a stored log must hold. */
export function isInputFrame(frame: InputFrame): boolean {
  const { x, y, buttons, choose } = frame;
  return (
    Number.isInteger(x) &&
    Number.isInteger(y) &&
    Number.isInteger(buttons) &&
    Math.abs(x) <= STICK_MAX &&
    Math.abs(y) <= STICK_MAX &&
    buttons >= 0 &&
    buttons <= BUTTON_MASK &&
    (choose === undefined || isChoice(choose))
  );
}

/** Any frame brought into range, the same way everywhere: the step reads only this. No such card is no choice. */
export function clampFrame(frame: InputFrame): InputFrame {
  const base = {
    x: clampInt(frame.x, -STICK_MAX, STICK_MAX),
    y: clampInt(frame.y, -STICK_MAX, STICK_MAX),
    buttons: int(frame.buttons) & BUTTON_MASK,
  };
  return isChoice(frame.choose) ? { ...base, choose: frame.choose } : base;
}

export function sameFrame(a: InputFrame, b: InputFrame): boolean {
  return a.x === b.x && a.y === b.y && a.buttons === b.buttons && a.choose === b.choose;
}

// ─── Before the boundary: devices to integers ─────────────────────────────────────────────────

/** A stick or key direction (each axis −1..1, longer vectors are shortened to 1) as frame integers. */
export function quantizeMove(dx: number, dy: number): { x: number; y: number } {
  const x = Number.isFinite(dx) ? dx : 0;
  const y = Number.isFinite(dy) ? dy : 0;
  const length = Math.sqrt(x * x + y * y);
  const scale = length > 1 ? STICK_MAX / length : STICK_MAX;
  return {
    x: clampInt(Math.round(x * scale), -STICK_MAX, STICK_MAX),
    y: clampInt(Math.round(y * scale), -STICK_MAX, STICK_MAX),
  };
}

/** A mask from the buttons held down. */
export function buttonsOf(held: Readonly<Partial<Record<ButtonName, boolean>>>): number {
  return (held.pause ? BUTTON.pause : 0) | (held.quit ? BUTTON.quit : 0);
}

// ─── Inside the boundary: integers to the simulation's numbers ───────────────────────────────

/** The move as a vector no longer than 1. */
export function moveVector(frame: InputFrame): { x: number; y: number } {
  const x = frame.x / STICK_MAX;
  const y = frame.y / STICK_MAX;
  const length2 = x * x + y * y;
  if (length2 <= 1) return { x, y };
  const length = Math.sqrt(length2);
  return { x: x / length, y: y / length };
}

export function isHeld(frame: InputFrame, button: ButtonName): boolean {
  return (frame.buttons & BUTTON[button]) !== 0;
}

// ─── The log's word ───────────────────────────────────────────────────────────────────────────

/** A frame as one 32-bit word (x + 127, y + 127, buttons, choose + 1 or 0; low byte first). */
export function packFrame(frame: InputFrame): number {
  const f = clampFrame(frame);
  const choice = f.choose === undefined ? 0 : f.choose + 1;
  return ((f.x + STICK_MAX) | ((f.y + STICK_MAX) << 8) | (f.buttons << 16) | (choice << 24)) >>> 0;
}

/** The frame of a word; a word no frame packs to gives its nearest frame (compare by packing again). */
export function unpackFrame(word: number): InputFrame {
  const choice = word >>> 24;
  const base = {
    x: (word & 0xff) - STICK_MAX,
    y: ((word >>> 8) & 0xff) - STICK_MAX,
    buttons: (word >>> 16) & 0xff,
  };
  return clampFrame(choice === 0 ? base : { ...base, choose: choice - 1 });
}
