// What the HUD shows of a world, as a little plain data (docs/systems/client.md#the-hud). Rounded here, so what
// looks the same is the same and draws nothing anew.
import { type Dweller, isAttacking, isBiter, objectiveProgress, PLAYER, type World } from '@eb/game-core';
import { type Box, edgeOf, isInside, type Point } from './edge';

/** An arrow at the edge: something out of view hunts the creature, or already warns that it will lunge. */
export interface Threat {
  readonly who: number;
  readonly state: 'hunting' | 'warning';
  /** Its place in the window (px) and where it points (degrees, 0 is right, clockwise). */
  readonly x: number;
  readonly y: number;
  readonly angle: number;
}

export interface HudState {
  readonly health: { readonly now: number; readonly of: number };
  /** Energy since the last threshold toward the next one; `times` thresholds are passed. */
  readonly evolution: { readonly now: number; readonly of: number; readonly times: number };
  readonly objective: ReturnType<typeof objectiveProgress>;
  readonly threats: readonly Threat[];
  /** The name keys of the creature's synergies, in the order they turned on. */
  readonly synergies: readonly string[];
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

function evolutionOf({ body, creature, evolutions, offer }: World): HudState['evolution'] {
  const from = body.evolveAt[evolutions - 1] ?? 0;
  const to = body.evolveAt[evolutions];
  // Full while the choice is open, and for good after the last threshold.
  if (offer !== null || to === undefined) return { now: 1, of: 1, times: evolutions };
  return { now: Math.floor(Math.max(0, creature.energy - from)), of: to - from, times: evolutions };
}

/** Without a `sight` (nothing is drawn yet) there are no arrows. */
export function hudOf(world: World, sight: Sight | null): HudState {
  const { health, maxHealth } = world.creature;
  const objective = objectiveProgress(world);
  return {
    // Never 0 while it lives.
    health: { now: Math.max(0, Math.ceil(health)), of: Math.ceil(maxHealth) },
    evolution: evolutionOf(world),
    objective: objective && { ...objective, now: Math.floor(objective.now) },
    threats: sight ? threatsOf(world, sight) : [],
    synergies: world.creature.synergies.map((s) => s.name),
  };
}
