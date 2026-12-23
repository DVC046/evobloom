import { Rng } from '@eb/shared';
import type { Organism } from '@eb/shared/schemas';
import { describe, expect, it } from 'vitest';
import { CONTENT, MAPS, WHOLE } from '../golden/fixture';
import { hashWorld } from '../hash';
import { type InputFrame, isInputFrame } from '../input';
import { encodeLog } from '../log';
import { fitsAt } from '../move/circle';
import { run } from '../run';
import { step } from '../step';
import { createWorld, type World, type WorldMap } from '../world';
import { playRun } from './play';
import { createPlayer, PROFILES, type ProfileName } from './player';
import { roomFor, Ways } from './way';

const MAP = MAPS.living_pool as WorldMap;
const names = Object.keys(PROFILES) as ProfileName[];

describe('ways', () => {
  const body = { x: MAP.start.x + 0.5, y: MAP.start.y + 0.5 };
  const goal = { x: MAP.goal.x + 0.5, y: MAP.goal.y + 0.5 };

  it.each([0.5, 1.25, 1.6])('lead a body of %s u to the goal, clear of rock', (radius) => {
    const at = { ...body, radius };
    const room = roomFor(MAP, radius);
    for (let i = 0; i < 100 && Math.hypot(goal.x - at.x, goal.y - at.y) > 1; i++) {
      const ways = new Ways(MAP, room, at);
      const way = ways.near(goal, 1);
      expect(way).not.toBeNull();
      if (way) Object.assign(at, ways.toward(way.point, at));
      expect(fitsAt(MAP, at.x, at.y, radius)).toBe(true);
    }
    expect(Math.hypot(goal.x - at.x, goal.y - at.y)).toBeLessThanOrEqual(1);
  });

  it('do not lead into rock', () => {
    const ways = new Ways(MAP, roomFor(MAP, 0.5), body);
    expect(ways.near({ x: 0.5, y: 0.5 }, 0.5)).toBeNull();
  });

  it('are the same however little was searched, also from a second start, and none longer than asked', () => {
    const room = roomFor(MAP, 0.5);
    const whole = new Ways(MAP, room, body);
    // In rock: it searches everything before it gives up.
    whole.near({ x: 0.5, y: 0.5 }, 0.5);
    const again = new Ways(MAP, room, goal);
    again.near(body, 1);
    again.startFrom(body);
    let found = 0;
    for (let i = 0; i < MAP.width * MAP.height; i += 7) {
      const place = { x: (i % MAP.width) + 0.5, y: Math.floor(i / MAP.width) + 0.5 };
      const way = whole.near(place, 0.5);
      expect(new Ways(MAP, room, body).near(place, 0.5)).toEqual(way);
      expect(again.near(place, 0.5)).toEqual(way);
      if (!way) continue;
      found += 1;
      expect(new Ways(MAP, room, body).near(place, 0.5, way.length)).toEqual(way);
      expect(new Ways(MAP, room, body).near(place, 0.5, way.length - 0.25)).toBeNull();
    }
    expect(found).toBeGreaterThan(10);
  });
});

describe('scripted players', () => {
  const world = (seed: number): World => createWorld({ map: MAP, content: WHOLE, seed });

  it.each(names)('%s: frames as a device gives them, the same each time, and a log that replays', (name) => {
    const frames: InputFrame[] = [];
    const w = world(3);
    const { summary } = playRun(w, {
      player: createPlayer(PROFILES[name], 3),
      most: 20_000,
      onStep: (_, frame) => frames.push(frame),
    });
    expect(summary.outcome).not.toBeNull();
    expect(frames.every(isInputFrame)).toBe(true);
    const again = run({ map: MAP, content: WHOLE, seed: 3, log: encodeLog(frames) });
    expect(hashWorld(again)).toBe(hashWorld(w));
    const second = world(3);
    playRun(second, { player: createPlayer(PROFILES[name], 3), most: 20_000 });
    expect(hashWorld(second)).toBe(hashWorld(w));
  });

  it('asking for a frame changes nothing in the world', () => {
    const w = world(5);
    for (const name of names) {
      const before = hashWorld(w);
      const player = createPlayer(PROFILES[name], 5);
      for (let i = 0; i < 20; i++) player.frame(w);
      expect(hashWorld(w)).toBe(before);
    }
  });

  it('the cautious and the greedy take the card they like, the random one any', () => {
    const [fin, shell, pore] = WHOLE.mutations;
    const offer = [fin, shell, pore].map((mutation) => ({ mutation: mutation as never, rank: 1 }));
    const choice = (name: ProfileName, seed: number) => {
      const w = world(1);
      w.offer = offer;
      return createPlayer(PROFILES[name], seed).frame(w).choose;
    };
    expect(choice('cautious', 1)).toBe(1);
    expect(choice('greedy', 1)).toBe(2);
    const rng = new Rng(1);
    const any = new Set(Array.from({ length: 40 }, () => choice('random', rng.int(0, 1_000_000))));
    expect([...any].sort()).toEqual([0, 1, 2]);
  });

  it('only who dodges leaves the lane that a hunter shows', () => {
    const SIZE = 32;
    const open: WorldMap = {
      ...{ width: SIZE, height: SIZE, start: { x: 15, y: 15 }, goal: { x: 15, y: 15 }, cols: 2 },
      ...{ cells: Array(SIZE * SIZE).fill(0), spots: [], modules: Array(4).fill(null) },
      homes: [{ kind: 'hunter', x: 13, y: 15 }],
    };
    const stalker = CONTENT.organisms[1] as Organism;
    const biome = { ...CONTENT.biome, populations: [{ organism: stalker.id, min: 1, max: 1 }] };
    const hits = (name: ProfileName | null) => {
      const w = createWorld({ map: open, content: { ...CONTENT, organisms: [stalker], biome }, seed: 1 });
      const player = name && createPlayer(PROFILES[name], 1);
      let hurt = 0;
      for (let i = 0; i < 200; i++) {
        step(w, player ? player.frame(w) : { x: 0, y: 0, buttons: 0 });
        hurt += w.events.filter((e) => e.type === 'damaged').length;
      }
      return hurt;
    };
    expect(hits(null)).toBeGreaterThan(0);
    expect(hits('cautious')).toBe(0);
    expect(hits('greedy')).toBe(0);
  });
});
