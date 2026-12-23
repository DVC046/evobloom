import { dcos, dsin, Rng } from '@eb/shared';
import { MAX_HIT_DAMAGE, MIN_WARNING_STEPS } from '@eb/shared/schemas';
import { describe, expect, it } from 'vitest';
import { setSizeClass } from '../creature/creature';
import { hurt, isStunned, PLAYER, stun } from '../damage';
import type { SimEvent } from '../events';
import { CONTENT } from '../golden/fixture';
import { Hasher, hashWorld } from '../hash';
import { type InputFrame, NEUTRAL_FRAME } from '../input';
import { fitsAt, moveCircle } from '../move/circle';
import { step } from '../step';
import { createWorld, type World, type WorldMap } from '../world';
import {
  type AttackData,
  BITE_STEPS,
  type Biter,
  createAttack,
  hashAttack,
  isAttacking,
  startAttack,
  stepAttack,
} from './attack';

type Event<T extends SimEvent['type']> = Extract<SimEvent, { type: T }>;

const SIZE = 16;
const BITE: AttackData = { damage: 15, warn: 36, reach: 1.2, lunge: 7, cooldown: 90 };

function worldOf(rock: readonly [number, number][] = [], seed = 1): World {
  const cells = Array<number>(SIZE * SIZE).fill(0);
  for (const [x, y] of rock) cells[y * SIZE + x] = 1;
  const start = { x: 8, y: 8 };
  const map: WorldMap = {
    ...{ width: SIZE, height: SIZE, cells, start, goal: start, spots: [], homes: [], cols: 1 },
    modules: [null],
  };
  return createWorld({ map, content: CONTENT, seed });
}

function biterAt(x: number, y: number, bite: Partial<AttackData> = {}, who = 0): Biter {
  return {
    ...{ who, id: 'biter', x, y, vx: 0, vy: 0, radius: 0.6, facing: 0, health: 30 },
    ...{
      armor: 0,
      mercy: 0,
      safeUntil: 0,
      stunnedUntil: 0,
      bite: { ...BITE, ...bite },
      attack: createAttack(),
    },
  };
}

/** Steps the world, then the biter against the creature; returns what the biter sent. */
function play(world: World, biter: Biter, steps: number, each?: () => void): SimEvent[] {
  const out: SimEvent[] = [];
  for (let i = 0; i < steps; i++) {
    step(world, NEUTRAL_FRAME);
    each?.();
    stepAttack(world, biter, world.creature);
    out.push(...world.events);
  }
  return out;
}
const only = <T extends SimEvent['type']>(events: readonly SimEvent[], type: T) =>
  events.filter((e): e is Event<T> => e.type === type);

describe('an attack', () => {
  it('warns with its place and reach, lunges, bites once and rests', () => {
    const world = worldOf();
    const biter = biterAt(6.4, 8.5);
    expect(startAttack(world, biter, world.creature)).toBe(true);
    expect(world.events).toEqual([
      {
        ...{ type: 'warning_started', step: 0, x: 6.4, y: 8.5, who: 0, id: 'biter' },
        ...{ angle: 0, radius: 0.6, reach: 1.2, steps: 36 },
      },
    ]);
    const phases: string[] = [];
    const events = play(world, biter, 160, () => phases.push(biter.attack.phase));
    expect([...new Set(phases)]).toEqual(['warn', 'lunge', 'bite', 'cooldown', 'idle']);
    expect(phases.filter((p) => p === 'bite')).toHaveLength(BITE_STEPS);
    expect(phases.filter((p) => p === 'cooldown')).toHaveLength(BITE.cooldown);
    const hits = only(events, 'damaged');
    expect(hits).toHaveLength(1);
    expect(hits[0]).toMatchObject({ who: PLAYER, by: 0, id: 'biter', amount: 15, left: 85, angle: 0 });
    expect(hits[0]?.step).toBeGreaterThanOrEqual(36);
  });

  it('misses who swam sideways out of its lane, though still within the distance', () => {
    const world = worldOf();
    const biter = biterAt(6.4, 8.5);
    startAttack(world, biter, world.creature);
    world.creature.y += 1.2;
    expect(only(play(world, biter, 160), 'damaged')).toEqual([]);
    expect(biter.x).toBeCloseTo(6.4 + BITE.reach);
    expect(biter.y).toBeCloseTo(8.5);
  });

  it('does not start out of reach, twice, at rest or stunned', () => {
    const world = worldOf();
    const { creature } = world;
    expect(startAttack(world, biterAt(6.1, 8.5), creature)).toBe(false);
    const biter = biterAt(6.4, 8.5);
    stun(world, biter, 5);
    expect(startAttack(world, biter, creature)).toBe(false);
    play(world, biter, 5);
    expect(isStunned(world, biter)).toBe(false);
    expect(startAttack(world, biter, creature)).toBe(true);
    expect(startAttack(world, biter, creature)).toBe(false);
    play(world, biter, 70);
    expect(biter.attack.phase).toBe('cooldown');
    expect(startAttack(world, biter, creature)).toBe(false);
  });

  it('stops at rock', () => {
    const world = worldOf([[7, 8]]);
    const biter = biterAt(6.3, 8.5, { reach: 3 });
    startAttack(world, biter, world.creature);
    expect(only(play(world, biter, 80), 'damaged')).toEqual([]);
    expect(biter.x).toBeLessThanOrEqual(6.4 + 1e-6);
  });

  it('is broken off by a stun and warns anew', () => {
    const world = worldOf();
    const biter = biterAt(6.4, 8.5);
    startAttack(world, biter, world.creature);
    play(world, biter, 30);
    stun(world, biter, 45);
    const events = play(world, biter, 92);
    expect(only(events, 'damaged')).toEqual([]);
    expect(biter.attack.phase).toBe('idle');
    expect(startAttack(world, biter, world.creature)).toBe(true);
    expect(only(play(world, biter, 36), 'damaged')).toEqual([]);
  });
});

describe('hurt', () => {
  const hit = { damage: 15, by: 0, id: 'biter', x: 0, y: 8.5, warned: -MIN_WARNING_STEPS };

  it('caps one hit and leaves the mercy steps alone', () => {
    const world = worldOf();
    const { creature } = world;
    expect(hurt(world, creature, { ...hit, damage: 1_000 })).toBe(MAX_HIT_DAMAGE);
    const taken: number[] = [];
    for (let i = 0; i < 60; i++) {
      step(world, NEUTRAL_FRAME);
      if (hurt(world, creature, hit) > 0) taken.push(world.step);
    }
    expect(taken).toEqual([creature.mercy + 1]);
  });

  it('ends the run at no health, once', () => {
    const world = worldOf();
    world.creature.health = 10;
    expect(hurt(world, world.creature, hit)).toBe(10);
    expect(hurt(world, world.creature, hit)).toBe(0);
    expect(world.events.map((e) => e.type)).toEqual(['damaged', 'died', 'run_ended']);
    expect(world.ended).toBe('died');
  });

  it('kills an organism without ending the run', () => {
    const world = worldOf();
    const prey = biterAt(4, 4, {}, 3);
    prey.health = 5;
    hurt(world, prey, hit);
    expect(only(world.events, 'died')).toMatchObject([{ who: 3, by: 0 }]);
    expect(world.ended).toBeNull();
  });

  it('refuses a hit on the player without its warning', () => {
    const world = worldOf();
    expect(() => hurt(world, world.creature, { ...hit, warned: 1 - MIN_WARNING_STEPS })).toThrow(/warned/);
  });
});

/** A random pool with three random biters that chase the creature; returns the events, its radius and the hash. */
function chase(seed: number): { events: SimEvent[]; radius: number; hash: string } {
  const rng = new Rng(seed);
  const rock: [number, number][] = [];
  for (let i = 0; i < 14; i++) {
    const cell: [number, number] = [rng.int(0, 15), rng.int(0, 15)];
    if (Math.abs(cell[0] - 8) > 2 || Math.abs(cell[1] - 8) > 2) rock.push(cell);
  }
  const world = worldOf(rock, seed);
  const { creature, map } = world;
  setSizeClass(creature, world.body, rng.int(1, 3));
  creature.health = 1_000_000;
  const biters: Biter[] = [];
  while (biters.length < 3) {
    const warn = rng.int(0, 60); // under the floor too: the rules hold it whatever the data says
    const bite = {
      ...{ damage: rng.int(1, 60), warn, reach: rng.next() * 3 },
      ...{ lunge: rng.chance(0.1) ? 0 : rng.next() * 30, cooldown: warn },
    };
    const biter = biterAt(1 + rng.next() * 14, 1 + rng.next() * 14, bite, biters.length);
    biter.radius = 0.3 + rng.next();
    if (fitsAt(map, biter.x, biter.y, biter.radius)) biters.push(biter);
  }
  const events: SimEvent[] = [];
  let frame: InputFrame = NEUTRAL_FRAME;
  for (let i = 0; i < 1_500; i++) {
    if (rng.chance(0.05)) frame = { x: rng.int(-127, 127), y: rng.int(-127, 127), buttons: 0 };
    step(world, frame);
    for (const b of biters) {
      if (rng.chance(0.002)) stun(world, b, rng.int(1, 60));
      if (!isAttacking(b) && !isStunned(world, b)) {
        const dx = creature.x - b.x;
        const dy = creature.y - b.y;
        const length = Math.sqrt(dx * dx + dy * dy) || 1;
        b.vx = (dx / length) * 3;
        b.vy = (dy / length) * 3;
        moveCircle(map, b);
        startAttack(world, b, creature);
      }
      stepAttack(world, b, creature);
      if (!fitsAt(map, b.x, b.y, b.radius)) throw new Error(`seed ${seed}: a biter in rock`);
    }
    events.push(...world.events);
  }
  const h = new Hasher().str(hashWorld(world)).num(creature.radius);
  for (const b of biters) {
    h.num(b.x).num(b.y).u32(b.stunnedUntil);
    hashAttack(h, b.attack);
  }
  return { events, radius: creature.radius, hash: h.digest() };
}

/** How far a point is from the lane a warning showed: past 0, outside. Not the code under test. */
function outside(w: Event<'warning_started'>, x: number, y: number): number {
  const ux = dcos(w.angle);
  const uy = dsin(w.angle);
  const along = Math.min(Math.max((x - w.x) * ux + (y - w.y) * uy, 0), w.reach);
  const dx = x - (w.x + ux * along);
  const dy = y - (w.y + uy * along);
  return Math.sqrt(dx * dx + dy * dy) - w.radius;
}

describe('the warning rule, over 120 random chases', () => {
  it('no hit without its warning, none outside the shown reach, none in the mercy steps', () => {
    const [body] = CONTENT.bodies;
    let hits = 0;
    let missed = 0;
    for (let seed = 0; seed < 120; seed++) {
      const { events, radius } = chase(seed);
      const open = new Map<number, Event<'warning_started'>>();
      let last = Number.NEGATIVE_INFINITY;
      for (const e of events) {
        if (e.type === 'warning_started') {
          if (open.has(e.who)) missed += 1;
          open.set(e.who, e);
        } else if (e.type === 'damaged') {
          const warning = open.get(e.by);
          if (!warning) throw new Error(`seed ${seed}, step ${e.step}: a hit without a warning of its own`);
          open.delete(e.by);
          expect(e.step - warning.step).toBeGreaterThanOrEqual(Math.max(warning.steps, MIN_WARNING_STEPS));
          expect(outside(warning, e.x, e.y)).toBeLessThanOrEqual(radius + 1e-9);
          expect(e.amount).toBeLessThanOrEqual(MAX_HIT_DAMAGE);
          expect(e.step - last).toBeGreaterThan(body?.invulnerable as number);
          last = e.step;
          hits += 1;
        }
      }
    }
    // Both happened often enough to mean something.
    expect(hits).toBeGreaterThan(200);
    expect(missed).toBeGreaterThan(200);
  });

  it('equal seeds give equal hashes', () => {
    for (let seed = 0; seed < 5; seed++) expect(chase(seed).hash).toBe(chase(seed).hash);
    expect(chase(1).hash).not.toBe(chase(2).hash);
  });
});
