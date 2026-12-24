// Scripted players (docs/systems/balance.md): sources of frames, like a device or a log. They
// read the world a person sees, late as a person does, and never write it; their chance is a stream of their own.
import { dcos, dsin, PI, Rng } from '@eb/shared';
import { type Family, STEPS_PER_SECOND } from '@eb/shared/schemas';
import { mayEat } from '../feed';
import { type InputFrame, NEUTRAL_FRAME, quantizeMove } from '../input';
import { objectiveProgress } from '../objective';
import { type Dweller, isBiter } from '../organisms/organism';
import { sees } from '../organisms/sight';
import { isBursting } from '../organisms/spores';
import type { World } from '../world';
import { lengthOf, roomFor, Ways } from './way';

export interface Player {
  /** The frame for the world's next step. */
  frame(world: World): InputFrame;
}

/** How a scripted player plays. */
export interface Profile {
  /** Steps between two decisions, and how long a warning is on before it reacts to it. */
  readonly look: number;
  readonly reaction: number;
  /** Swims out of a lane that is shown. */
  readonly dodges: boolean;
  /** Keeps this far from whoever may hunt it, edge to edge (u); 0 does not care. */
  readonly fear: number;
  /** Swims for the nearest food; else to a place at random. */
  readonly feeds: boolean;
  /** Once the goal is all that is left, food this near (u) still comes first. */
  readonly strays: number;
  /** How much it likes a card of a family; 0 when left out. Null takes any. */
  readonly likes: Readonly<Partial<Record<Family, number>>> | null;
}

export const PROFILES = {
  /** Keeps away from hunters, prefers what protects it and goes to the goal as soon as it may. */
  cautious: {
    ...{ look: 6, reaction: 12, dodges: true, fear: 3, feeds: true, strays: 0 },
    likes: { defense: 3, mobility: 2, energy: 1 },
  },
  /** Always the nearest food; it heeds a hunter only once it warns, and not at once. */
  greedy: {
    ...{ look: 6, reaction: 24, dodges: true, fear: 0, feeds: true, strays: 6 },
    likes: { absorption: 3, energy: 2, mobility: 1 },
  },
  /** Swims here and there, takes any card, sees no danger; it only follows the way to the goal. */
  random: { look: 12, reaction: 0, dodges: false, fear: 0, feeds: false, strays: 0, likes: null },
} as const satisfies Record<string, Profile>;
export type ProfileName = keyof typeof PROFILES;

/** Directions it weighs when danger is near. */
const DIRECTIONS = 16;
/** It judges a direction by where it would be after so many seconds. */
const AHEAD = [0.2, 0.5] as const;
/** Clear of a lane by this much (u). */
const CLEARANCE = 0.2;
/** It gives a target up after so many steps, and leaves it alone for as many. */
const PATIENCE = 600;
/** It slows down over the last bit to the goal's middle (u). */
const SETTLE = 1;

interface Target {
  readonly key: string;
  readonly x: number;
  readonly y: number;
  /** The place counts as reached from this far (u). */
  readonly reach: number;
}

class Scripted implements Player {
  private readonly profile: Profile;
  private readonly rng: Rng;
  private readonly left = new Map<string, number>();
  /** Its ways by its radius, and where the last asked for start. */
  private readonly ways = new Map<number, Ways>();
  private from = '';
  private last: InputFrame = NEUTRAL_FRAME;
  private target: Target | null = null;
  private since = 0;

  constructor(profile: Profile, seed: number) {
    this.profile = profile;
    this.rng = new Rng(seed).fork('player');
  }

  frame(world: World): InputFrame {
    if (world.offer) return { ...NEUTRAL_FRAME, choose: this.choose(world) };
    if (world.step % this.profile.look === 0) this.last = { ...NEUTRAL_FRAME, ...this.steer(world) };
    return this.last;
  }

  /** The card it likes most, the first of equals. */
  private choose({ offer }: World): number {
    const cards = offer ?? [];
    const { likes } = this.profile;
    if (!likes) return this.rng.int(0, cards.length - 1);
    const liked = cards.map(({ mutation: { family } }) => likes[family] ?? 0);
    return liked.indexOf(Math.max(...liked));
  }

  /** The ways from the cell it is in, found anew only in another cell or size. */
  private waysFrom({ creature: c, map }: World): Ways {
    const key = `${Math.floor(c.x)},${Math.floor(c.y)},${c.radius}`;
    let ways = this.ways.get(c.radius);
    if (!ways) {
      ways = new Ways(map, roomFor(map, c.radius), c);
      this.ways.set(c.radius, ways);
    } else if (key !== this.from) ways.startFrom(c);
    this.from = key;
    return ways;
  }

  private steer(world: World): { x: number; y: number } {
    const { creature: c } = world;
    const ways = this.waysFrom(world);
    const target = this.aim(world, ways);
    let want = { x: 0, y: 0 };
    if (target) {
      const { x, y, reach } = target;
      const way = ways.near(target, reach);
      // In reach of it the last bit is straight: the way ends on a point beside it.
      const near = lengthOf(x - c.x, y - c.y) <= reach + 0.5;
      // Wedged between two rocks no way is found: it wriggles until it is out.
      if (!way && !near) {
        const angle = this.rng.range(-PI, PI);
        return quantizeMove(dcos(angle), dsin(angle));
      }
      const to = way && !near ? ways.toward(way.point, c) : { x, y };
      // On the way it swims no farther than the next turn before it looks again; food it swims through.
      const slow = !near
        ? (c.speed * this.profile.look) / STEPS_PER_SECOND
        : target.key === 'goal'
          ? SETTLE
          : 0.01;
      const length = Math.max(slow, lengthOf(to.x - c.x, to.y - c.y));
      want = { x: (to.x - c.x) / length, y: (to.y - c.y) / length };
    }
    const move = this.avoid(world, want);
    return quantizeMove(move.x, move.y);
  }

  /** What it swims for: the goal when that is all that is left, else food, else anywhere. */
  private aim(world: World, ways: Ways): Target | null {
    const { map, step, creature: c } = world;
    const { feeds, strays } = this.profile;
    const toGoal = objectiveProgress(world)?.kind === 'reach_goal';
    const goal: Target = { key: 'goal', x: map.goal.x + 0.5, y: map.goal.y + 0.5, reach: 1 };
    if (this.target && step - this.since > PATIENCE) {
      this.left.set(this.target.key, step + PATIENCE);
      this.target = null;
    }
    let next: Target | null;
    if (feeds) next = this.food(world, ways, toGoal ? strays : Number.POSITIVE_INFINITY) ?? goal;
    else if (toGoal) next = goal;
    else {
      const there = this.target && lengthOf(this.target.x - c.x, this.target.y - c.y) < 1;
      next = this.target && !there ? this.target : this.anywhere(world, ways);
    }
    if (next?.key !== this.target?.key) this.since = step;
    this.target = next;
    return next;
  }

  /** The nearest food it may eat, by the way there; what a hunter it fears lies near is left. */
  private food(world: World, ways: Ways, most: number): Target | null {
    const { creature: c, food, organisms, step } = world;
    const { fear } = this.profile;
    const feared = fear > 0 ? hunters(world) : [];
    const all: (Target & { readonly straight: number })[] = [];
    const add = (key: string, x: number, y: number, radius: number) => {
      const straight = lengthOf(x - c.x, y - c.y);
      if (straight < most && (this.left.get(key) ?? 0) <= step)
        all.push({ key, x, y, reach: c.radius + c.feedRadius + radius, straight });
    };
    for (const [i, kind] of food.kinds.entries())
      if (food.left[i] !== 0 && mayEat(c, kind))
        add(`food:${i}`, food.x[i] as number, food.y[i] as number, kind.radius);
    for (const o of organisms) if (o.health > 0 && mayEat(c, o)) add(`organism:${o.who}`, o.x, o.y, o.radius);
    // From the nearest in a straight line on: no way is shorter than that, so the search for ways ends early.
    const order = [...all.entries()].sort(([i, a], [j, b]) => a.straight - b.straight || i - j);
    let best = -1;
    let least = most;
    for (const [i, { x, y, reach, straight }] of order) {
      if (straight > least) break;
      const way = ways.near({ x, y }, reach, least);
      if (!way) continue;
      const length = Math.max(straight, way.length);
      // Of equals the first in the world.
      if (length > least || (length === least && i > best)) continue;
      if (feared.some((o) => gap(o, x, y, c.radius) < fear)) continue;
      least = length;
      best = i;
    }
    return all[best] ?? null;
  }

  private anywhere({ map }: World, ways: Ways): Target | null {
    for (let i = 0; i < 100; i++) {
      const x = this.rng.int(0, map.width - 1) + 0.5;
      const y = this.rng.int(0, map.height - 1) + 0.5;
      if (ways.near({ x, y }, 0.5)) return { key: `place:${x},${y}`, x, y, reach: 0.5 };
    }
    return null;
  }

  /** The wanted move, or the direction nearest to it that leads out of the danger it sees. */
  private avoid(world: World, want: { x: number; y: number }): { x: number; y: number } {
    const { creature: c, step } = world;
    const { dodges, fear, reaction } = this.profile;
    if (!dodges) return want;
    const near = hunters(world).filter((o) => {
      const { phase, warned } = o.attack;
      const lane = (phase === 'warn' || phase === 'lunge') && step - warned >= reaction;
      return (
        lane || (fear > 0 && gap(o, c.x, c.y, c.radius) < fear * 2 && sees(world.map, o.x, o.y, c.x, c.y))
      );
    });
    // What bursts on touch: it does not swim into it; its cloud once it swells; a berth like a hunter's for who fears.
    const spores = world.organisms.filter((o) => {
      if (o.health <= 0 || (o.kind.onTouch?.damage ?? 0) <= 0) return false;
      if (isBursting(o)) return step - o.swellFrom >= reaction;
      return gap(o, c.x, c.y, c.radius) < Math.max(fear * 2, AHEAD[1] * c.speed);
    });
    if (near.length === 0 && spores.length === 0) return want;
    const danger = (move: { x: number; y: number }): number => {
      let sum = 0;
      for (const seconds of AHEAD) {
        const x = c.x + move.x * c.speed * seconds;
        const y = c.y + move.y * c.speed * seconds;
        if (sees(world.map, c.x, c.y, x, y)) {
          for (const o of near) sum += threat(o, x, y, c.radius, fear);
          for (const o of spores) sum += cloudThreat(o, x, y, c.radius, fear);
        } else sum += 1;
      }
      return sum;
    };
    let best = want;
    let least = danger(want) * 4;
    for (let i = 0; i < DIRECTIONS; i++) {
      const angle = (i * 2 * PI) / DIRECTIONS;
      const move = { x: dcos(angle), y: dsin(angle) };
      const cost = danger(move) * 4 + 1 - (move.x * want.x + move.y * want.y);
      if (cost >= least) continue;
      least = cost;
      best = move;
    }
    return best;
  }
}

/** Whoever may hunt the creature now, by diet and size. */
function hunters({ organisms, creature }: World): Dweller[] {
  const prey = { food: 'organism', sizeClass: creature.sizeClass } as const;
  return organisms.filter(
    (o) => o.health > 0 && isBiter(o) && mayEat({ diet: o.kind.diet, sizeClass: o.sizeClass }, prey),
  );
}

/** From edge to edge (u). */
function gap(o: Dweller, x: number, y: number, radius: number): number {
  return lengthOf(o.x - x, o.y - y) - o.radius - radius;
}

/** How bad a place is: in the lane that is shown 1 and more, nearer than it likes up to 1. */
function threat(o: Dweller, x: number, y: number, radius: number, fear: number): number {
  const { phase, x: ax, y: ay, angle } = o.attack;
  let sum = 0;
  if (o.bite && (phase === 'warn' || phase === 'lunge')) {
    const [dx, dy] = [dcos(angle), dsin(angle)];
    const along = Math.min(Math.max((x - ax) * dx + (y - ay) * dy, 0), o.bite.reach);
    const off = lengthOf(x - ax - dx * along, y - ay - dy * along);
    const clearance = o.radius + radius + CLEARANCE;
    if (off < clearance) sum += 2 - off / clearance;
  }
  if (fear > 0) sum += Math.max(0, 1 - gap(o, x, y, radius) / fear);
  return sum;
}

/** How bad a place is near what bursts: touching it, or in its cloud once it swells, 1 and more; nearer than it likes up to 1. */
function cloudThreat(o: Dweller, x: number, y: number, radius: number, fear: number): number {
  let sum = 0;
  const clearance = (isBursting(o) ? (o.kind.onTouch?.radius ?? 0) : o.radius) + radius + CLEARANCE;
  const off = lengthOf(o.x - x, o.y - y);
  if (off < clearance) sum += 2 - off / clearance;
  if (fear > 0) sum += Math.max(0, 1 - gap(o, x, y, radius) / fear);
  return sum;
}

/** The player of a run: the same profile, seed and world give the same frames. */
export function createPlayer(profile: Profile, seed: number): Player {
  return new Scripted(profile, seed);
}
