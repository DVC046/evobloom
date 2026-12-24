// The real data, and the pools the balance is measured on: one per seed, as in the game. For tests only.
import {
  BIOMES,
  BODIES,
  EVENTS,
  MODULES,
  MUTATIONS,
  OBJECTIVES,
  ORGANISMS,
  RESOURCES,
  SYNERGIES,
} from '@eb/game-data';
import type { Biome, Objective } from '@eb/shared/schemas';
import { firstPool, generateMap, type PoolMap } from '@eb/worldgen';
import type { Content, RunStart } from '../world';

/** One small pool whatever the seed: `hunted.slow.test.ts` compares mutations, not pools. */
export const MAP = firstPool(MODULES).map as PoolMap;
export const CONTENT: Content = {
  bodies: BODIES,
  mutations: MUTATIONS,
  synergies: SYNERGIES,
  organisms: ORGANISMS,
  resources: RESOURCES,
  events: EVENTS,
  biome: BIOMES[0] as Biome,
  objective: OBJECTIVES[0] as Objective,
};

/** Everything researched but a starting adaptation: the full game, which the scripted players measure. */
export const FULL: RunStart = {
  unlocked: MUTATIONS.map((m) => m.id),
  rerolls: 1,
  deepRanks: true,
};

/** The pool the game makes from a seed. */
export function poolOf(seed: number): PoolMap {
  const { map, problems } = generateMap({
    biome: CONTENT.biome,
    modules: MODULES,
    radii: BODIES.flatMap((body) => body.radius),
    seed,
  });
  if (!map) throw new Error(`seed ${seed}: ${problems.join('; ')}`);
  return map;
}
