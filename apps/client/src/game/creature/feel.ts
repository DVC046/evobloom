// How the creature moves on screen beyond what the simulation says (ADR 0016): a heading that turns in a
// moment, squash and stretch, a wobble after a turn, the idle breath, and which clip plays how fast. Its build
// tunes them: armour makes it heavier, a burst stretches it further (docs/systems/pool-scene.md#the-creature-and-the-pool). Plain
// numbers, drawn only: it reads the session's view and the creature's derived stats, never writes to the world.
import { clamp, PI, TAU, wrapAngle } from '@eb/shared';

/** Every number of the feel. Times in seconds, angles in radians, stretches as shares of the length. */
export const FEEL = {
  /** The heading closes on the facing with this lag, at most `maxRate` radians a second. */
  turn: { lag: 0.06, maxRate: 14 },
  /** Longer by `speed` at top speed, shorter by `turning` in the fastest turn; a soft spring carries it. */
  stretch: { speed: 0.2, turning: 0.14, hz: 2.8, damping: 0.28 },
  /** The top hangs out of a turn by up to `most`, then swings back and settles. */
  lean: { most: 0.32, hz: 3.2, damping: 0.2 },
  /** Taller by `amount` and back, at rest only; the idle clip keeps its time. */
  breath: { amount: 0.045, seconds: 2.4 },
  /** Above this share of top speed it swims; one stroke lasts `stroke` at top speed, longer when slower. */
  swim: { from: 0.08, stroke: 0.7, slowest: 0.45 },
  /** The lag of one clip fading into another. */
  blend: 0.09,
  /** The clips played once, in seconds: a bite, a hit, the mutation moment, its end. */
  feed: 0.25,
  hurt: 0.3,
  evolve: 0.6,
  dissolve: 1.1,
  /**
   * What its derived stats change, each a factor of the plain number above (`Tune`). `heavy` is at `heavyAt`
   * armour and in proportion below it; `past` stretches it further per share of its top speed it goes beyond.
   */
  build: {
    heavyAt: 10,
    heavy: { stretch: 0.5, lean: 0.55, hz: 0.75, damping: 1.8, turn: 1.8, breath: 0.6, seconds: 1.4 },
    burst: { stretch: 1.25, past: 0.3 },
    magnet: { breath: 1.5 },
    regen: { seconds: 0.7 },
    pulse: { hz: 1.45, damping: 0.75 },
    camouflage: { lean: 0.8, breath: 0.5 },
  },
} as const;

/** What of the creature's derived stats its feel follows; a game-core `Creature` is one. */
export interface Build {
  /** Taken off every hit: the more, the heavier. */
  readonly armor: number;
  readonly burst: object | null;
  readonly magnet: object | null;
  readonly regen: object | null;
  readonly pulse: object | null;
  readonly camouflage: object | null;
}

/**
 * Factors of the plain feel: stretch and squash, lean, the springs' rate and damping, the turn's lag, the
 * breath's depth and length; `past` is added.
 */
export interface Tune {
  stretch: number;
  past: number;
  lean: number;
  hz: number;
  damping: number;
  turn: number;
  breath: number;
  seconds: number;
}

export const plainTune = (): Tune => ({
  stretch: 1,
  past: 0,
  lean: 1,
  hz: 1,
  damping: 1,
  turn: 1,
  breath: 1,
  seconds: 1,
});

/** The feel's factors for a build, written into `out`: it allocates nothing, so it may run every frame. */
export function tuneOf(build: Build, out: Tune): Tune {
  const { heavyAt, heavy, burst, magnet, regen, pulse, camouflage } = FEEL.build;
  const h = clamp(build.armor / heavyAt, 0, 1);
  const by = (most: number) => 1 + (most - 1) * h;
  out.stretch = by(heavy.stretch) * (build.burst ? burst.stretch : 1);
  out.past = build.burst ? burst.past : 0;
  out.lean = by(heavy.lean) * (build.camouflage ? camouflage.lean : 1);
  out.hz = by(heavy.hz) * (build.pulse ? pulse.hz : 1);
  out.damping = by(heavy.damping) * (build.pulse ? pulse.damping : 1);
  out.turn = by(heavy.turn);
  out.breath =
    by(heavy.breath) * (build.magnet ? magnet.breath : 1) * (build.camouflage ? camouflage.breath : 1);
  out.seconds = by(heavy.seconds) * (build.regen ? regen.seconds : 1);
  return out;
}

/** The states a body can be drawn in so far; each is a clip of its model. */
export const STATES = ['idle', 'swim', 'feed', 'hurt', 'evolve', 'dissolve'] as const;
export type CreatureState = (typeof STATES)[number];
/** What it does once and then goes on swimming, the least first: a greater one breaks off a lesser. */
const ACTS = ['feed', 'hurt', 'evolve'] as const;
export type Act = (typeof ACTS)[number];

export interface Seen {
  vx: number;
  vy: number;
  facing: number;
  /** Its speed at most, u per second. */
  topSpeed: number;
  died: boolean;
}

interface Spring {
  at: number;
  speed: number;
}

export interface Feel {
  heading: number;
  stretch: Spring;
  lean: Spring;
  /** Where the breath is, 0 to 1. */
  breath: number;
  /** How much of each clip shows; together 1. */
  weights: Record<CreatureState, number>;
  /** Where each clip is, 0 to 1. */
  clips: Record<CreatureState, number>;
  /** What it does now, once. */
  act: Act | null;
  /** Its build's factors: `tuneOf` writes them. */
  tune: Tune;
}

export interface Shape {
  /** Scale across, up and along the heading: their product is 1. */
  across: number;
  up: number;
  along: number;
}

export function createFeel(facing: number): Feel {
  return {
    heading: facing,
    stretch: { at: 0, speed: 0 },
    lean: { at: 0, speed: 0 },
    breath: 0,
    weights: { idle: 1, swim: 0, feed: 0, hurt: 0, evolve: 0, dissolve: 0 },
    clips: { idle: 0, swim: 0, feed: 0, hurt: 0, evolve: 0, dissolve: 0 },
    act: null,
    tune: plainTune(),
  };
}

export function stateOf(seen: Seen): CreatureState {
  if (seen.died) return 'dissolve';
  return Math.hypot(seen.vx, seen.vy) > FEEL.swim.from * seen.topSpeed ? 'swim' : 'idle';
}

/** Begins a clip that plays once, unless a greater one plays. The same one again waits for the first to end. */
export function startAct(feel: Feel, act: Act): void {
  if (feel.act !== null && ACTS.indexOf(act) <= ACTS.indexOf(feel.act)) return;
  feel.act = act;
  feel.clips[act] = 0;
}

/** The longest slice the springs are stepped by, and the longest frame they follow. */
const SLICE = 1 / 120;
const LONGEST = 0.1;

function pull(s: Spring, target: number, hz: number, damping: number, dt: number): void {
  const w = TAU * hz;
  s.speed += (w * w * (target - s.at) - 2 * damping * w * s.speed) * dt;
  s.at += s.speed * dt;
}

function slice(feel: Feel, seen: Seen, state: CreatureState, dt: number, still: boolean): void {
  const { turn, stretch, lean, breath, swim, blend, dissolve } = FEEL;
  const { tune } = feel;
  const off = wrapAngle(seen.facing - feel.heading);
  const most = turn.maxRate * dt;
  const by = clamp(off * (1 - Math.exp(-dt / (turn.lag * tune.turn))), -most, most);
  feel.heading = wrapAngle(feel.heading + by);

  const pace = Math.hypot(seen.vx, seen.vy) / seen.topSpeed;
  const share = clamp(pace, 0, 1);
  for (const s of STATES) {
    const target = s === state ? 1 : 0;
    feel.weights[s] = target + (feel.weights[s] - target) * Math.exp(-dt / blend);
  }
  if (state === 'dissolve') feel.clips.dissolve = Math.min(1, feel.clips.dissolve + dt / dissolve);
  // Reduced motion: it turns, swims and ends, and nothing about it swings or pulses.
  if (still) return;

  if (feel.act !== null) {
    feel.clips[feel.act] = Math.min(1, feel.clips[feel.act] + dt / FEEL[feel.act]);
    if (feel.clips[feel.act] === 1) feel.act = null;
  }
  const turning = by / most;
  const alive = seen.died ? 0 : 1;
  const hard = Math.abs(turning);
  // A burst throws it past its top speed: it stretches further while that lasts.
  const long = tune.stretch * stretch.speed * share + tune.past * clamp(pace - 1, 0, 1);
  const lengthen = long * (1 - hard) - tune.stretch * stretch.turning * hard;
  pull(feel.stretch, alive * lengthen, stretch.hz * tune.hz, stretch.damping * tune.damping, dt);
  pull(
    feel.lean,
    alive * -lean.most * tune.lean * turning,
    lean.hz * tune.hz,
    lean.damping * tune.damping,
    dt,
  );
  feel.breath = (feel.breath + dt / (breath.seconds * tune.seconds)) % 1;
  feel.clips.idle = feel.breath;
  feel.clips.swim = (feel.clips.swim + (dt / swim.stroke) * Math.max(swim.slowest, share)) % 1;
}

/** One drawn frame of `seconds`; `still` is reduced motion. The same at any frame rate. */
export function feelStep(feel: Feel, seen: Seen, seconds: number, still: boolean): void {
  const time = Math.min(seconds, LONGEST);
  if (time <= 0) return;
  if (still) feel.act = null;
  const slices = Math.ceil(time / SLICE - 1e-6);
  for (let i = 0; i < slices; i++) {
    const state = seen.died ? 'dissolve' : (feel.act ?? stateOf(seen));
    slice(feel, seen, state, time / slices, still);
  }
}

/** The body's shape now, written into `out`: whatever it gains one way it loses in the others. */
export function shapeOf(feel: Feel, out: Shape): Shape {
  const along = 1 + feel.stretch.at;
  const breath = 1 + FEEL.breath.amount * feel.tune.breath * Math.sin(TAU * feel.breath) * feel.weights.idle;
  const thin = 1 / Math.sqrt(along);
  const wide = 1 / Math.sqrt(breath);
  out.along = along * wide;
  out.across = thin * wide;
  out.up = thin * breath;
  return out;
}

/** The turn about the world's up for a model whose front is +Z; heading 0 is east (+X), a quarter is south (+Z). */
export const yawOf = (heading: number): number => PI / 2 - heading;
