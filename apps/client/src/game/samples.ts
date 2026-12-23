// The fixed maps to play on until maps come from a seed (M3.A4): `/?play=<sample>` in development.
import type { Content } from '@eb/game-core';
import { BIOMES, BODIES, EVENTS, MODULES, MUTATIONS, OBJECTIVES, ORGANISMS, RESOURCES } from '@eb/game-data';
import { type Assembly, firstPool, type PoolMap } from '@eb/worldgen';

const SAMPLES: Readonly<Record<string, () => Assembly>> = {
  first_pool: () => firstPool(MODULES),
};
const FIRST = 'first_pool';
const SAMPLE_SEED = 1;

/** The sample a page asks for; `?play` alone, or no `play`, is the first. */
export function sampleOf(search: string): string {
  return new URLSearchParams(search).get('play') || FIRST;
}

/** The seed a page asks for with `?seed=`; what is no seed is refused by `createWorld`. */
export function seedOf(search: string): number {
  return Number(new URLSearchParams(search).get('seed') || SAMPLE_SEED);
}

/** Throws on a name that is no sample, and on a map that does not assemble. */
export function sampleMap(name: string): PoolMap {
  const make = Object.hasOwn(SAMPLES, name) ? SAMPLES[name] : undefined;
  if (!make) throw new Error(`no sample "${name}"; there is ${Object.keys(SAMPLES).join(', ')}`);
  const { map, problems } = make();
  if (!map) throw new Error(`the sample "${name}": ${problems.join('; ')}`);
  return map;
}

/** `&wild` (development): the pool with its organisms, though nothing draws them yet; their warnings show. */
export function wildOf(search: string): boolean {
  return new URLSearchParams(search).has('wild');
}

export function sampleContent(wild = false): Content {
  const [biome] = BIOMES;
  const [objective] = OBJECTIVES;
  if (!biome || !objective) throw new Error('the content has no biome or no objective');
  return {
    bodies: BODIES,
    mutations: MUTATIONS,
    organisms: ORGANISMS,
    resources: RESOURCES,
    events: EVENTS,
    // Nobody lives in the pool until the organisms are drawn (M1.C1): unseen, they would bite unwarned.
    biome: wild ? biome : { ...biome, populations: [] },
    objective,
  };
}
