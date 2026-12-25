// The world (docs/systems/simulation.md#the-world): everything a run is, in plain fields, typed arrays and
// small objects in a stable order. Made only by `createWorld` from (map, content, seed, start); changed
// only by `step`. No clock and no Math.random: randomness is a named fork of the seed (`stream`).
import { type Cell, type GridSize, inBounds, Rng } from '@eb/shared';
import {
  type Biome,
  type Body,
  type EcoEvent,
  type Family,
  MODULE_SIZE,
  type ModuleRole,
  type Mutation,
  type Objective,
  type Organism,
  type Resource,
  type Synergy,
} from '@eb/shared/schemas';
import type { Reach } from '@eb/worldgen';
import { type Creature, createCreature } from './creature/creature';
import { waysOut } from './creature/way-out';
import { createDiscovering, type Discovering } from './discover';
import type { Grown } from './effects/stats';
import type { EndReason, SimEvent } from './events';
import { createDirector, type Director, FIRST_WITHIN } from './events/state';
import { createFood, type Food } from './food/food';
import { Hasher } from './hash';
import { type InputFrame, NEUTRAL_FRAME } from './input';
import type { ObjectiveState } from './objective';
import { Crowd } from './organisms/crowd';
import type { Dweller } from './organisms/organism';
import { populate } from './organisms/populate';

/**
 * Rises with every change that alters a golden hash (docs/systems/simulation.md#the-rules-version). A log
 * carries it; a log of another version does not replay.
 */
export const RULES_VERSION = 16;

/**
 * What the simulation reads of a map so far. `@eb/worldgen` makes the full `PoolMap`; this is the part the
 * world needs, and grows as systems need more.
 */
export interface WorldMap extends GridSize {
  /** Row-major cell codes, `width × height` of them (`y * width + x`). */
  readonly cells: ArrayLike<number>;
  /** The cell the creature starts in. */
  readonly start: Cell;
  /** The cell of the Genesis Node. */
  readonly goal: Cell;
  /** The cells where food grows; the biome says which resource. */
  readonly spots: readonly (Cell & { readonly kind: keyof Biome['spots'] })[];
  /** The cells where organisms live; the biome's populations say which. */
  readonly homes: readonly (Cell & { readonly kind: 'organism' | 'hunter' | 'predator' })[];
  /** Modules in a row of the map. */
  readonly cols: number;
  /** Row-major, one for every `MODULE_SIZE` square of cells; null is a place without a module. */
  readonly modules: readonly ({ readonly id: string; readonly role: ModuleRole } | null)[];
}

/** The definitions the simulation needs, as `@eb/game-data` lists them; passed in, never imported. */
export interface Content {
  readonly bodies: readonly Body[];
  readonly mutations: readonly Mutation[];
  readonly organisms: readonly Organism[];
  readonly resources: readonly Resource[];
  readonly events: readonly EcoEvent[];
  /** The biome of the map. */
  readonly biome: Biome;
  readonly objective: Objective;
  /** None when left out. */
  readonly synergies?: readonly Synergy[];
}

/** The same definitions by id. Looked up, never iterated (a Map's order is its filling order). */
export interface ContentIndex {
  readonly bodies: ReadonlyMap<string, Body>;
  readonly mutations: ReadonlyMap<string, Mutation>;
  readonly organisms: ReadonlyMap<string, Organism>;
  readonly resources: ReadonlyMap<string, Resource>;
  readonly events: ReadonlyMap<string, EcoEvent>;
  readonly biome: Biome;
  readonly objective: Objective;
  /** In the content's order: gone through, not looked up. */
  readonly synergies: readonly Synergy[];
}

/** What the profile brings into a run. */
export interface RunStart {
  /** The body's id; the first of `content.bodies` when left out. */
  readonly body?: string;
  /** Researched mutation ids, on top of those with `unlock: "start"`; order and repeats do not matter. */
  readonly unlocked?: readonly string[];
  /** The mutation the run begins with, at rank I (the Starting Adaptation). */
  readonly adaptation?: string;
  /** How many offers of the run may be drawn again (Second Look); none when left out. */
  readonly rerolls?: number;
  /** Rank III may be offered (Deep Ranks); else a mutation stops at `SHALLOW_RANKS`. */
  readonly deepRanks?: boolean;
  /** The first run of a profile: the pool stays calm for `GENTLE_CALM` steps at least (the host says when). */
  readonly gentle?: boolean;
}

/** A gentle run's calm before the first event may come (steps): a minute to learn to swim, eat and grow. */
export const GENTLE_CALM = 3600;
/**
 * The pool by seed a first run plays (the client's `seeded` sample): every scripted player wins it unhurt, in a minute
 * or two (lessons.test.ts holds it there). A change of the map's modules may call for another.
 */
export const GENTLE_SEED = 9;

export interface World {
  readonly map: WorldMap;
  readonly content: ContentIndex;
  readonly seed: number;
  /** The hash of what the run started from: rules version, seed, map and start. */
  readonly origin: string;
  /** Who the player started as. */
  readonly body: Body;
  /** For every size the body may grow to, smallest first: from where it reaches the goal. Follows from the map. */
  readonly waysOut: readonly Reach[];
  /** Every mutation the offer may draw from, in the content's order. */
  readonly pool: readonly Mutation[];
  /** The starting adaptation, or null. */
  readonly adaptation: Mutation | null;
  /** Offers the run may draw again, and how many it has (Second Look). */
  readonly rerolls: number;
  rerolled: number;
  /** Whether the offer goes past `SHALLOW_RANKS` (Deep Ranks). */
  readonly deepRanks: boolean;
  /** A profile's first run, its calm lengthened (`RunStart.gentle`). */
  readonly gentle: boolean;
  readonly creature: Creature;
  /** Thresholds of evolution energy passed so far. */
  evolutions: number;
  /** Offers in a row without an uncommon or rare (the pity counter, ADR 0022). */
  pity: number;
  /** The family the last food with a `bias` leaned towards; spent once a card of the next offer is taken. */
  bias: Family | null;
  /** The cards to choose from; while there are any, only a frame that takes one is a step. */
  offer: readonly Grown[] | null;
  readonly food: Food;
  /** Everything else that lives here; an organism's `who` is its index. Who is born comes last; nobody is taken out. */
  readonly organisms: Dweller[];
  /** Who is near whom, for the systems: filled where it is asked. */
  readonly crowd: Crowd;
  /** The pool's events: what happens now, and when the next may. */
  readonly director: Director;
  /** What the run has met so far (discover.ts). */
  readonly discovering: Discovering;
  /** How far the objective is; its steps are `content.objective`. */
  readonly objective: ObjectiveState;
  /** Steps taken so far; during a step, the index of the one being taken. */
  step: number;
  /** The frame of the current step, in range (`clampFrame`). */
  input: InputFrame;
  /** Buttons that went down this step (held now, not in the step before). */
  pressed: number;
  /** A running hash of every frame taken: a world's hash names the run that made it. */
  readonly trail: Hasher;
  /** Null while the run goes on. */
  ended: EndReason | null;
  /** What happened in the last step; emptied at the start of each. */
  readonly events: SimEvent[];
  readonly rng: Rng;
  /** The named forks drawn so far, kept so each stream goes on where it stopped. */
  readonly streams: Map<string, Rng>;
}

export interface WorldOptions {
  readonly map: WorldMap;
  readonly content: Content;
  /** An unsigned 32-bit integer. */
  readonly seed: number;
  readonly start?: RunStart;
}

function indexById<T extends { id: string }>(kind: string, items: readonly T[]): ReadonlyMap<string, T> {
  const map = new Map<string, T>();
  for (const item of items) {
    if (map.has(item.id)) throw new Error(`createWorld: duplicate ${kind} "${item.id}"`);
    map.set(item.id, item);
  }
  return map;
}

function checkMap(map: WorldMap): void {
  const { width, height, cells } = map;
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1)
    throw new RangeError(`createWorld: the map is ${width}×${height}`);
  if (cells.length !== width * height)
    throw new RangeError(`createWorld: ${cells.length} cells for a ${width}×${height} map`);
  const cols = Math.ceil(width / MODULE_SIZE);
  const rows = Math.ceil(height / MODULE_SIZE);
  if (map.cols !== cols || map.modules.length !== cols * rows)
    throw new RangeError(
      `createWorld: ${map.modules.length} modules in ${map.cols} columns, not ${cols}×${rows}`,
    );
  for (const name of ['start', 'goal'] as const) {
    const { x, y } = map[name];
    if (!inBounds(map, x, y)) throw new RangeError(`createWorld: the ${name} (${x}, ${y}) is off the map`);
  }
}

/** Throws on what no caller may pass: a bad seed or map, a duplicate id, a start that names what is not there. */
export function createWorld({ map, content, seed, start = {} }: WorldOptions): World {
  if (!Number.isInteger(seed) || seed < 0 || seed > 0xffffffff)
    throw new RangeError(`createWorld: seed ${seed} is not an unsigned 32-bit integer`);
  checkMap(map);

  const index: ContentIndex = {
    bodies: indexById('body', content.bodies),
    mutations: indexById('mutation', content.mutations),
    synergies: [...indexById('synergy', content.synergies ?? []).values()],
    organisms: indexById('organism', content.organisms),
    resources: indexById('resource', content.resources),
    events: indexById('event', content.events),
    biome: content.biome,
    objective: content.objective,
  };
  const body = start.body === undefined ? content.bodies[0] : index.bodies.get(start.body);
  if (!body) throw new RangeError(`createWorld: no body "${start.body ?? ''}" in the content`);
  const mutation = (id: string): Mutation => {
    const found = index.mutations.get(id);
    if (!found) throw new RangeError(`createWorld: no mutation "${id}" in the content`);
    return found;
  };
  const researched = new Set((start.unlocked ?? []).map(mutation));
  const pool = content.mutations.filter((m) => m.unlock === 'start' || researched.has(m));
  const adaptation = start.adaptation === undefined ? null : mutation(start.adaptation);

  const { rerolls = 0, deepRanks = false, gentle = false } = start;
  if (!Number.isInteger(rerolls) || rerolls < 0) throw new RangeError(`createWorld: ${rerolls} rerolls`);

  const origin = new Hasher()
    .str('origin')
    .u32(RULES_VERSION)
    .u32(seed)
    .u32(map.width)
    .u32(map.height)
    .nums(map.cells)
    .nums([map.start.x, map.start.y, map.goal.x, map.goal.y])
    .str(body.id)
    .u32(pool.length);
  for (const m of pool) origin.str(m.id);
  origin.u32(map.spots.length);
  for (const s of map.spots) origin.str(s.kind).u32(s.x).u32(s.y);
  origin.u32(map.homes.length);
  for (const s of map.homes) origin.str(s.kind).u32(s.x).u32(s.y);
  origin.str(adaptation?.id ?? '');
  origin.u32(rerolls).u32(deepRanks ? 1 : 0);
  // Hashed only when on, so that every run before it keeps its origin.
  if (gentle) origin.str('gentle');

  const rng = new Rng(seed);
  const { biome } = content;
  const calm = gentle ? Math.max(biome.calm, GENTLE_CALM) : biome.calm;
  const first = calm + rng.fork('calm').int(0, FIRST_WITHIN);
  const director = createDirector(map, biome, index, first);
  return {
    map,
    content: index,
    seed,
    origin: origin.digest(),
    body,
    waysOut: waysOut(map, body),
    pool,
    adaptation,
    rerolls,
    rerolled: 0,
    deepRanks,
    gentle,
    creature: createCreature(body, map, adaptation),
    evolutions: 0,
    pity: 0,
    bias: null,
    offer: null,
    food: createFood(map, biome, index.resources, director.stock),
    organisms: populate(map, biome, index.organisms, rng.fork('populations')),
    crowd: new Crowd(map),
    director,
    objective: { done: 0, held: 0 },
    discovering: createDiscovering(),
    step: 0,
    input: NEUTRAL_FRAME,
    pressed: 0,
    trail: new Hasher(),
    ended: null,
    events: [],
    rng,
    streams: new Map(),
  };
}

/** The named random stream, e.g. `stream(world, 'organism:17')`. Adding one never shifts another. */
export function stream(world: World, name: string): Rng {
  let rng = world.streams.get(name);
  if (!rng) {
    rng = world.rng.fork(name);
    world.streams.set(name, rng);
  }
  return rng;
}
