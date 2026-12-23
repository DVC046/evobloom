import { Objective } from '@eb/shared/schemas';
import { describe, expect, it } from 'vitest';
import { hurt, PLAYER } from './damage';
import { MAPS, WHOLE } from './golden/fixture';
import { hashWorld } from './hash';
import { BUTTON, type InputFrame, NEUTRAL_FRAME } from './input';
import { objectiveProgress } from './objective';
import { step } from './step';
import { createWorld, type World, type WorldMap } from './world';

type Steps = readonly Objective['steps'][number][];
const HOLD = { kind: 'reach_goal', hold: 5, radius: 2 } as const;

function worldOf(steps: Steps): World {
  const objective = Objective.parse({ ...WHOLE.objective, steps });
  return createWorld({ map: MAPS.first_pool as WorldMap, content: { ...WHOLE, objective }, seed: 3 });
}
/** Puts the creature this far (u) east of the goal's centre, at rest. */
function place({ creature: c, map }: World, away: number): void {
  Object.assign(c, { x: map.goal.x + 0.5 + away, y: map.goal.y + 0.5, vx: 0, vy: 0 });
}
const rest = (w: World, steps = 1) => {
  for (let i = 0; i < steps; i++) step(w, NEUTRAL_FRAME);
};
const done = (w: World) => w.events.flatMap((e) => (e.type === 'objective_step' ? [e.index] : []));

describe('the objective', () => {
  it('goes through its steps in order and wins with the last', () => {
    const w = worldOf([{ kind: 'collect_energy', amount: 5 }, { kind: 'evolve', count: 1 }, HOLD]);
    place(w, 0);
    rest(w, 10);
    // The light counts for nothing before its step.
    expect(objectiveProgress(w)).toEqual({ index: 0, kind: 'collect_energy', now: 0, of: 5 });

    w.creature.energy = 5;
    rest(w);
    expect(done(w)).toEqual([0]);
    // The offer is open, not chosen.
    expect(objectiveProgress(w)).toEqual({ index: 1, kind: 'evolve', now: 0, of: 1 });
    step(w, { ...NEUTRAL_FRAME, choose: 0 });
    expect(done(w)).toEqual([1]);
    expect(objectiveProgress(w)).toEqual({ index: 2, kind: 'reach_goal', now: 1, of: 5 });

    rest(w, 3);
    expect(w.ended).toBeNull();
    rest(w);
    expect(done(w)).toEqual([2]);
    expect(w.events.at(-1)).toMatchObject({ type: 'run_ended', reason: 'goal' });
    expect([w.ended, objectiveProgress(w)]).toEqual(['goal', null]);
  });

  it('passes at once what was done before its step came up', () => {
    const w = worldOf([{ kind: 'collect_energy', amount: 9 }, { kind: 'evolve', count: 1 }, HOLD]);
    w.creature.energy = 2;
    rest(w);
    step(w, { ...NEUTRAL_FRAME, choose: 0 });
    expect(w.objective.done).toBe(0);
    // The second threshold opens another offer; the first evolution counts.
    w.creature.energy = 9;
    rest(w);
    expect(done(w)).toEqual([0, 1]);
  });

  it('counts the light from its edge inwards; leaving it starts again, damage does not', () => {
    const w = worldOf([HOLD]);
    place(w, 2.01);
    rest(w);
    expect(w.objective.held).toBe(0);
    place(w, 2);
    rest(w, 3);
    expect(w.objective.held).toBe(3);
    const before = hashWorld(w);
    w.objective.held = 2;
    expect(hashWorld(w)).not.toBe(before);
    w.objective.held = 3;

    hurt(w, w.creature, { damage: 5, by: 0, id: 'test', x: 0, y: 0, warned: -100 });
    rest(w);
    expect(w.objective.held).toBe(4);
    place(w, 3);
    rest(w);
    expect(w.objective.held).toBe(0);
    place(w, 0);
    rest(w, 5);
    expect(w.ended).toBe('goal');
  });

  it('a hold of nothing still asks to be there', () => {
    const w = worldOf([{ ...HOLD, hold: 0 }]);
    rest(w);
    expect(w.ended).toBeNull();
    place(w, 0);
    rest(w);
    expect(w.ended).toBe('goal');
  });

  it('does not win for the dead', () => {
    const w = worldOf([{ kind: 'collect_energy', amount: 5 }]);
    w.creature.health = 1;
    w.creature.energy = 5;
    hurt(w, w.creature, { damage: 5, by: 0, id: 'test', x: 0, y: 0, warned: -100 });
    rest(w);
    expect(w.ended).toBe('died');
    expect(w.objective.done).toBe(0);
  });
});

describe('giving up', () => {
  const QUIT: InputFrame = { x: 127, y: 0, buttons: BUTTON.quit };

  it('ends the run at once, and nothing else happens in that step', () => {
    const w = worldOf([HOLD]);
    rest(w, 3);
    const { x, y } = w.creature;
    step(w, QUIT);
    expect(w.events).toEqual([{ type: 'run_ended', reason: 'quit', step: 3, x, y }]);
    expect([w.ended, w.step, w.creature.x, w.creature.health]).toEqual(['quit', 4, x, 100]);
  });

  it('works while an offer waits, which stays untaken', () => {
    const w = worldOf([HOLD]);
    w.creature.energy = 2;
    rest(w);
    expect(w.offer).not.toBeNull();
    step(w, { ...QUIT, choose: 0 });
    expect([w.ended, w.creature.mutations]).toEqual(['quit', []]);
    expect(w.events.some((e) => 'who' in e && e.who === PLAYER)).toBe(false);
  });
});
