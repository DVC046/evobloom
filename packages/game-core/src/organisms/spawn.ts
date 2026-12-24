// Populations kept in their bands (docs/systems/ecosystem.md#populations): who dies is born again at a home of its
// kind, out of the creature's sight. The events (events/director.ts) bring their own organisms through `spawnOrganism` too.
import { type Cell, TAU } from '@eb/shared';
import type { Organism } from '@eb/shared/schemas';
import { targetOf } from '../pressure';
import { stream, type World } from '../world';
import { createDweller, type Dweller } from './organism';
import { elsewhere, homesOf, placeAt } from './populate';

/** Every so many steps each population under its `min` is brought back to it. */
export const REFILL_EVERY = 300;
/** Nobody is born nearer the creature than this (u): beyond the view of every layout, at the largest size class. */
export const OUT_OF_SIGHT = 22;

/** Is this place beyond what the player sees? */
export const isOutOfSight = (world: World, x: number, y: number) => {
  const dx = x - world.creature.x;
  const dy = y - world.creature.y;
  return dx * dx + dy * dy >= OUT_OF_SIGHT * OUT_OF_SIGHT;
};

/**
 * One more of a kind at one of its homes out of the creature's sight, drawn from its own stream; a biter whose dens
 * are all in sight takes another home far from the start and the goal. Null when no such home has room. It comes
 * last in `world.organisms`.
 */
export function spawnOrganism(world: World, kind: Organism): Dweller | null {
  const rng = stream(world, `spawn:${kind.id}`);
  const unseen = (homes: readonly Cell[]) => homes.filter((h) => isOutOfSight(world, h.x + 0.5, h.y + 0.5));
  let homes = unseen(homesOf(world.map, kind));
  if (homes.length === 0 && kind.attack) homes = unseen(elsewhere(world.map));
  for (const home of rng.shuffle(homes)) {
    const place = placeAt(world.map, rng, home, kind);
    if (!place || !isOutOfSight(world, place.x, place.y)) continue;
    const dweller = createDweller(world.organisms.length, kind, place.x, place.y);
    dweller.heading = rng.range(0, TAU);
    dweller.facing = dweller.heading;
    world.organisms.push(dweller);
    return dweller;
  }
  return null;
}

/** The spawns' share of the step: every `REFILL_EVERY` steps, each population under its `min` back to it, where there is room. */
export function keepPopulations(world: World): void {
  if (world.step % REFILL_EVERY !== REFILL_EVERY - 1) return;
  const { content, organisms } = world;
  for (const { organism, min, max } of content.biome.populations) {
    const kind = content.organisms.get(organism);
    if (!kind || kind.appearsWhen || min === 0) continue;
    const target = targetOf(world, min, max, kind);
    let alive = 0;
    for (const d of organisms) if (d.id === organism && d.health > 0 && d.visit === 'lives') alive++;
    while (alive < target && spawnOrganism(world, kind)) alive++;
  }
}
