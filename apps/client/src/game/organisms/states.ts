// What each thing in the pool plays (docs/systems/pool-scene.md#organisms-and-food): a clip by the state the world
// holds, stretched to the data's steps, and how brightly its danger glows. Plain functions of the world, no
// three: the scene asks once a frame for each instance. Clips are matched by the asset contract's names
// (an organism's `swim`, `warn`, …), never by content id.
import { BITE_STEPS, type Dweller, type Food, isBiter, objectiveProgress, type World } from '@eb/game-core';
import { MIN_WARNING_STEPS, STEPS_PER_SECOND } from '@eb/shared/schemas';

/** Seconds of one loop of each looping clip, whatever the asset. */
export const LOOP_SECONDS: Readonly<Record<string, number>> = {
  swim: 1.1,
  drift: 3.2,
  stunned: 1.6,
  sway: 3.4,
  dormant: 2.6,
  awake: 6,
};
/** The loop a living organism plays when nothing else does: the first its model has. */
const AT_EASE = ['swim', 'drift', 'idle'] as const;
/** Seconds the dead take to dissolve, and food to shake off a bite. */
export const DISSOLVE_SECONDS = 0.8;
export const BITTEN_SECONDS = 0.5;
/** Seconds a biter's danger takes to go dark after its bite. */
export const COOL_SECONDS = 0.5;
/** A warning's light at its first step: seen at once, it brightens to the lunge. */
const WARN_FROM = 0.45;

/** A clip and how far into it (0 to 1); null clip is rest. `alert` lights `glow_danger`, 0 to 1. */
export interface Shown {
  clip: string | null;
  share: number;
  alert: number;
}

export const restShown = (): Shown => ({ clip: null, share: 0, alert: 0 });

const fraction = (n: number) => n - Math.floor(n);
const clamp01 = (n: number) => Math.min(1, Math.max(0, n));

/** A looping clip at `seconds` (each instance at its own `phase`, 0 to 1); held still with reduced motion. */
export function loop(out: Shown, clip: string, seconds: number, phase: number, still: boolean): Shown {
  out.clip = clip;
  out.share = still ? 0 : fraction(seconds / (LOOP_SECONDS[clip] ?? 1) + phase);
  out.alert = 0;
  return out;
}

/**
 * A living organism's clip. `clips` are its model's; `seconds` the scene's clock. Attacks are stretched to
 * their steps (the warning to the data's `warn`, the lunge to its reach); what its model lacks is rest.
 */
export function dwellerShown(
  d: Dweller,
  step: number,
  clips: readonly string[],
  seconds: number,
  phase: number,
  still: boolean,
  out: Shown,
): Shown {
  const has = (clip: string) => clips.includes(clip);
  out.alert = 0;
  if (isBiter(d)) {
    const { attack: a, bite } = d;
    const elapsed = step - a.since;
    const into = (clip: string, share: number, alert: number) => {
      out.clip = has(clip) ? clip : null;
      out.share = clamp01(share);
      out.alert = alert;
      return out;
    };
    if (a.phase === 'warn') {
      const share = clamp01(elapsed / Math.max(bite.warn, MIN_WARNING_STEPS));
      return into('warn', share, WARN_FROM + (1 - WARN_FROM) * share);
    }
    if (a.phase === 'lunge') return into('lunge', bite.reach > 0 ? a.travel / bite.reach : 1, 1);
    if (a.phase === 'bite') return into('bite', elapsed / BITE_STEPS, 1);
    if (a.phase === 'cooldown') out.alert = clamp01(1 - elapsed / (COOL_SECONDS * STEPS_PER_SECOND));
  }
  const alert = out.alert;
  if (d.stunnedUntil > step && has('stunned')) loop(out, 'stunned', seconds, phase, still);
  else {
    const ease = AT_EASE.find(has);
    if (ease) loop(out, ease, seconds, phase, still);
    else Object.assign(out, restShown());
  }
  out.alert = alert;
  return out;
}

/** The dead dissolve for `since` seconds; false once they are gone. */
export function dissolveShown(clips: readonly string[], since: number, out: Shown): boolean {
  if (!clips.includes('dissolve') || since >= DISSOLVE_SECONDS) return false;
  out.clip = 'dissolve';
  out.share = clamp01(since / DISSOLVE_SECONDS);
  out.alert = 0;
  return true;
}

/**
 * How many of a food's nodes are gone: one bite's share of them per bite, all once it is eaten. Its nodes are
 * its fronds (the asset contract), hidden in their order.
 */
export function nodesGone(food: Food, i: number, nodes: number): number {
  const kind = food.kinds[i];
  const left = food.left[i] ?? 0;
  if (!kind || nodes === 0) return 0;
  if (left === 0) return nodes;
  return Math.floor(((kind.bites - left) * nodes) / kind.bites);
}

/** Is food there to see? Eaten food without nodes is gone until it grows back; with them, its stump stays. */
export function foodSeen(food: Food, i: number, nodes: number): boolean {
  return (food.left[i] ?? 0) > 0 || nodes > 0;
}

/** Food's clip: a shake for `BITTEN_SECONDS` after a bite (`since` in seconds), else its loop, else rest. */
export function foodShown(
  clips: readonly string[],
  since: number,
  seconds: number,
  phase: number,
  still: boolean,
  out: Shown,
): Shown {
  if (since < BITTEN_SECONDS && clips.includes('bitten')) {
    out.clip = 'bitten';
    out.share = clamp01(since / BITTEN_SECONDS);
    out.alert = 0;
    return out;
  }
  const looped = clips.find((clip) => clip !== 'bitten' && LOOP_SECONDS[clip] !== undefined);
  return looped ? loop(out, looped, seconds, phase, still) : Object.assign(out, restShown());
}

/**
 * Where the Genesis Node is along its waking, 0 to 1, as the objective says: 0 until its last step comes up,
 * the hold's share while the creature stays in its light, 1 once the run is won.
 */
export function wakingOf(world: World): number {
  if (world.ended === 'goal') return 1;
  const progress = objectiveProgress(world);
  if (!progress) return 1;
  return progress.kind === 'reach_goal' ? progress.now / progress.of : 0;
}

/** The Genesis Node's clip for a `waking` share (the scene eases it): dormant, waking, awake. */
export function nodeShown(waking: number, won: boolean, seconds: number, still: boolean, out: Shown): Shown {
  if (won) return loop(out, 'awake', seconds, 0, still);
  if (waking <= 0.001) return loop(out, 'dormant', seconds, 0, still);
  out.clip = 'waking';
  out.share = clamp01(waking);
  out.alert = 0;
  return out;
}
