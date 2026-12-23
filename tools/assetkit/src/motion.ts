// Declared motion (docs/systems/assets.md#clips-and-motion): a node that moves on its own, for ever, whatever the
// simulation does: rare matter that `spin`s, a crystal that `pulse`s, food that `bob`s, a plate that
// `slide`s, a frond that `sway`s. The node may be `root`: the whole model. The spec names the kind and its period in seconds; the glb carries it as a looping
// animation, `motion/<node>`, baked over one period, and the declaration in the root's extras. A motion
// never moves a channel that a clip of the asset moves (the two would fight).
import { dsin } from '@eb/shared';
import { MOTION_KINDS, type MotionKind } from '@eb/shared/rules/assets';
import { type BakedAnimation, type Channel, type ChannelPath, eulerToQuat } from './clips';
import type { AxisName } from './kernel/poly';
import type { Vec3 } from './kernel/vec';

export interface MotionSpec {
  kind: MotionKind;
  /** Seconds for one loop: one turn, one beat, one bob, there and back. */
  period: number;
  /**
   * spin: turns per period (negative: the other way; default 1) · pulse: how much it grows, 0.1 = 10 %
   * (default 0.1) · bob: units up and down from rest (default 0.05) · slide: units out and back
   * (default 0.1) · sway: radians it leans to either side (default 0.1).
   */
  amount?: number;
  /** The axis it turns about or moves along (spin, bob: y; slide, sway: z). A pulse grows evenly. */
  axis?: AxisName;
}

/** A motion with its defaults filled in: what the glb's extras say. */
export interface Motion {
  kind: MotionKind;
  period: number;
  amount: number;
  axis: AxisName;
}

const DEFAULTS: Record<MotionKind, { amount: number; axis: AxisName }> = {
  spin: { amount: 1, axis: 'y' },
  pulse: { amount: 0.1, axis: 'y' },
  bob: { amount: 0.05, axis: 'y' },
  slide: { amount: 0.1, axis: 'z' },
  sway: { amount: 0.1, axis: 'z' },
};
const PATH: Record<MotionKind, ChannelPath> = {
  spin: 'rotation',
  pulse: 'scale',
  bob: 'translation',
  slide: 'translation',
  sway: 'rotation',
};
const AXES: readonly AxisName[] = ['x', 'y', 'z'];
/** Samples per loop (per turn for a spin). */
const SAMPLES = 16;
/** Longer than this is no motion anyone sees. */
export const MAX_PERIOD = 60;

export const motionPath = (kind: MotionKind): ChannelPath => PATH[kind];

/** Checks one node's motion: one sentence per problem, and the motion with its defaults when it is right. */
export function checkMotion(node: string, spec: MotionSpec): { problems: string[]; motion?: Motion } {
  const at = `the motion of '${node}'`;
  const problems: string[] = [];
  if (!MOTION_KINDS.includes(spec?.kind))
    return { problems: [`${at}: '${String(spec?.kind)}' is not a motion (${MOTION_KINDS.join(', ')})`] };
  const { amount = DEFAULTS[spec.kind].amount, axis = DEFAULTS[spec.kind].axis } = spec;
  if (typeof spec.period !== 'number' || !(spec.period > 0 && spec.period <= MAX_PERIOD))
    problems.push(`${at}: its period is ${String(spec.period)}, not seconds from 0 to ${MAX_PERIOD}`);
  if (typeof amount !== 'number' || !Number.isFinite(amount) || amount === 0)
    problems.push(`${at}: its amount is ${String(amount)}, not a number other than 0`);
  if (spec.kind === 'pulse' && amount <= -1)
    problems.push(`${at}: a pulse of ${amount} shrinks it to nothing`);
  if (!AXES.includes(axis)) problems.push(`${at}: '${String(axis)}' is not an axis (x, y, z)`);
  return problems.length
    ? { problems }
    : { problems, motion: { kind: spec.kind, period: spec.period, amount, axis } };
}

/** One node's motion as a looping animation over one period: LINEAR keys, the last one equal to the first. */
export function bakeMotion(node: string, pivot: Vec3, motion: Motion): BakedAnimation {
  const { kind, period, amount, axis } = motion;
  const k = AXES.indexOf(axis);
  const n = kind === 'spin' ? SAMPLES * Math.max(1, Math.ceil(Math.abs(amount))) : SAMPLES;
  const times: number[] = [];
  const values: number[] = [];
  let quat: number[] | null = null;
  for (let i = 0; i <= n; i++) {
    const phase = (2 * Math.PI * i) / n;
    // Out and back once a loop: (1 − cos) / 2 as sin² of the half, exactly 0 at the loop's start.
    const half = dsin(phase / 2);
    const out = half * half;
    times.push(Math.fround((period * i) / n));
    if (kind === 'spin' || kind === 'sway') {
      const angle = kind === 'spin' ? phase * amount : amount * dsin(phase);
      const euler: Vec3 = [0, 0, 0];
      // The kernel's angles: yaw about y, pitch about x, roll about z.
      euler[axis === 'y' ? 0 : axis === 'x' ? 1 : 2] = angle;
      let q: number[] = eulerToQuat(euler);
      if (quat && q.reduce((s, x, j) => s + x * (quat?.[j] as number), 0) < 0) q = q.map((x) => -x);
      quat = q;
      values.push(...q);
    } else if (kind === 'pulse') {
      const s = 1 + amount * out;
      values.push(s, s, s);
    } else {
      const offset = kind === 'bob' ? amount * dsin(phase) : amount * out;
      values.push(...pivot.map((p, j) => (j === k ? p + offset : p)));
    }
  }
  const channel: Channel = {
    node,
    path: PATH[kind],
    times: Float32Array.from(times),
    values: Float32Array.from(values),
  };
  return { name: `motion/${node}`, channels: [channel] };
}
