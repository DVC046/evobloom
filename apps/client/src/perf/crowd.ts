// `?crowd=<things>` in a development build: the run's pool filled to that many things, organisms and the food that
// lies, before its scene mounts, so that the perf spec measures a full pool (docs/systems/client.md#what-a-frame-costs).
// The organisms come in the biome's proportions, at places they fit, biters clear of the start. A crowded run is
// not the run of its seed: its log does not replay.
import { CLEAR_OF_BITERS, createDweller, fitsAt, type World } from '@eb/game-core';
import { Rng } from '@eb/shared';

/** How many things a page asks for; null without `?crowd`, outside development, or for what is no count. */
export function crowdOf(search: string, dev: boolean): number | null {
  const asked = dev ? new URLSearchParams(search).get('crowd') : null;
  const things = Number(asked);
  return asked && Number.isInteger(things) && things > 0 ? things : null;
}

/** The things in a pool: the living organisms and the food that lies. */
export function thingsIn({ organisms, food }: World): number {
  let lying = 0;
  for (let i = 0; i < food.count; i++) if ((food.left[i] ?? 0) > 0) lying++;
  return organisms.filter((o) => o.health > 0).length + lying;
}

/** How many tries a place gets before a kind gives up: a pool too full of rock holds fewer. */
const TRIES = 200;

/** Adds organisms until the pool holds `things`; returns how many were added. */
export function crowdPool(world: World, things: number): number {
  const { map, content } = world;
  const kinds = content.biome.populations.flatMap(({ organism, max }) => {
    const kind = content.organisms.get(organism);
    return kind && !kind.appearsWhen && max > 0 ? [{ kind, max }] : [];
  });
  const weight = kinds.reduce((sum, { max }) => sum + max, 0);
  const wanted = things - thingsIn(world);
  if (wanted <= 0 || weight === 0) return 0;
  const rng = new Rng(`crowd ${world.seed}`);
  let added = 0;
  kinds.forEach(({ kind, max }, k) => {
    // The last kind takes what rounding left.
    const share = k === kinds.length - 1 ? wanted - added : Math.round((wanted * max) / weight);
    const biter = !!kind.attack || (kind.onTouch?.damage ?? 0) > 0;
    for (let placed = 0, tries = 0; placed < share && tries < share * TRIES; tries++) {
      const x = rng.range(1, map.width - 1);
      const y = rng.range(1, map.height - 1);
      if (!fitsAt(map, x, y, kind.radius + 0.75)) continue;
      if (biter && Math.hypot(x - map.start.x - 0.5, y - map.start.y - 0.5) < CLEAR_OF_BITERS) continue;
      const d = createDweller(world.organisms.length, kind, x, y);
      d.heading = rng.range(-Math.PI, Math.PI);
      d.facing = d.heading;
      world.organisms.push(d);
      placed++;
      added++;
    }
  });
  return added;
}
