// The map of a run: the pool of its seed, or a fixed one that the specs know (`/?play=<sample>` in development).
import { type Content, createTeaching, GENTLE_SEED, type Teaching, type WorldOptions } from '@eb/game-core';
import {
  BIOMES,
  BODIES,
  EVENTS,
  LESSONS,
  MODULES,
  MUTATIONS,
  OBJECTIVES,
  ORGANISMS,
  RESEARCH,
  RESOURCES,
  SYNERGIES,
} from '@eb/game-data';
import { isFirstRun, runStartOf } from '@eb/host';
import type { Profile } from '@eb/shared/schemas/profile';
import { type Assembly, firstPool, generateMap, type PoolMap } from '@eb/worldgen';

/** The pool of the seed, checked for every body, so that a seed is one pool whoever swims in it. */
function seededPool(seed: number): Assembly {
  const radii = BODIES.flatMap((body) => body.radius);
  return generateMap({ biome: sampleContent().biome, modules: MODULES, radii, seed });
}

/** A run file names one of these: they are never renamed. */
const SAMPLES: Readonly<Record<string, (seed: number) => Assembly>> = {
  seeded: seededPool,
  first_pool: () => firstPool(MODULES),
};
const USUAL = 'seeded';
/** First seeds are drawn from 1 to this: short enough to read out, and far from the last seed there is. */
const FIRST_SEEDS = 1_000_000;

/** Drawn once a visit, outside the simulation: a run only ever sees the seed it is given. */
const visitSeed = 1 + ((crypto.getRandomValues(new Uint32Array(1))[0] ?? 0) % FIRST_SEEDS);

/** The sample a page asks for; `?play` alone, or no `play`, is the pool of the run's seed. */
export function sampleOf(search: string): string {
  return new URLSearchParams(search).get('play') || USUAL;
}

/**
 * The seed of a visit's `run`th run (from 1): the one a page asks for with `?seed=`, else the visit's own, then
 * the next ones, so play again and restart open a pool that lives otherwise. What is no seed is refused by `createWorld`.
 */
export function seedOf(search: string, run = 1): number {
  return Number(new URLSearchParams(search).get('seed') || visitSeed) + run - 1;
}

/** A page that names its own seed or a fixed sample plays as it says: no gentle first run, and no lessons. */
function namesItsPool(search: string): boolean {
  return Boolean(new URLSearchParams(search).get('seed')) || sampleOf(search) !== USUAL;
}

/** The lessons that watch a run: those the profile has not learned yet, in any run until it has. */
export function teachingOf(search: string, profile: Profile): Teaching | null {
  return namesItsPool(search) ? null : createTeaching(LESSONS, profile.lessons);
}

let last: { readonly name: string; readonly seed: number; readonly map: PoolMap } | null = null;

/**
 * Throws on a name that is no sample, and on a map that does not assemble. The last map is kept: a pool from a
 * seed takes tens of milliseconds, strict mode asks twice and the e2e driver at every swim. Maps never change.
 */
export function sampleMap(name: string, seed: number): PoolMap {
  if (last?.name === name && last.seed === seed) return last.map;
  const make = Object.hasOwn(SAMPLES, name) ? SAMPLES[name] : undefined;
  if (!make) throw new Error(`no sample "${name}"; there is ${Object.keys(SAMPLES).join(', ')}`);
  const { map, problems } = make(seed);
  if (!map) throw new Error(`the sample "${name}": ${problems.join('; ')}`);
  last = { name, seed, map };
  return map;
}

export function sampleContent(): Content {
  const [biome] = BIOMES;
  const [objective] = OBJECTIVES;
  if (!biome || !objective) throw new Error('the content has no biome or no objective');
  return {
    bodies: BODIES,
    mutations: MUTATIONS,
    synergies: SYNERGIES,
    organisms: ORGANISMS,
    resources: RESOURCES,
    events: EVENTS,
    biome,
    objective,
  };
}

/** `?unlock=all` in a development build: every mutation kept for research is in the pool. */
export function unlocksAll(search: string, dev: boolean): boolean {
  return dev && new URLSearchParams(search).get('unlock') === 'all';
}

/**
 * `?adapt=<mutation id>` in a development build: the run begins with it at rank I, as a starting adaptation
 * does, so that a spec meets a mutation without feeding, and growing, to its offer. Null otherwise; an id that is
 * no mutation is refused by `createWorld`.
 */
export function adaptationOf(search: string, dev: boolean): string | null {
  return (dev && new URLSearchParams(search).get('adapt')) || null;
}

/**
 * Every run of the client starts here (title, play again, restart, the dev routes): the page's sample and seed,
 * and the profile's start (packages/host/src/start.ts), a new profile's first on the gentle seed. `dev` is `import.meta.env.DEV`, which Node has not.
 */
export function runOptions(
  search: string,
  run: number,
  profile: Profile,
  dev: boolean,
): WorldOptions & { readonly map: PoolMap } {
  const content = sampleContent();
  const gentle = isFirstRun(profile) && !namesItsPool(search);
  const seed = gentle ? GENTLE_SEED : seedOf(search, run);
  const start = runStartOf(
    profile,
    { mutations: content.mutations, research: RESEARCH },
    { unlockAll: unlocksAll(search, dev) },
  );
  const adaptation = adaptationOf(search, dev);
  return {
    map: sampleMap(sampleOf(search), seed),
    content,
    seed,
    start: { ...start, ...(adaptation ? { adaptation } : {}), gentle },
  };
}
