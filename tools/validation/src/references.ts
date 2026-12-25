// References between content kinds (golden rule 2): every id a file names exists, every biome can
// make a map (a start and a goal module), research opens each mutation that waits for it, once, and every
// moment that sounds has one cue. Reads the data files directly, as content.ts does.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  type Biome,
  type EcoEvent,
  type MapModule,
  type Mutation,
  type Organism,
  type Research,
  type Sound,
  SoundMoment,
  type Synergy,
} from '@eb/shared/schemas';
import type { Problem } from './content.ts';
import { GAME_DATA } from './paths.ts';

function load<T>(dir: string): { file: string; entry: T }[] {
  const abs = join(GAME_DATA, 'data', dir);
  if (!existsSync(abs)) return [];
  return readdirSync(abs)
    .filter((f) => f.endsWith('.json'))
    .flatMap((f) => {
      try {
        return [{ file: join(abs, f), entry: JSON.parse(readFileSync(join(abs, f), 'utf8')) as T }];
      } catch {
        return []; // content.ts reports bad JSON
      }
    });
}

export function referenceProblems(): Problem[] {
  const problems: Problem[] = [];
  const ids = (dir: string) => new Set(load<{ id: string }>(dir).map((e) => e.entry.id));
  const organisms = ids('organisms');
  const resources = ids('resources');
  const events = ids('events');
  const biomes = ids('biomes');
  const need = (file: string, set: Set<string>, id: string | undefined, what: string) => {
    if (id !== undefined && !set.has(id)) problems.push({ file, problem: `unknown ${what} "${id}"` });
  };

  for (const { file, entry } of load<Organism>('organisms'))
    need(file, events, entry.appearsWhen?.event, 'event');
  for (const { file, entry } of load<EcoEvent>('events')) {
    const e = entry.effect;
    if (e?.kind === 'migration') need(file, organisms, e.organism, 'organism');
    else if (e) need(file, resources, e.resource, 'resource');
  }
  const mutations = load<Mutation>('mutations');
  const matched = new Set(mutations.flatMap((m) => [m.entry.id, ...(m.entry.tags ?? [])]));
  for (const { file, entry } of load<Synergy>('synergies'))
    for (const n of entry.needs ?? []) need(file, matched, n, 'mutation or tag');
  const researched = load<Research>('research').flatMap(({ file, entry }) =>
    entry.unlocks?.kind === 'mutation' ? [{ file, id: entry.unlocks.mutation }] : [],
  );
  const waiting = mutations.filter((m) => m.entry.unlock === 'research');
  const waitingIds = new Set(waiting.map((m) => m.entry.id));
  for (const { file, id } of researched) need(file, waitingIds, id, 'mutation with unlock "research"');
  for (const { file, entry } of waiting) {
    const nodes = researched.filter((r) => r.id === entry.id).length;
    if (nodes !== 1) problems.push({ file, problem: `${nodes} research nodes unlock it, not 1` });
  }
  const modules = load<MapModule>('modules');
  for (const { file, entry } of modules) need(file, biomes, entry.biome, 'biome');
  for (const { file, entry } of load<Biome>('biomes')) {
    for (const p of entry.populations ?? []) need(file, organisms, p.organism, 'organism');
    for (const r of Object.values(entry.spots ?? {})) need(file, resources, r, 'resource');
    for (const e of entry.events ?? []) need(file, events, e, 'event');
    const roles = new Set(modules.filter((m) => m.entry.biome === entry.id).map((m) => m.entry.role));
    for (const role of ['start', 'goal'] as const)
      if (!roles.has(role)) problems.push({ file, problem: `no ${role} module of this biome` });
  }
  const sounds = load<Sound>('sounds');
  for (const { file, entry } of sounds) if (entry.kind === 'loop') need(file, biomes, entry.biome, 'biome');
  for (const moment of SoundMoment.options) {
    const cues = sounds.filter((s) => s.entry.kind === 'cue' && s.entry.on === moment).length;
    if (cues !== 1)
      problems.push({
        file: join(GAME_DATA, 'data', 'sounds'),
        problem: `${cues} cues for "${moment}", not 1`,
      });
  }
  return problems;
}
