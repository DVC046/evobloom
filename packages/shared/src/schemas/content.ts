// The game's content kinds (golden rule 1): the body the player starts as, the mutations it may grow,
// the organisms and resources of a pool, its events, its map modules, the biome that ties them and the
// run's objective. Every duration is in simulation steps (60 a second, ADR 0002), every distance in world
// units (u: a map cell is 1 u; the Primitive Blob starts 1 u across). The fairness floors
// (docs/game/07-fairness.md#the-floors) live here, so unfair data never loads.
import { z } from 'zod';
import { ContentId, TextKey } from './common';

export const STEPS_PER_SECOND = 60;
/** The least warning before anything hurts the player: half a second. */
export const MIN_WARNING_STEPS = 30;
/** The least warning before an ecosystem event begins: three seconds. */
export const MIN_EVENT_WARNING_STEPS = 180;
/** The most one hit may take from the player's health (the Primitive Blob has 100). */
export const MAX_HIT_DAMAGE = 40;
/** A map module is a square of this many cells (docs/game/06-generation.md#modules). */
export const MODULE_SIZE = 16;
/** Size classes 0 (a particle) to 5 (the largest predator); who may eat whom compares them. */
export const MAX_SIZE_CLASS = 5;

const steps = z.number().int().min(0).max(36_000);
const units = z.number().min(0).max(64);
const damage = z.number().int().min(0).max(MAX_HIT_DAMAGE);
const sizeClass = z.number().int().min(0).max(MAX_SIZE_CLASS);
const multiplier = z.number().min(0).max(4);

/** What a thing is as food. Diets list the tags they can absorb (docs/game/03-creature.md#feeding). */
export const FoodTag = z.enum(['nutrient', 'algae', 'organism', 'crystal', 'spore', 'rare']);
export type FoodTag = z.infer<typeof FoodTag>;

/** The six mutation families (docs/game/04-mutations.md#families); the MVP uses four. */
export const Family = z.enum(['mobility', 'defense', 'absorption', 'sensory', 'energy', 'symbiosis']);
export type Family = z.infer<typeof Family>;

export const Rarity = z.enum(['common', 'uncommon', 'rare', 'ancient']);
export type Rarity = z.infer<typeof Rarity>;

/** Where a part grows on the body (docs/adr/0015-one-modular-creature.md). */
export const Socket = z.enum(['top', 'rear', 'front', 'left', 'right', 'under', 'skin', 'core']);
export type Socket = z.infer<typeof Socket>;

/** The numbers a `stat` effect may change. */
export const Stat = z.enum(['speed', 'accel', 'max_health', 'feed_radius', 'detection', 'growth', 'armor']);
export type Stat = z.infer<typeof Stat>;

/**
 * What a mutation does, as primitives the simulation knows (ADR 0013): the rules match the `kind`,
 * never a mutation's id. A new behaviour is a new kind here and one system in game-core.
 */
export const Effect = z.discriminatedUnion('kind', [
  z
    .object({ kind: z.literal('stat'), stat: Stat, add: z.number().default(0), mul: multiplier.default(1) })
    .strict(),
  /** A burst of speed after a sharp turn (Propulsion Tail). */
  z
    .object({
      kind: z.literal('burst_on_turn'),
      angle: z.number().int().min(30).max(180),
      boost: z.number().min(1).max(3),
      steps,
      cooldown: steps,
    })
    .strict(),
  /** Food within the radius drifts to the body (Absorption Pores). */
  z.object({ kind: z.literal('magnet'), radius: units, pull: units }).strict(),
  /** Health back over time once unharmed for a while (Regenerative Cells). */
  z
    .object({ kind: z.literal('regen'), amount: z.number().int().min(1).max(20), every: steps, after: steps })
    .strict(),
  /** A charged pulse round the body: it hurts and stuns what is near (Electric Membrane). */
  z
    .object({
      kind: z.literal('pulse'),
      radius: units,
      damage: z.number().int().min(0).max(200),
      stun: steps,
      every: steps,
      charge: steps,
    })
    .strict(),
  /** Hunters notice the body later (Camouflage Skin); still is better, feeding shows it for a while. */
  z
    .object({
      kind: z.literal('camouflage'),
      detection: z.number().min(0).max(1),
      still: z.number().min(0).max(1),
      revealOnFeed: steps,
    })
    .strict(),
  /** Regeneration starts after this share of its wait (Living Fortress). */
  z.object({ kind: z.literal('regen_sooner'), share: z.number().min(0).max(1) }).strict(),
  /** A burst leaves a charge where it starts, for its steps: it hurts the first that follows (Arc Wake). */
  z
    .object({
      kind: z.literal('burst_charge'),
      radius: units,
      damage: z.number().int().min(1).max(200),
      steps,
    })
    .strict(),
  /** Feeding no longer reveals a camouflaged body (Silent Grazer). */
  z.object({ kind: z.literal('feed_unseen') }).strict(),
  /** Food of this tag, eaten whole, starts the pulse's charge at once (Overcharge). */
  z.object({ kind: z.literal('pulse_on_food'), food: FoodTag }).strict(),
  /** New food the body can absorb. */
  z.object({ kind: z.literal('diet'), add: z.array(FoodTag).min(1) }).strict(),
]);
export type Effect = z.infer<typeof Effect>;

const named = { id: ContentId, name: TextKey, hint: TextKey };
/** What can be discovered has a clue: where or when to look (docs/game/08-discovery.md#the-genetic-archive). */
const clued = { ...named, clue: TextKey };

/** The organism the player starts a run as (docs/game/03-creature.md). */
export const Body = z
  .object({
    $schema: z.string().optional(),
    ...named,
    health: z.number().int().min(1).max(500),
    /** Top speed in u per second at size class 1. */
    speed: z.number().min(0.5).max(20),
    /** Steps from rest to top speed (and back to rest without input). */
    accel: z.number().int().min(1).max(120),
    /** The radius at each size class the body can reach, from its first. */
    radius: z.array(units).min(1).max(MAX_SIZE_CLASS),
    /** The speed multiplier at each size class, as `radius`. */
    speedBySize: z.array(multiplier).min(1).max(MAX_SIZE_CLASS),
    /** Biomass at which the body reaches each next size class. */
    growAt: z.array(z.number().int().min(1)).max(MAX_SIZE_CLASS - 1),
    /** The first size class. */
    sizeClass,
    /** Cumulative evolution energy at which each mutation is offered. */
    evolveAt: z.array(z.number().int().min(1)).min(1).max(12),
    /** How far beyond its edge the body absorbs food. */
    feedRadius: units,
    /** How far a hunter notices the body, before modifiers. */
    detection: units,
    /** Steps without further damage after a hit. */
    invulnerable: steps,
    diet: z.array(FoodTag).min(1),
    asset: ContentId,
  })
  .strict()
  .refine((b) => b.radius.length === b.speedBySize.length && b.growAt.length === b.radius.length - 1, {
    message: 'radius and speedBySize name every size class; growAt one fewer',
    path: ['growAt'],
  })
  .refine((b) => b.sizeClass + b.growAt.length <= MAX_SIZE_CLASS, {
    message: `no body grows beyond size class ${MAX_SIZE_CLASS}`,
    path: ['growAt'],
  })
  .refine((b) => ascending(b.evolveAt) && ascending(b.growAt) && ascending(b.radius), {
    message: 'evolveAt, growAt and radius rise',
    path: ['evolveAt'],
  });
export type Body = z.infer<typeof Body>;

/** A mutation (docs/game/04-mutations.md): one primary effect, a visible part, up to three ranks. */
export const Mutation = z
  .object({
    $schema: z.string().optional(),
    ...clued,
    /** The one line on its card: the primary effect. */
    blurb: TextKey,
    family: Family,
    rarity: Rarity.exclude(['ancient']),
    /** The effects at each rank; a later rank replaces the earlier rank's list. */
    ranks: z.array(z.array(Effect).min(1)).min(1).max(3),
    /** The part that grows on the body, and where (its asset is in the Compendium). */
    part: z.object({ asset: ContentId, socket: Socket }).strict(),
    /** What synergies and the offer match (docs/game/04-mutations.md#synergies). */
    tags: z.array(ContentId).min(1),
    /** The root a species name is made of (docs/game/08-discovery.md#species). */
    nameRoot: z.string().regex(/^[a-z]{2,8}$/),
    /** In the offer from the first run, or once researched. */
    unlock: z.enum(['start', 'research']),
  })
  .strict();
export type Mutation = z.infer<typeof Mutation>;

/** What mutations do together (docs/game/04-mutations.md#synergies). */
export const Synergy = z
  .object({
    $schema: z.string().optional(),
    ...clued,
    /** Mutation ids or tags. On once every need is met, each by another mutation, at any rank. */
    needs: z.array(ContentId).min(2).max(4),
    /** The effects it adds to those of the mutations. */
    adds: z.array(Effect).min(1),
    /** The Archive does not show that there is one until it is found. */
    hidden: z.boolean().default(false),
  })
  .strict();
export type Synergy = z.infer<typeof Synergy>;

/** How an organism behaves, highest priority first (ADR 0013; docs/game/05-ecosystem.md#behaviours). */
export const Behaviour = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('wander'), turn: steps }).strict(),
  z.object({ kind: z.literal('drift'), speed: units }).strict(),
  z.object({ kind: z.literal('flee'), radius: units }).strict(),
  z.object({ kind: z.literal('seek_food'), radius: units }).strict(),
  z.object({ kind: z.literal('hunt'), radius: units, giveUp: steps }).strict(),
  z.object({ kind: z.literal('territory'), radius: units }).strict(),
  z.object({ kind: z.literal('school'), radius: units }).strict(),
  z.object({ kind: z.literal('divide'), every: steps, cap: z.number().int().min(1).max(60) }).strict(),
]);
export type Behaviour = z.infer<typeof Behaviour>;

export const Role = z.enum(['nutrient', 'passive', 'grazer', 'hunter', 'predator', 'drifter']);
export type Role = z.infer<typeof Role>;

/** An organism of the ecosystem (docs/game/05-ecosystem.md#the-organisms). */
export const Organism = z
  .object({
    $schema: z.string().optional(),
    ...clued,
    rarity: Rarity,
    role: Role,
    sizeClass,
    radius: units,
    health: z.number().int().min(1).max(500),
    /** Top speed in u per second. */
    speed: z.number().min(0).max(20),
    behaviours: z.array(Behaviour).min(1),
    diet: z.array(FoodTag),
    /** What eating it gives; `bias` leans the next offers towards a family. */
    yields: z
      .object({ energy: z.number().int().min(0), biomass: z.number().int().min(0), bias: Family.optional() })
      .strict(),
    /** A bite: telegraphed, then a lunge. */
    attack: z
      .object({ damage, warn: steps, reach: units, lunge: z.number().min(0).max(30), cooldown: steps })
      .strict()
      .optional(),
    /** What touching it does (the Spore Drifter's cloud). */
    onTouch: z
      .object({
        kind: z.literal('spore_cloud'),
        radius: units,
        warn: steps,
        duration: steps,
        damage,
        slow: z.number().min(0).max(1),
      })
      .strict()
      .optional(),
    /** It appears only while this holds (docs/game/08-discovery.md#rare-discoveries). */
    appearsWhen: z.object({ event: ContentId }).strict().optional(),
    asset: ContentId,
  })
  .strict()
  .refine((o) => !o.attack || o.attack.damage === 0 || o.attack.warn >= MIN_WARNING_STEPS, {
    message: `a bite that hurts warns for at least ${MIN_WARNING_STEPS} steps`,
    path: ['attack', 'warn'],
  })
  .refine((o) => !o.onTouch || o.onTouch.damage === 0 || o.onTouch.warn >= MIN_WARNING_STEPS, {
    message: `a cloud that hurts warns for at least ${MIN_WARNING_STEPS} steps`,
    path: ['onTouch', 'warn'],
  })
  .refine((o) => !o.attack || o.attack.cooldown >= o.attack.warn, {
    message: 'a biter rests at least as long as it warns',
    path: ['attack', 'cooldown'],
  });
export type Organism = z.infer<typeof Organism>;

/** Food that is not an organism (docs/game/03-creature.md#feeding). */
export const Resource = z
  .object({
    $schema: z.string().optional(),
    ...named,
    food: FoodTag,
    energy: z.number().int().min(0).max(50),
    biomass: z.number().int().min(0).max(50),
    bias: Family.optional(),
    radius: units,
    /** Contacts it takes to eat it whole; each gives its share. 1 is a particle. */
    bites: z.number().int().min(1).max(20),
    /** Steps from one bite of it to the next. */
    biteEvery: steps.min(1).default(15),
    /** Steps until an eaten one grows back at its spot; absent: it does not. */
    regrow: steps.optional(),
    /** Counts as a discovery when eaten. */
    discovery: z.boolean().default(false),
    /** Its clue in the Archive; a discovery has one. */
    clue: TextKey.optional(),
    asset: ContentId,
  })
  .strict()
  .refine((r) => !r.discovery || r.clue !== undefined, {
    message: 'a resource that is a discovery has a clue',
    path: ['clue'],
  });
export type Resource = z.infer<typeof Resource>;

/** A temporary change to the pool (docs/game/05-ecosystem.md#events). */
export const EcoEvent = z
  .object({
    $schema: z.string().optional(),
    ...clued,
    warn: z.number().int().min(MIN_EVENT_WARNING_STEPS).max(1200),
    duration: steps,
    /** Steps before it may happen again in the same run. */
    cooldown: steps,
    /** The first step of a run at which it may be chosen. */
    earliest: steps,
    weight: z.number().min(0).max(10),
    effect: z.discriminatedUnion('kind', [
      z
        .object({ kind: z.literal('bloom'), resource: ContentId, count: z.number().int().min(1).max(80) })
        .strict(),
      z
        .object({ kind: z.literal('migration'), organism: ContentId, count: z.number().int().min(1).max(8) })
        .strict(),
      z
        .object({ kind: z.literal('surge'), resource: ContentId, perSpot: z.number().int().min(1).max(8) })
        .strict(),
    ]),
  })
  .strict();
export type EcoEvent = z.infer<typeof EcoEvent>;

/** The role a module plays in a map (docs/game/06-generation.md#modules). */
export const ModuleRole = z.enum([
  'start',
  'basin',
  'tunnels',
  'garden',
  'territory',
  'crystal',
  'chamber',
  'goal',
]);
export type ModuleRole = z.infer<typeof ModuleRole>;

export const Door = z.enum(['n', 'e', 's', 'w']);
export type Door = z.infer<typeof Door>;

/**
 * The cell legend (docs/game/06-generation.md#the-legend). `#` is rock; every other cell is open water,
 * and a letter marks a spot on open water.
 */
export const CELL_LEGEND = {
  '.': 'open',
  '#': 'rock',
  '~': 'shallow',
  s: 'start',
  g: 'goal',
  n: 'nutrient',
  a: 'algae',
  c: 'crystal',
  o: 'organism',
  h: 'hunter',
  p: 'predator',
  r: 'rare',
} as const;
export type CellMark = keyof typeof CELL_LEGEND;

/** A hand-made square of the map; the generator joins them at their doors. */
export const MapModule = z
  .object({
    $schema: z.string().optional(),
    id: ContentId,
    biome: ContentId,
    role: ModuleRole,
    weight: z.number().min(0).max(10).default(1),
    doors: z.array(Door).min(1),
    cells: z.array(z.string()).length(MODULE_SIZE),
  })
  .strict();
export type MapModule = z.infer<typeof MapModule>;

/** The cells of a door: the middle four of its edge. */
export const DOOR_SPAN = [6, 7, 8, 9] as const;

/** What a module breaks beyond its schema: the size, the legend, closed edges, open doors, its markers. */
export function moduleProblems(m: MapModule): string[] {
  const problems: string[] = [];
  const legend = new Set(Object.keys(CELL_LEGEND));
  m.cells.forEach((row, y) => {
    if (row.length !== MODULE_SIZE) problems.push(`row ${y} has ${row.length} cells, not ${MODULE_SIZE}`);
    for (const ch of row) if (!legend.has(ch)) problems.push(`row ${y} has "${ch}", not in the legend`);
  });
  if (problems.length) return problems;
  const at = (x: number, y: number) => m.cells[y]?.[x] ?? '#';
  const last = MODULE_SIZE - 1;
  const edges: Record<Door, (i: number) => string> = {
    n: (i) => at(i, 0),
    s: (i) => at(i, last),
    w: (i) => at(0, i),
    e: (i) => at(last, i),
  };
  for (const door of Door.options) {
    const open = m.doors.includes(door);
    for (let i = 0; i < MODULE_SIZE; i++) {
      const inDoor = (DOOR_SPAN as readonly number[]).includes(i);
      const cell = edges[door](i);
      if (open && inDoor && cell === '#') problems.push(`door ${door} is closed at ${i}`);
      if ((!open || !inDoor) && cell !== '#') problems.push(`edge ${door} is open at ${i} outside a door`);
    }
  }
  const count = (mark: string) => m.cells.join('').split(mark).length - 1;
  if (m.role === 'start' && count('s') !== 1) problems.push('a start module marks one start (s)');
  if (m.role !== 'start' && count('s') > 0) problems.push('only a start module marks a start (s)');
  if (m.role === 'goal' && count('g') !== 1) problems.push('a goal module marks one goal (g)');
  if (m.role !== 'goal' && count('g') > 0) problems.push('only a goal module marks a goal (g)');
  return problems;
}

/** A biome: which modules, organisms, food and events make its pools (docs/game/01-world.md#biomes). */
export const Biome = z
  .object({
    $schema: z.string().optional(),
    ...named,
    /** Its defining environmental challenge, in a line. */
    challenge: TextKey,
    /** The map's size in modules. */
    cols: z.number().int().min(2).max(8),
    rows: z.number().int().min(2).max(8),
    populations: z
      .array(
        z
          .object({ organism: ContentId, min: z.number().int().min(0), max: z.number().int().min(0) })
          .strict(),
      )
      .min(1),
    /** The resource that grows at each kind of spot. */
    spots: z.object({ nutrient: ContentId, algae: ContentId, crystal: ContentId, rare: ContentId }).strict(),
    events: z.array(ContentId),
    /** How the offer leans in this biome (docs/game/04-mutations.md#the-offer). */
    familyWeights: z.partialRecord(Family, z.number().min(0).max(4)),
    /** Steps of calm before the first event may come. */
    calm: steps,
    /**
     * How the pool grows harder over a run (docs/game/05-ecosystem.md#pressure): from `from` steps the pressure
     * rises to 1 at `full`; hunters refill toward their max and events come back sooner, down to `cooldown` of their
     * cooldown at full pressure.
     */
    pressure: z.object({ from: steps, full: steps, cooldown: z.number().min(0.2).max(1) }).strict(),
    available: z.boolean(),
  })
  .strict();
export type Biome = z.infer<typeof Biome>;

/** What a run asks for (docs/game/02-core-loop.md#the-objective), done in order. */
export const Objective = z
  .object({
    $schema: z.string().optional(),
    ...named,
    steps: z
      .array(
        z.discriminatedUnion('kind', [
          z.object({ kind: z.literal('collect_energy'), amount: z.number().int().min(1) }).strict(),
          z.object({ kind: z.literal('evolve'), count: z.number().int().min(1) }).strict(),
          z
            .object({
              kind: z.literal('reach_goal'),
              /** Steps in a row in the goal's light. */
              hold: steps,
              /** How far the light reaches from the goal's centre (u). */
              radius: units.min(0.5),
            })
            .strict(),
        ]),
      )
      .min(1),
  })
  .strict();
export type Objective = z.infer<typeof Objective>;

/**
 * What a research node opens (docs/game/09-progression.md#2-research): a choice, never a bigger number of the
 * creature (ADR 0021). The run and the host match the `kind`, never a node's id.
 */
export const Unlock = z.discriminatedUnion('kind', [
  /** A mutation with `unlock: "research"` joins the offer. */
  z.object({ kind: z.literal('mutation'), mutation: ContentId }).strict(),
  /** Each run may begin with one mutation of this rarity at rank I, chosen before it. */
  z.object({ kind: z.literal('starting_adaptation'), rarity: Rarity.exclude(['ancient']) }).strict(),
  /** An offer may be drawn again, so many times a run. */
  z.object({ kind: z.literal('reroll'), perRun: z.number().int().min(1).max(3) }).strict(),
  /** Rank III is offered; without it a mutation stops at rank II. */
  z.object({ kind: z.literal('deep_ranks') }).strict(),
  /** The Archive's clues name the module and the event. */
  z.object({ kind: z.literal('precise_clues') }).strict(),
]);
export type Unlock = z.infer<typeof Unlock>;

/** A node of the research, bought once with Insight (docs/game/09-progression.md#the-research-of-the-mvp). */
export const Research = z
  .object({
    $schema: z.string().optional(),
    ...named,
    /** In Insight. */
    cost: z.number().int().min(1).max(200),
    unlocks: Unlock,
  })
  .strict();
export type Research = z.infer<typeof Research>;

function ascending(list: readonly number[]): boolean {
  return list.every((v, i) => i === 0 || v > (list[i - 1] as number));
}
