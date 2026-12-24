import { type Effect, Mutation } from '@eb/shared/schemas';
import { describe, expect, it } from 'vitest';
import { setSizeClass } from '../creature/creature';
import { hurt, PLAYER } from '../damage';
import type { Grown } from '../effects/stats';
import type { SimEvent } from '../events';
import { CONTENT, MAPS } from '../golden/fixture';
import { hashWorld } from '../hash';
import { type InputFrame, NEUTRAL_FRAME } from '../input';
import { encodeLog } from '../log';
import { run } from '../run';
import { step } from '../step';
import { type Content, createWorld, type World, type WorldMap } from '../world';
import { mutate } from './evolve';
import { drawOffer } from './offer';

type EffectIn = { kind: Effect['kind'] } & Record<string, unknown>;
const mutation = (id: string, ranks: EffectIn[][], more: object = {}) =>
  Mutation.parse({
    ...{
      id,
      name: `test.${id}.name`,
      hint: `test.${id}.hint`,
      clue: `test.${id}.clue`,
      blurb: `test.${id}.blurb`,
    },
    ...{ family: 'mobility', rarity: 'common', part: { asset: id, socket: 'rear' }, tags: ['test'] },
    ...{ nameRoot: 'test', unlock: 'start', ranks, ...more },
  });
const FIN = mutation('fin', [
  [
    { kind: 'stat', stat: 'speed', mul: 1.12 },
    { kind: 'burst_on_turn', angle: 90, boost: 1.6, steps: 18, cooldown: 60 },
  ],
]);
const SHELL = mutation(
  'shell',
  [
    [
      { kind: 'stat', stat: 'max_health', add: 25 },
      { kind: 'stat', stat: 'armor', add: 4 },
    ],
    [
      { kind: 'stat', stat: 'max_health', add: 45 },
      { kind: 'stat', stat: 'armor', add: 7 },
    ],
  ],
  { family: 'defense', part: { asset: 'shell', socket: 'skin' } },
);
const PORE = mutation('pore', [[{ kind: 'magnet', radius: 2, pull: 3 }]], {
  family: 'absorption',
  part: { asset: 'pore', socket: 'front' },
});
const ODD = mutation('odd', [[{ kind: 'stat', stat: 'growth', mul: 2 }]], {
  ...{ rarity: 'uncommon', family: 'energy', part: { asset: 'odd', socket: 'top' } },
});
const LATER = mutation('later', [[{ kind: 'diet', add: ['crystal'] }]]);

const [BODY] = CONTENT.bodies;
if (!BODY) throw new Error('the fixture has a body');
const EVOLVING: Content = {
  ...CONTENT,
  bodies: [{ ...BODY, evolveAt: [2, 4, 100] }],
  mutations: [FIN, SHELL, PORE, ODD, LATER],
};
const options = (seed = 7) => ({ map: MAPS.first_pool as WorldMap, content: EVOLVING, seed });

/** Open water with food at the given cells and the creature at (3, 5). */
function openWater(spots: readonly { x: number; y: number }[] = [], rock: readonly number[] = []): World {
  const cells = Array.from({ length: 256 }, (_, i) => (rock.includes(i) ? 1 : 0));
  const map: WorldMap = {
    ...{ width: 16, height: 16, cells, start: { x: 3, y: 5 }, goal: { x: 9, y: 9 }, homes: [] },
    ...{ spots: spots.map((s) => ({ kind: 'nutrient' as const, ...s })), cols: 1, modules: [null] },
  };
  return createWorld({ map, content: EVOLVING, seed: 1 });
}
const only = (...effects: EffectIn[]): Grown => ({ mutation: mutation('one', [effects]), rank: 1 });
const go = (x: number, y: number): InputFrame => ({ x, y, buttons: 0 });
const EAST = go(127, 0);
const SOUTH = go(0, 127);
const speedOf = ({ creature: c }: World) => Math.sqrt(c.vx * c.vx + c.vy * c.vy);

/** Gives energy and takes the step that opens the offer. */
function ready(world: World, energy = 2): SimEvent[] {
  world.creature.energy = energy;
  step(world, NEUTRAL_FRAME);
  return [...world.events];
}

describe('evolution', () => {
  it('opens an offer at the threshold, and waits for a frame that takes one of its cards', () => {
    const w = createWorld(options());
    expect(ready(w, 1).some((e) => e.type === 'evolution_ready')).toBe(false);
    const cards = (w.offer ?? []).length;
    expect(cards).toBe(0);
    const event = ready(w).find((e) => e.type === 'evolution_ready');
    expect(event).toMatchObject({ evolution: 1, step: 1 });
    expect(w.offer).toHaveLength(3);

    const before = hashWorld(w);
    for (const frame of [EAST, { ...EAST, choose: 3 }, { ...EAST, buttons: 1 }]) step(w, frame);
    expect([hashWorld(w), w.step, w.events]).toEqual([before, 2, []]);

    const card = w.offer?.[1] as Grown;
    step(w, { ...NEUTRAL_FRAME, choose: 1 });
    expect(w.offer).toBeNull();
    expect(w.step).toBe(3);
    expect(w.creature.mutations).toEqual([card]);
    expect(w.events[0]).toMatchObject({ type: 'mutated', step: 2, id: card.mutation.id, rank: 1 });
  });

  it('two thresholds crossed at once are two offers, one after the other', () => {
    const w = createWorld(options());
    ready(w, 50);
    step(w, { ...NEUTRAL_FRAME, choose: 0 });
    expect([w.evolutions, w.offer?.length]).toEqual([2, 3]);
    step(w, { ...NEUTRAL_FRAME, choose: 0 });
    expect([w.evolutions, w.offer]).toEqual([2, null]);
  });

  it('a threshold passes when nothing is left to grow', () => {
    const w = createWorld({ ...options(), content: { ...EVOLVING, mutations: [LATER] } });
    expect(ready(w).some((e) => e.type === 'evolution_ready')).toBe(false);
    expect([w.evolutions, w.offer]).toEqual([1, null]);
  });

  it('a choice in the log replays to the same creature, and another choice to another', () => {
    const play = (choose: number) => {
      const w = createWorld(options());
      const frames: InputFrame[] = [];
      for (let i = 0; i < 1500; i++) {
        const move = [EAST, SOUTH, go(-127, 0), go(0, -127)][Math.floor(i / 70) % 4] as InputFrame;
        const frame = w.offer ? { ...move, choose } : move;
        frames.push(frame);
        step(w, frame);
      }
      return { w, log: encodeLog(frames) };
    };
    const { w, log } = play(0);
    expect(w.creature.mutations.length).toBeGreaterThan(0);
    const again = run({ ...options(), log });
    expect(again.creature).toEqual(w.creature);
    expect(hashWorld(again)).toBe(hashWorld(w));
    expect(hashWorld(play(1).w)).not.toBe(hashWorld(w));
  });

  it('the starting adaptation is there from the first step', () => {
    const w = createWorld({ ...options(), start: { adaptation: 'shell' } });
    expect(w.creature.mutations).toEqual([{ mutation: SHELL, rank: 1 }]);
    expect([w.creature.health, w.creature.maxHealth, w.creature.armor]).toEqual([125, 125, 4]);
  });
});

describe('the offer', () => {
  it('is three different ones, first of commons, never one whose effects nothing plays', () => {
    const later = new Set<string>();
    for (let seed = 0; seed < 300; seed++) {
      const w = createWorld(options(seed));
      const first = drawOffer(w).map((g) => g.mutation);
      expect(new Set(first)).toEqual(new Set([FIN, SHELL, PORE]));
      w.evolutions = 1;
      const second = drawOffer(w).map((g) => g.mutation.id);
      expect(new Set(second).size).toBe(3);
      for (const id of second) later.add(id);
    }
    expect([...later].sort()).toEqual(['fin', 'odd', 'pore', 'shell']);
  });

  it('gives rarities by their weight', () => {
    const w = createWorld({ ...options(), content: { ...EVOLVING, mutations: [FIN, ODD] } });
    let common = 0;
    for (let i = 0; i < 6000; i++) if (drawOffer(w)[0]?.mutation === FIN) common += 1;
    expect(common / 6000).toBeCloseTo(6 / 9, 1);
  });

  it('offers what it has at the next rank, and not beyond the last', () => {
    const w = createWorld(options());
    w.evolutions = 1;
    mutate(w, { mutation: FIN, rank: 1 });
    mutate(w, { mutation: SHELL, rank: 1 });
    const offer = drawOffer(w);
    expect(offer).toHaveLength(3);
    expect(offer.find((g) => g.mutation === SHELL)?.rank).toBe(2);
    expect(offer.some((g) => g.mutation === FIN)).toBe(false);
  });
});

describe('stats', () => {
  const NUMBERS = {
    speed: 'speed',
    accel: 'accel',
    max_health: 'maxHealth',
    feed_radius: 'feedRadius',
    detection: 'detection',
    growth: 'growth',
    armor: 'armor',
  } as const;

  it.each(Object.entries(NUMBERS))('%s changes its number and nothing else', (stat, field) => {
    const w = openWater();
    const before = { ...w.creature };
    mutate(w, only({ kind: 'stat', stat, add: 0.5, mul: 1.5 }));
    const { mutations, health, ...after } = w.creature;
    const { mutations: _, health: full, ...was } = before;
    const changed = (before[field] + 0.5) * 1.5;
    // Detection is the distance in plain sight, and the one of now as long as nothing hides it.
    const fields = field === 'detection' ? { noticedAt: changed, detection: changed } : { [field]: changed };
    expect(after).toEqual({ ...was, ...fields });
    // A higher limit comes filled.
    expect(health).toBe(stat === 'max_health' ? (full + 0.5) * 1.5 : full);
  });

  it('hold over a growth, and a rank replaces the one before', () => {
    const w = openWater();
    mutate(w, { mutation: SHELL, rank: 1 });
    w.creature.health = 60;
    mutate(w, { mutation: SHELL, rank: 2 });
    setSizeClass(w.creature, w.body, 2);
    expect(w.creature).toMatchObject({ health: 80, maxHealth: 145, armor: 7, sizeClass: 2 });
    expect(w.creature.mutations).toHaveLength(1);
  });

  it('armour takes its part off a hit, down to nothing', () => {
    const w = openWater();
    mutate(w, { mutation: SHELL, rank: 1 });
    w.step = 100;
    const hit = { by: 0, id: 'x', x: 0, y: 0, warned: 0 };
    expect(hurt(w, w.creature, { ...hit, damage: 4 })).toBe(0);
    expect(w.creature.safeUntil).toBe(0);
    expect(hurt(w, w.creature, { ...hit, damage: 15 })).toBe(11);
    expect(w.creature.who).toBe(PLAYER);
  });
});

describe('burst_on_turn', () => {
  const BURST = { kind: 'burst_on_turn', angle: 90, boost: 1.6, steps: 18, cooldown: 60 } as const;
  /** Swims east to top speed with the effect; then each step's speed under `frames`. */
  function speeds(frames: readonly InputFrame[], effect: EffectIn = BURST): number[] {
    const w = openWater();
    mutate(w, only(effect));
    for (let i = 0; i < 20; i++) step(w, EAST);
    return frames.map((frame) => {
      step(w, frame);
      return speedOf(w);
    });
  }
  const fast = (list: readonly number[]) => list.filter((v) => v > 3.6 * 1.6 - 1e-9).length;

  it('a turn of its angle bursts at once, for its steps', () => {
    const list = speeds(Array(40).fill(SOUTH));
    expect(fast(list)).toBe(18);
    expect(fast(list.slice(0, 18))).toBe(18);
    expect(list.at(-1)).toBeCloseTo(3.6);
  });

  it('a lesser turn, and setting off from rest, do not', () => {
    expect(fast(speeds(Array(40).fill(go(90, 90))))).toBe(0);
    const still = Array(30).fill(NEUTRAL_FRAME);
    expect(fast(speeds([...still, ...Array(10).fill(go(-127, 0))]))).toBe(0);
  });

  it('a turn spread over a few steps counts, a slow one does not', () => {
    const sweep = (steps: number) =>
      Array.from({ length: steps }, (_, i) => {
        const angle = ((i + 1) / steps) * 120 * (Math.PI / 180);
        return go(Math.round(Math.cos(angle) * 127), Math.round(Math.sin(angle) * 127));
      });
    expect(fast(speeds(sweep(10)))).toBeGreaterThan(0);
    expect(fast(speeds(sweep(80)))).toBe(0);
  });

  it('comes again only after its cooldown', () => {
    const turns = (gap: number) => [...Array(gap).fill(SOUTH), ...Array(gap).fill(EAST)];
    expect(fast(speeds(turns(59)))).toBe(18);
    expect(fast(speeds(turns(60)))).toBe(36);
  });
});

describe('magnet', () => {
  const MAGNET = { kind: 'magnet', radius: 2, pull: 3 } as const;
  const waterWith = (at: { x: number; y: number }, rock?: readonly number[]) => {
    const w = openWater([at], rock);
    mutate(w, only(MAGNET));
    return w;
  };

  it('draws food in its radius at its speed, the grid follows, and it is eaten', () => {
    // From the centre 2.6 u: within 0.5 + 2 + the crumb's 0.15.
    const w = waterWith({ x: 5, y: 5 });
    w.food.x[0] = 3.5 + 2.6;
    w.food.grid.fill(w.food.x, w.food.y);
    step(w, NEUTRAL_FRAME);
    expect(w.food.x[0]).toBeCloseTo(6.1 - 3 / 60);
    expect(w.food.grid.near(w.food.x[0] as number, 5.5, 0)).toEqual([0]);
    for (let i = 0; i < 60; i++) step(w, NEUTRAL_FRAME);
    expect([w.food.left[0], w.creature.energy]).toEqual([0, 1]);
  });

  it('leaves what is farther, behind rock, or outside the diet', () => {
    const far = waterWith({ x: 6, y: 5 });
    const behind = waterWith({ x: 5, y: 5 }, [5 * 16 + 4]);
    const other = waterWith({ x: 5, y: 5 });
    other.creature.diet = ['algae'];
    for (const w of [far, behind, other]) {
      const x = w.food.x[0];
      for (let i = 0; i < 30; i++) step(w, NEUTRAL_FRAME);
      expect(w.food.x[0]).toBe(x);
    }
  });

  it('eaten away from its spot, it grows back at its spot', () => {
    const w = waterWith({ x: 5, y: 5 });
    for (let i = 0; i < 60; i++) step(w, NEUTRAL_FRAME);
    expect(w.food.left[0]).toBe(0);
    expect(w.food.x[0]).not.toBe(5.5);
    w.creature.y = 12;
    while (w.food.left[0] === 0) step(w, NEUTRAL_FRAME);
    expect([w.food.x[0], w.food.y[0]]).toEqual([5.5, 5.5]);
    expect(w.food.grid.near(5.5, 5.5, 0)).toEqual([0]);
  });
});
