// What the HUD shows of a world, as a little plain data (docs/systems/hud.md#the-hud). Rounded here, so what
// looks the same is the same and draws nothing anew.
import {
  type Dweller,
  isAttacking,
  isBiter,
  mayEat,
  objectiveProgress,
  PLAYER,
  type World,
} from '@eb/game-core';
import { type EcoEvent, type Lesson, STEPS_PER_SECOND } from '@eb/shared/schemas';
import { type Box, edgeOf, isInside, type Point, within } from './edge';
import type { Find } from './find';
import { type Mark, markOf } from './lesson';

/** An arrow at the edge: something out of view hunts the creature, or already warns that it will lunge. */
export interface Threat {
  readonly who: number;
  readonly state: 'hunting' | 'warning';
  /** Its place in the window (px) and where it points (degrees, 0 is right, clockwise). */
  readonly x: number;
  readonly y: number;
  readonly angle: number;
}

/** The way on for the objective, when that is out of view: the goal in its step, before it the nearest food. */
export interface Compass {
  readonly to: 'goal' | 'food';
  /** Another target is another key: the arrow jumps there, it does not sweep over the pool. */
  readonly key: string;
  readonly x: number;
  readonly y: number;
  readonly angle: number;
}

/** The event of the pool now, from its warning to its end: its text keys, and how soon it begins or ends. */
export interface EventBanner {
  readonly id: string;
  readonly name: string;
  readonly hint: string;
  readonly kind: EcoEvent['effect']['kind'];
  readonly phase: 'warned' | 'begun';
  /** Whole seconds until it begins (warned) or ends (begun); never 0 while it lasts. */
  readonly seconds: number;
}

/** A migration out of view: where it enters while it warns, then the nearest it brought while none is in view. */
export interface EventArrow {
  readonly id: string;
  readonly x: number;
  readonly y: number;
  readonly angle: number;
}

/** The label of a rare find: over its place (px), and whole in the window. */
export interface FindLabel {
  readonly key: string;
  readonly name: string;
  readonly x: number;
  readonly y: number;
}

/** Half the widest label, and its height over its place (hud.css). */
const LABEL = { half: 100, height: 88 };

export interface HudState {
  readonly health: { readonly now: number; readonly of: number };
  /** Energy since the last threshold toward the next one; `times` thresholds are passed. */
  readonly evolution: { readonly now: number; readonly of: number; readonly times: number };
  readonly objective: ReturnType<typeof objectiveProgress>;
  readonly threats: readonly Threat[];
  readonly compass: Compass | null;
  /** The name keys of the creature's synergies, in the order they turned on. */
  readonly synergies: readonly string[];
  readonly event: EventBanner | null;
  readonly eventArrow: EventArrow | null;
  readonly find: FindLabel | null;
  /** Round what the lesson that shows is about, when that is in the pool. */
  readonly mark: Mark | null;
}

/** What the arrows need to know of the window: all of it, the part they keep to, and where a place is drawn. */
export interface Sight {
  readonly window: Box;
  readonly edge: Box;
  place(x: number, y: number, height: number): Point;
}

function threatens(d: Dweller): Threat['state'] | null {
  if (d.health <= 0 || d.prey !== PLAYER) return null;
  return isBiter(d) && isAttacking(d) ? 'warning' : 'hunting';
}

function threatsOf(world: World, sight: Sight): Threat[] {
  const { creature: c } = world;
  const threats: Threat[] = [];
  if (world.ended !== null) return threats;
  for (const d of world.organisms) {
    const state = threatens(d);
    if (!state) continue;
    const at = sight.place(d.x, d.y, d.radius);
    if (isInside(sight.window, at)) continue;
    threats.push({ who: d.who, state, ...edgeOf(sight.edge, sight.place(c.x, c.y, c.radius), at) });
  }
  return threats;
}

/** The nearest food the creature may eat now, or null as soon as any is in view. */
function foodOutOfView({ creature: c, food, organisms }: World, sight: Sight) {
  let nearest: { key: string; at: Point } | null = null;
  let least = Number.POSITIVE_INFINITY;
  /** False once it is in view. */
  const weigh = (key: string, x: number, y: number, radius: number): boolean => {
    const at = sight.place(x, y, radius);
    if (isInside(sight.window, at)) return false;
    const far = (x - c.x) ** 2 + (y - c.y) ** 2;
    if (far < least) {
      least = far;
      nearest = { key, at };
    }
    return true;
  };
  for (const [i, kind] of food.kinds.entries()) {
    if (food.left[i] === 0 || !mayEat(c, kind)) continue;
    if (!weigh(`food:${i}`, food.x[i] as number, food.y[i] as number, kind.radius)) return null;
  }
  for (const o of organisms) {
    if (o.health <= 0 || !mayEat(c, o)) continue;
    if (!weigh(`organism:${o.who}`, o.x, o.y, o.radius)) return null;
  }
  return nearest as { key: string; at: Point } | null;
}

function compassOf(world: World, sight: Sight): Compass | null {
  const { creature: c, map, ended } = world;
  const step = objectiveProgress(world);
  if (ended !== null || !step) return null;
  const from = sight.place(c.x, c.y, c.radius);
  if (step.kind === 'reach_goal') {
    const at = sight.place(map.goal.x + 0.5, map.goal.y + 0.5, 0);
    if (isInside(sight.window, at)) return null;
    return { to: 'goal', key: 'goal', ...edgeOf(sight.edge, from, at) };
  }
  const food = foodOutOfView(world, sight);
  return food && { to: 'food', key: food.key, ...edgeOf(sight.edge, from, food.at) };
}

function findOf(find: Find, { window, edge, place }: Sight): FindLabel {
  const at = place(find.x, find.y, 2 * find.radius);
  return {
    key: find.key,
    name: find.name,
    x: Math.round(within(at.x, window.left + LABEL.half, window.right - LABEL.half)),
    y: Math.round(within(at.y, edge.top + LABEL.height, edge.bottom)),
  };
}

/** None while an offer is open: the pool stands still, and on a phone on its side it would lie over a card. */
function eventOf({ director: { now }, step, ended, offer }: World): EventBanner | null {
  if (!now || ended !== null || offer !== null) return null;
  const { id, name, hint, effect } = now.event;
  const until = now.begun ? now.ends : now.begins;
  const seconds = Math.max(1, Math.ceil((until - step) / STEPS_PER_SECOND));
  return { id, name, hint, kind: effect.kind, phase: now.begun ? 'begun' : 'warned', seconds };
}

function eventArrowOf(world: World, sight: Sight): EventArrow | null {
  const { director, creature: c, ended } = world;
  const { now } = director;
  if (!now || ended !== null || now.event.effect.kind !== 'migration') return null;
  const { organism } = now.event.effect;
  let target: Point | null = null;
  if (!now.begun) target = sight.place(now.x, now.y, 0);
  else {
    let least = Number.POSITIVE_INFINITY;
    for (const d of world.organisms) {
      if (d.health <= 0 || d.visit !== 'visits' || d.id !== organism) continue;
      const at = sight.place(d.x, d.y, d.radius);
      if (isInside(sight.window, at)) return null;
      const far = (d.x - c.x) ** 2 + (d.y - c.y) ** 2;
      if (far < least) {
        least = far;
        target = at;
      }
    }
  }
  if (!target || isInside(sight.window, target)) return null;
  return { id: now.event.id, ...edgeOf(sight.edge, sight.place(c.x, c.y, c.radius), target) };
}

function evolutionOf({ body, creature, evolutions, offer }: World): HudState['evolution'] {
  const from = body.evolveAt[evolutions - 1] ?? 0;
  const to = body.evolveAt[evolutions];
  // Full while the choice is open, and for good after the last threshold.
  if (offer !== null || to === undefined) return { now: 1, of: 1, times: evolutions };
  return { now: Math.floor(Math.max(0, creature.energy - from)), of: to - from, times: evolutions };
}

/** Without a `sight` (nothing is drawn yet) there are no arrows. */
export function hudOf(
  world: World,
  sight: Sight | null,
  find: Find | null = null,
  lights: Lesson['lights'] | null = null,
): HudState {
  const { health, maxHealth } = world.creature;
  const objective = objectiveProgress(world);
  return {
    // Never 0 while it lives.
    health: { now: Math.max(0, Math.ceil(health)), of: Math.ceil(maxHealth) },
    evolution: evolutionOf(world),
    objective: objective && { ...objective, now: Math.floor(objective.now) },
    threats: sight ? threatsOf(world, sight) : [],
    compass: sight && compassOf(world, sight),
    synergies: world.creature.synergies.map((s) => s.name),
    event: eventOf(world),
    eventArrow: sight && eventArrowOf(world, sight),
    find: sight && find && world.offer === null ? findOf(find, sight) : null,
    mark: sight && lights && markOf(world, sight, lights),
  };
}
