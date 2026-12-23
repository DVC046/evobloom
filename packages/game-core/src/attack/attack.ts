// Attacks (docs/systems/ecosystem.md#attacks): warn, lunge, bite, cooldown. The warning fixes the lane of the
// lunge: the biter's own circle, carried straight ahead by its reach. It bites only by touch and never leaves
// the lane, so nothing outside what was shown is hit.
import { datan2, dcos, dsin } from '@eb/shared';
import { MIN_WARNING_STEPS, type Organism, STEPS_PER_SECOND } from '@eb/shared/schemas';
import { hurt, isStunned, type Living, type Stunnable } from '../damage';
import { emit } from '../events';
import type { Hasher } from '../hash';
import { fitsAt, MAX_MOVE, type Mover } from '../move/circle';
import type { World } from '../world';

export type AttackData = NonNullable<Organism['attack']>;

/** The order gives each phase its number in the hash. */
export const ATTACK_PHASES = ['idle', 'warn', 'lunge', 'bite', 'cooldown'] as const;
export type AttackPhase = (typeof ATTACK_PHASES)[number];

/** Steps the jaw stays shut after the snap, hit or miss. */
export const BITE_STEPS = 12;

export interface Attack {
  phase: AttackPhase;
  /** The step the phase began. */
  since: number;
  /** The step the last warning began. */
  warned: number;
  /** The lane: where the warning began (u), its direction (radians), and how far along it the lunge is (u). */
  x: number;
  y: number;
  angle: number;
  travel: number;
}

/** What attacks: an organism whose data has an `attack`. */
export interface Biter extends Living, Mover, Stunnable {
  /** Its content id. */
  readonly id: string;
  facing: number;
  readonly bite: AttackData;
  readonly attack: Attack;
}

type Circle = Pick<Living, 'x' | 'y' | 'radius'>;

export function createAttack(): Attack {
  return { phase: 'idle', since: 0, warned: 0, x: 0, y: 0, angle: 0, travel: 0 };
}

/** Do two circles come within `gap` of each other, the edge included? */
function within(a: Circle, b: Circle, gap: number): boolean {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const reach = a.radius + b.radius + gap;
  return dx * dx + dy * dy <= reach * reach;
}

function enter(world: World, attack: Attack, phase: AttackPhase): void {
  attack.phase = phase;
  attack.since = world.step;
}

/** While it attacks, `stepAttack` alone moves it. */
export function isAttacking({ attack: { phase } }: Biter): boolean {
  return phase === 'warn' || phase === 'lunge' || phase === 'bite';
}

/**
 * Starts the warning toward a prey within reach; false, and nothing happens, while the biter is busy,
 * resting or stunned, or the prey is too far. Whether it may eat the prey is the caller's to ask.
 */
export function startAttack(world: World, biter: Biter, prey: Living): boolean {
  const { attack: a, bite } = biter;
  if (a.phase !== 'idle' || biter.health <= 0 || isStunned(world, biter)) return false;
  if (!within(biter, prey, bite.reach)) return false;
  const { x, y, radius, who, id } = biter;
  if (prey.x !== x || prey.y !== y) biter.facing = datan2(prey.y - y, prey.x - x);
  enter(world, a, 'warn');
  a.warned = world.step;
  a.x = x;
  a.y = y;
  a.angle = biter.facing;
  a.travel = 0;
  const { angle } = a;
  emit(world, {
    type: 'warning_started',
    x,
    y,
    who,
    id,
    angle,
    radius,
    reach: bite.reach,
    steps: warnOf(bite),
  });
  return true;
}

/** The schema keeps the floor already; content that went round it still warns. */
function warnOf(bite: AttackData): number {
  return Math.max(bite.warn, MIN_WARNING_STEPS);
}

/** One step along the lane; the snap comes at the prey, at the lane's end or at rock. */
function lunge(world: World, biter: Biter, prey: Living | null): void {
  const { attack: a, bite, radius } = biter;
  const pace = Math.min(bite.lunge / STEPS_PER_SECOND, MAX_MOVE, radius / 2);
  const travel = Math.min(a.travel + pace, bite.reach);
  const x = a.x + dcos(a.angle) * travel;
  const y = a.y + dsin(a.angle) * travel;
  const stopped = pace <= 0 || travel >= bite.reach || !fitsAt(world.map, x, y, radius);
  if (fitsAt(world.map, x, y, radius)) {
    a.travel = travel;
    biter.x = x;
    biter.y = y;
  }
  const touches = prey !== null && within(biter, prey, 0);
  if (!touches && !stopped) return;
  enter(world, a, 'bite');
  if (!touches) return;
  const { who: by, id } = biter;
  hurt(world, prey, { damage: bite.damage, by, id, x: biter.x, y: biter.y, warned: a.warned });
}

/**
 * The attack's step, once for every biter. `prey` is what it went for, or null when that is gone: the lunge
 * then goes on and misses. A stun breaks the attack off, so the next one warns anew.
 */
export function stepAttack(world: World, biter: Biter, prey: Living | null): void {
  const { attack: a, bite } = biter;
  if (biter.health <= 0) return;
  if (isAttacking(biter)) {
    biter.vx = 0;
    biter.vy = 0;
    if (isStunned(world, biter)) enter(world, a, 'cooldown');
  }
  const elapsed = world.step - a.since;
  if (a.phase === 'warn' && elapsed >= warnOf(bite)) enter(world, a, 'lunge');
  if (a.phase === 'lunge') lunge(world, biter, prey);
  else if (a.phase === 'bite' && elapsed >= BITE_STEPS) enter(world, a, 'cooldown');
  else if (a.phase === 'cooldown' && elapsed >= bite.cooldown) enter(world, a, 'idle');
}

/** An attack's state in the world's hash. */
export function hashAttack(h: Hasher, a: Attack): void {
  h.u32(ATTACK_PHASES.indexOf(a.phase)).u32(a.since).u32(a.warned);
  h.num(a.x).num(a.y).num(a.angle).num(a.travel);
}
