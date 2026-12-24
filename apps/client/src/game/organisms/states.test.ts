import { BITE_STEPS, bite, createWorld, isBiter, type World } from '@eb/game-core';
import { describe, expect, it } from 'vitest';
import { sampleContent, sampleMap } from '../samples';
import {
  COOL_SECONDS,
  DISSOLVE_SECONDS,
  dissolveShown,
  dwellerShown,
  foodSeen,
  foodShown,
  LOOP_SECONDS,
  nodeShown,
  nodesGone,
  restShown,
  wakingOf,
} from './states';

const world = (): World =>
  createWorld({ map: sampleMap('first_pool', 1), content: sampleContent(), seed: 1 });
const HUNTER = ['swim', 'warn', 'lunge', 'bite', 'stunned', 'dissolve'];

function biters(w: World) {
  const found = w.organisms.filter(isBiter);
  if (found.length < 2) throw new Error('the sample has fewer than two biters');
  return found;
}

describe('an organism shows its state', () => {
  it('stretches the warning to its steps and lights only the one that warns', () => {
    const w = world();
    const [one, other] = biters(w);
    if (!one || !other) throw new Error('no biters');
    w.step = 1000;
    one.attack.phase = 'warn';
    one.attack.since = w.step - Math.round(one.bite.warn / 2);
    const shown = dwellerShown(one, w.step, HUNTER, 0, 0, false, restShown());
    expect(shown.clip).toBe('warn');
    expect(shown.share).toBeCloseTo(0.5, 1);
    expect(shown.alert).toBeGreaterThan(0.45);
    expect(shown.alert).toBeLessThan(1);
    expect(dwellerShown(other, w.step, HUNTER, 0, 0, false, restShown()).alert).toBe(0);
  });

  it('lunges along its reach, bites for its steps, and goes dark as it cools', () => {
    const w = world();
    const [d] = biters(w);
    if (!d) throw new Error('no biter');
    w.step = 1000;
    Object.assign(d.attack, { phase: 'lunge', since: w.step, travel: d.bite.reach / 4 });
    expect(dwellerShown(d, w.step, HUNTER, 0, 0, false, restShown())).toEqual({
      clip: 'lunge',
      share: 0.25,
      alert: 1,
    });
    Object.assign(d.attack, { phase: 'bite', since: w.step - BITE_STEPS / 2 });
    expect(dwellerShown(d, w.step, HUNTER, 0, 0, false, restShown())).toEqual({
      clip: 'bite',
      share: 0.5,
      alert: 1,
    });
    Object.assign(d.attack, { phase: 'cooldown', since: w.step - (COOL_SECONDS * 60) / 2 });
    const cooling = dwellerShown(d, w.step, HUNTER, 0, 0, false, restShown());
    expect([cooling.clip, cooling.alert]).toEqual(['swim', 0.5]);
  });

  it('swims at ease, spins when stunned, and rests on what its model lacks', () => {
    const w = world();
    const [d] = biters(w);
    if (!d) throw new Error('no biter');
    const swim = LOOP_SECONDS.swim as number;
    expect(dwellerShown(d, w.step, HUNTER, swim * 2.25, 0, false, restShown())).toEqual({
      clip: 'swim',
      share: 0.25,
      alert: 0,
    });
    expect(dwellerShown(d, w.step, HUNTER, swim * 2.25, 0, true, restShown()).share).toBe(0);
    d.stunnedUntil = w.step + 10;
    expect(dwellerShown(d, w.step, HUNTER, 0, 0, false, restShown()).clip).toBe('stunned');
    d.attack.phase = 'warn';
    d.attack.since = w.step;
    const bare = dwellerShown(d, w.step, [], 0, 0, false, restShown());
    expect(bare.clip).toBeNull();
    expect(bare.alert).toBeGreaterThan(0);
  });

  it('dissolves for its seconds, then is gone', () => {
    const out = restShown();
    expect(dissolveShown(HUNTER, DISSOLVE_SECONDS / 2, out)).toBe(true);
    expect(out).toEqual({ clip: 'dissolve', share: 0.5, alert: 0 });
    expect(dissolveShown(HUNTER, DISSOLVE_SECONDS, out)).toBe(false);
    expect(dissolveShown([], 0, out)).toBe(false);
  });
});

describe('food shows its bites', () => {
  /** The first spot of a resource with this many bites or more. */
  function spot(w: World, bites: number): number {
    const i = w.food.kinds.findIndex((k) => k.bites >= bites);
    if (i < 0) throw new Error(`no food of ${bites} bites in the sample`);
    return i;
  }

  it('loses one share of its nodes per bite and keeps its stump once eaten', () => {
    const w = world();
    const i = spot(w, 2);
    const kind = w.food.kinds[i];
    if (!kind) throw new Error('no kind');
    const nodes = kind.bites;
    expect(nodesGone(w.food, i, nodes)).toBe(0);
    bite(w.food, i, 0);
    expect(nodesGone(w.food, i, nodes)).toBe(1);
    expect(nodesGone(w.food, i, 0)).toBe(0);
    while ((w.food.left[i] as number) > 0) bite(w.food, i, 0);
    expect(nodesGone(w.food, i, nodes)).toBe(nodes);
    expect(foodSeen(w.food, i, nodes)).toBe(true);
    expect(foodSeen(w.food, i, 0)).toBe(false);
  });

  it('shakes after a bite, then plays its loop', () => {
    const clips = ['sway', 'bitten'];
    expect(foodShown(clips, 0.25, 0, 0, false, restShown())).toEqual({
      clip: 'bitten',
      share: 0.5,
      alert: 0,
    });
    expect(foodShown(clips, 10, 0, 0, false, restShown()).clip).toBe('sway');
    expect(foodShown([], 0, 0, 0, false, restShown()).clip).toBeNull();
  });
});

describe('the Genesis Node follows the objective', () => {
  it('sleeps, wakes with the hold and is awake once won', () => {
    const w = world();
    expect(wakingOf(w)).toBe(0);
    const steps = w.content.objective.steps;
    const last = steps.length - 1;
    const hold = steps[last];
    if (hold?.kind !== 'reach_goal') throw new Error('the objective does not end at the goal');
    w.objective.done = last;
    w.objective.held = Math.round(hold.hold / 2);
    expect(wakingOf(w)).toBeCloseTo(0.5, 2);
    w.ended = 'goal';
    expect(wakingOf(w)).toBe(1);

    expect(nodeShown(0, false, 0, false, restShown()).clip).toBe('dormant');
    expect(nodeShown(0.5, false, 0, false, restShown())).toEqual({ clip: 'waking', share: 0.5, alert: 0 });
    expect(nodeShown(1, true, 0, false, restShown()).clip).toBe('awake');
  });
});
