// Random pools and random runs that watch every organism. For tests only.
import type { Rng } from '@eb/shared';
import { Rng as Random } from '@eb/shared';
import { isAttacking } from '../attack/attack';
import { CONTENT, MAPS } from '../golden/fixture';
import { type InputFrame, NEUTRAL_FRAME } from '../input';
import { fitsAt } from '../move/circle';
import { step } from '../step';
import { createWorld, type WorldMap } from '../world';
import { isBiter } from './organism';

/**
 * Every so many steps each organism must have been somewhere this far (u) from where it was. What drifts
 * (under 1 u per second) may turn about between two rocks for longer.
 */
const WINDOW = 600;
const DRIFT_WINDOW = 1_800;
const SOMEWHERE = 0.5;

/** The living pool with up to 40 more rocks, none beside the start, and dens at some homes. */
export function poolOf(rng: Rng): WorldMap {
  const base = MAPS.living_pool as WorldMap;
  const cells = Array.from(base.cells);
  for (let i = rng.int(0, 40); i > 0; i--) {
    const x = rng.int(1, base.width - 2);
    const y = rng.int(1, base.height - 2);
    const taken = [base.start, ...base.homes, ...base.spots].some(
      (c) => Math.abs(c.x - x) <= 1 && Math.abs(c.y - y) <= 1,
    );
    if (!taken) cells[y * base.width + x] = 1;
  }
  return { ...base, cells };
}

/** Plays a run with random input; throws when an organism is stuck, in rock or beyond its territory. */
export function play(seed: number, steps: number, seen: { bites: number; hunted: number }): void {
  const rng = new Random(`pool ${seed}`);
  const world = createWorld({ map: poolOf(rng), content: CONTENT, seed });
  // It lives on, so that every run is as long and the biters stay busy.
  world.creature.health = 1_000_000;
  const { organisms, map } = world;
  const from = organisms.map((o) => ({ x: o.x, y: o.y, far: 0 }));
  let frame: InputFrame = NEUTRAL_FRAME;
  for (let i = 1; i <= steps; i++) {
    if (rng.chance(0.03)) frame = { x: rng.int(-127, 127), y: rng.int(-127, 127), buttons: 0 };
    step(world, frame);
    for (const e of world.events) {
      if (e.type === 'damaged') seen.bites++;
      if (e.type === 'died') seen.hunted++;
    }
    for (const o of organisms) {
      if (o.health <= 0) continue;
      const fail = (why: string) => new Error(`seed ${seed}, step ${i}: ${o.id} ${o.who} ${why}`);
      if (!fitsAt(map, o.x, o.y, o.radius)) throw fail('is in rock');
      const den = Math.sqrt((o.x - o.denX) * (o.x - o.denX) + (o.y - o.denY) * (o.y - o.denY));
      if (den > o.range + 1e-9) throw fail(`is ${den} u from its den`);
      const f = from[o.who] as { x: number; y: number; far: number };
      f.far = Math.max(f.far, Math.abs(o.x - f.x), Math.abs(o.y - f.y));
      if (i % (o.kind.speed < 1 ? DRIFT_WINDOW : WINDOW) !== 0) continue;
      if (f.far < SOMEWHERE && !(isBiter(o) && isAttacking(o))) throw fail(`is stuck at ${o.x}, ${o.y}`);
      from[o.who] = { x: o.x, y: o.y, far: 0 };
    }
  }
}
