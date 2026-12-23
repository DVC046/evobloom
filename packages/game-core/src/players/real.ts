// The real data on the first pool: what the balance is measured on until maps come from a seed (M3.A4). For tests only.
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
import { firstPool, type PoolMap } from '@eb/worldgen';
import type { Content } from '../world';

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
