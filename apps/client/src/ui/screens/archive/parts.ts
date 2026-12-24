// What the Archive works out for itself (docs/game/08-discovery.md#the-genetic-archive): its entries by tab, where each
// is found and what it is related to, and the Field Notes (`precise_clues`) that name the module and the event a clue
// only hints at. All by kinds, roles, tags and markers of the content: no entry is named here.
import { foodOf, HOMES, mayEat } from '@eb/game-core';
import {
  BIOMES,
  BODIES,
  EVENTS,
  MODULES,
  MUTATIONS,
  ORGANISMS,
  RESEARCH,
  RESOURCES,
  SYNERGIES,
} from '@eb/game-data';
import type { Profile } from '@eb/shared/schemas';
import {
  type Biome,
  CELL_LEGEND,
  type EcoEvent,
  type Family,
  type MapModule,
  type ModuleRole,
  type Mutation,
  type Organism,
  Rarity,
  type Resource,
  type Synergy,
} from '@eb/shared/schemas';
import { creaturePortrait, type PortraitSpec } from '../../../rendering/portrait/spec';

export const TABS = ['organisms', 'mutations', 'synergies', 'events'] as const;
export type Tab = (typeof TABS)[number];

/** One entry of the Archive: a discovery's kind and its content. Food that is a discovery sits with the organisms. */
export type Entry =
  | { kind: 'organism'; of: Organism }
  | { kind: 'resource'; of: Resource }
  | { kind: 'mutation'; of: Mutation }
  | { kind: 'synergy'; of: Synergy }
  | { kind: 'event'; of: EcoEvent };

/** The content the Archive reads; the game's by default, a test's own in its tests. */
export interface Library {
  organisms: readonly Organism[];
  resources: readonly Resource[];
  mutations: readonly Mutation[];
  synergies: readonly Synergy[];
  events: readonly EcoEvent[];
  biomes: readonly Biome[];
  modules: readonly MapModule[];
}

export const GAME: Library = {
  organisms: ORGANISMS,
  resources: RESOURCES,
  mutations: MUTATIONS,
  synergies: SYNERGIES,
  events: EVENTS,
  biomes: BIOMES,
  modules: MODULES,
};

const rarity = (r: Rarity | undefined) => (r ? Rarity.options.indexOf(r) : Rarity.options.length);

/** A tab's entries: the common first. A hidden synergy is not there until it is found. */
export function entriesOf(tab: Tab, found: ReadonlySet<string>, lib: Library = GAME): Entry[] {
  switch (tab) {
    case 'organisms':
      return [
        ...[...lib.organisms]
          .sort((a, b) => rarity(a.rarity) - rarity(b.rarity) || a.sizeClass - b.sizeClass)
          .map((of): Entry => ({ kind: 'organism', of })),
        ...lib.resources.filter((r) => r.discovery).map((of): Entry => ({ kind: 'resource', of })),
      ];
    case 'mutations':
      return [...lib.mutations]
        .sort(
          (a, b) =>
            Number(a.unlock !== 'start') - Number(b.unlock !== 'start') ||
            rarity(a.rarity) - rarity(b.rarity),
        )
        .map((of) => ({ kind: 'mutation', of }));
    case 'synergies':
      return lib.synergies.filter((s) => !s.hidden || found.has(s.id)).map((of) => ({ kind: 'synergy', of }));
    case 'events':
      return [...lib.events].sort((a, b) => a.earliest - b.earliest).map((of) => ({ kind: 'event', of }));
  }
}

/** Where to look for it: its clue (food that is a discovery always has one). */
export function clueOf(entry: Entry): string {
  return entry.kind === 'resource' ? (entry.of.clue ?? entry.of.hint) : entry.of.clue;
}

/** Are the clues precise: has a research node that makes them so been bought? */
export function preciseIn(profile: Pick<Profile, 'research'>, research = RESEARCH): boolean {
  return research.some((r) => r.unlocks.kind === 'precise_clues' && profile.research.includes(r.id));
}

/** The mutations a synergy's need names: the mutation of that id, or every mutation with that tag. */
export function meetsOf(need: string, lib: Library = GAME): Mutation[] {
  const own = lib.mutations.filter((m) => m.id === need);
  return own.length > 0 ? own : lib.mutations.filter((m) => m.tags.includes(need));
}

/** What its picture shows: the model, the creature with its part, the creature with a synergy's parts. */
export function portraitOf(entry: Entry, lib: Library = GAME): PortraitSpec {
  const body = { asset: BODIES[0]?.asset ?? '' };
  switch (entry.kind) {
    case 'organism':
    case 'resource':
      return { kind: 'model', asset: entry.of.asset };
    case 'mutation':
      return creaturePortrait(body, [], 1, { offered: { mutation: entry.of, rank: 1 } });
    case 'synergy': {
      const parts = entry.of.needs.flatMap((need) => meetsOf(need, lib).slice(0, 1));
      return creaturePortrait(
        body,
        [...new Set(parts)].map((mutation) => ({ mutation, rank: 1 })),
        2,
      );
    }
    case 'event': {
      const { effect } = entry.of;
      const asset =
        effect.kind === 'migration'
          ? lib.organisms.find((o) => o.id === effect.organism)?.asset
          : lib.resources.find((r) => r.id === effect.resource)?.asset;
      return { kind: 'model', asset: asset ?? '' };
    }
  }
}

/** Where a mutation may be offered: the biomes that weigh its family. */
const offeredIn = (m: Mutation, b: Biome) => (b.familyWeights[m.family] ?? 0) > 0;

/** Is it found in this biome? */
function isIn(entry: Entry, b: Biome, lib: Library): boolean {
  const { id } = entry.of;
  switch (entry.kind) {
    case 'organism':
      return b.populations.some((p) => p.organism === id);
    case 'resource':
      return Object.values(b.spots).includes(id);
    case 'event':
      return b.events.includes(id);
    case 'mutation':
      return offeredIn(entry.of, b);
    case 'synergy':
      return entry.of.needs.every((need) => meetsOf(need, lib).some((m) => offeredIn(m, b)));
  }
}

/** The biomes it lives, lies, happens or is offered in. */
export function biomesOf(entry: Entry, lib: Library = GAME): Biome[] {
  return lib.biomes.filter((b) => isIn(entry, b, lib));
}

/** An entry related to this one: its kind, id and name's key (whether the name may show is the screen's). */
export interface Related {
  kind: Entry['kind'];
  id: string;
  name: string;
}

export interface Relations {
  /** What it eats: other entries, then the food it absorbs. */
  eats: Related[];
  /** What eats it. */
  eatenBy: Related[];
  /** The family eating it leans the offer towards. */
  leans: Family | null;
  /** What leans the offer towards a mutation's family. */
  leanedBy: Related[];
  /** The synergies a mutation is part of; the mutations a synergy needs (a tag: each that has it). */
  with: Related[];
  /** What an event brings, or the events that bring an organism or food. */
  brings: Related[];
}

const related = (kind: Entry['kind'], of: { id: string; name: string }): Related => ({
  kind,
  id: of.id,
  name: of.name,
});

/** Its relations by the content: what eats what, what leans the offer, what grows together, what an event brings. */
export function relationsOf(entry: Entry, lib: Library = GAME): Relations {
  const out: Relations = { eats: [], eatenBy: [], leans: null, leanedBy: [], with: [], brings: [] };
  const asFood = (food: Resource['food'], sizeClass?: number) =>
    lib.organisms.filter((o) => mayEat(o, sizeClass === undefined ? { food } : { food, sizeClass }));
  switch (entry.kind) {
    case 'organism': {
      const o = entry.of;
      out.eats = [
        ...lib.organisms
          .filter((prey) => prey !== o && mayEat(o, { food: foodOf(prey), sizeClass: prey.sizeClass }))
          .map((p) => related('organism', p)),
        ...lib.resources.filter((r) => o.diet.includes(r.food)).map((r) => related('resource', r)),
      ];
      out.eatenBy = asFood(foodOf(o), o.sizeClass)
        .filter((h) => h !== o)
        .map((h) => related('organism', h));
      out.leans = o.yields.bias ?? null;
      out.brings = lib.events.filter((e) => bringsIt(e, o)).map((e) => related('event', e));
      break;
    }
    case 'resource': {
      const r = entry.of;
      out.eatenBy = asFood(r.food).map((h) => related('organism', h));
      out.leans = r.bias ?? null;
      out.brings = lib.events
        .filter((e) => e.effect.kind !== 'migration' && e.effect.resource === r.id)
        .map((e) => related('event', e));
      break;
    }
    case 'mutation': {
      const m = entry.of;
      out.leanedBy = [
        ...lib.organisms.filter((o) => o.yields.bias === m.family).map((o) => related('organism', o)),
        ...lib.resources.filter((r) => r.bias === m.family).map((r) => related('resource', r)),
      ];
      out.with = lib.synergies
        .filter((s) => s.needs.some((need) => meetsOf(need, lib).includes(m)))
        .map((s) => related('synergy', s));
      break;
    }
    case 'synergy':
      out.with = [...new Set(entry.of.needs.flatMap((need) => meetsOf(need, lib)))].map((m) =>
        related('mutation', m),
      );
      break;
    case 'event': {
      const e = entry.of;
      const { effect } = e;
      out.brings =
        effect.kind === 'migration'
          ? lib.organisms.filter((o) => o.id === effect.organism).map((o) => related('organism', o))
          : lib.resources.filter((r) => r.id === effect.resource).map((r) => related('resource', r));
      out.brings.push(
        ...lib.organisms.filter((o) => o.appearsWhen?.event === e.id).map((o) => related('organism', o)),
      );
      break;
    }
  }
  return out;
}

/** Does this event bring this organism: by migration, or as a guest while it lasts? */
function bringsIt(e: EcoEvent, o: Organism): boolean {
  return (e.effect.kind === 'migration' && e.effect.organism === o.id) || o.appearsWhen?.event === e.id;
}

/** The marker of a home or spot kind in the modules' legend (`o`, `h`, `r`…). */
function markOf(kind: string): string | undefined {
  return Object.entries(CELL_LEGEND).find(([, name]) => name === kind)?.[0];
}

/**
 * The module roles that hold most of a marker, the densest first: those with at least half as many a module as the
 * densest, at most two. None for a marker no module holds.
 */
export function rolesWith(mark: string, modules: readonly MapModule[]): ModuleRole[] {
  const per = new Map<ModuleRole, { marks: number; modules: number }>();
  for (const m of modules) {
    const was = per.get(m.role) ?? { marks: 0, modules: 0 };
    const marks = m.cells.join('').split(mark).length - 1;
    per.set(m.role, { marks: was.marks + marks, modules: was.modules + 1 });
  }
  const density = [...per].map(([role, n]) => ({ role, d: n.marks / n.modules })).filter((r) => r.d > 0);
  const top = Math.max(0, ...density.map((r) => r.d));
  return density
    .filter((r) => r.d >= top / 2)
    .sort((a, b) => b.d - a.d)
    .slice(0, 2)
    .map((r) => r.role);
}

/** What Field Notes adds to a clue: where (module roles), when (events, or the earliest a run may see it). */
export interface Notes {
  where: ModuleRole[];
  /** The events it comes with. */
  when: Related[];
  /** An event: the earliest second of a run it may begin. */
  from: number | null;
  /** A mutation: the research node that opens it to the offer. */
  research: string | null;
  /** A mutation: what leans the offer towards it; a synergy: what it needs. */
  names: Related[];
}

const STEPS_PER_SECOND = 60;

/** The modules of the biomes it is found in. */
function modulesFor(entry: Entry, lib: Library): MapModule[] {
  const biomes = new Set(biomesOf(entry, lib).map((b) => b.id));
  return lib.modules.filter((m) => biomes.has(m.biome));
}

/** Where food of a resource lies: its spot kind's marker, in its biomes' modules. */
function whereFood(r: Resource, lib: Library): ModuleRole[] {
  const entry: Entry = { kind: 'resource', of: r };
  const biome = biomesOf(entry, lib)[0];
  const spot = biome && Object.entries(biome.spots).find(([, id]) => id === r.id)?.[0];
  const mark = spot && markOf(spot);
  return mark ? rolesWith(mark, modulesFor(entry, lib)) : [];
}

/** Where an event happens: where the food it grows lies, or where the organism it brings lives. */
function whereEvent(e: EcoEvent, lib: Library): ModuleRole[] {
  const { effect } = e;
  if (effect.kind !== 'migration') {
    const r = lib.resources.find((x) => x.id === effect.resource);
    return r ? whereFood(r, lib) : [];
  }
  const o = lib.organisms.find((x) => x.id === effect.organism);
  return o ? whereHome(o, lib) : [];
}

function whereHome(o: Organism, lib: Library): ModuleRole[] {
  const mark = markOf(HOMES[o.role]);
  return mark ? rolesWith(mark, modulesFor({ kind: 'organism', of: o }, lib)) : [];
}

/** The Field Notes of an entry: the module and the event its clue speaks of. */
export function notesOf(entry: Entry, lib: Library = GAME, research = RESEARCH): Notes {
  const notes: Notes = { where: [], when: [], from: null, research: null, names: [] };
  const relations = relationsOf(entry, lib);
  switch (entry.kind) {
    case 'organism': {
      const o = entry.of;
      const guest = o.appearsWhen && lib.events.find((e) => e.id === o.appearsWhen?.event);
      // A guest comes to its event's place.
      notes.where = guest ? whereEvent(guest, lib) : whereHome(o, lib);
      notes.when = relations.brings;
      break;
    }
    case 'resource':
      notes.where = whereFood(entry.of, lib);
      notes.when = relations.brings;
      break;
    case 'event':
      notes.where = whereEvent(entry.of, lib);
      notes.from = Math.round(entry.of.earliest / STEPS_PER_SECOND);
      break;
    case 'mutation': {
      const { id } = entry.of;
      const node = research.find((r) => r.unlocks.kind === 'mutation' && r.unlocks.mutation === id);
      notes.research = node?.name ?? null;
      notes.names = relations.leanedBy;
      break;
    }
    case 'synergy':
      notes.names = relations.with;
      break;
  }
  return notes;
}
