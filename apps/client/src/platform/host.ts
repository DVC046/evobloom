// The host of this visit (docs/systems/host.md) and what the interface shows of it: whether the profile
// is saved, and what went wrong with it.
import { BrowserHost, type Host, MemoryHost, type SaveProblem } from '@eb/host';
import type { RunSummary, Species } from '@eb/shared/schemas';
import { newProfile, type Profile, type Settings } from '@eb/shared/schemas/profile';
import { create } from 'zustand';
import { databaseStore, localStore } from './storage';

/** `/?fresh`: a new profile in memory; the one on the device is neither read nor written. */
export function createHost(search: string): Host {
  if (new URLSearchParams(search).has('fresh')) return new MemoryHost();
  return new BrowserHost([databaseStore, localStore], newSaveId);
}

/** Not `randomUUID`: a phone on the desk opens the game over plain http, where it does not exist. */
function newSaveId(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(12));
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

const host = createHost(globalThis.location?.search ?? '');

interface Saves {
  saved: boolean;
  /** What the player should know; `recovered` lost nothing and stays in the console. */
  problem: Exclude<SaveProblem, 'recovered'> | null;
}

export const useSaves = create<Saves>(() => ({ saved: false, problem: null }));

/** The profile as it stands this visit: what a run starts from (`runOptions`). */
let current: Profile = newProfile();

export function currentProfile(): Profile {
  return current;
}

/** The profile, before the first render. */
export async function openProfile(): Promise<Profile> {
  const { profile, saved, problems } = await host.load();
  current = profile;
  if (problems.length > 0) console.warn(`[host] the saved profile: ${problems.join(', ')}`);
  useSaves.setState({ saved, problem: problems.find((p) => p !== 'recovered') ?? null });
  return profile;
}

export async function saveSettings(settings: Settings): Promise<void> {
  const answer = await host.saveSettings(settings);
  if (!answer.ok) return;
  current = { ...current, settings };
  const { saved, problem } = answer;
  // A profile set aside stays on show for the visit; a failure to save shows while it lasts.
  useSaves.setState((s) => ({
    saved,
    problem: problem && problem !== 'recovered' ? problem : s.problem === 'set_aside' ? s.problem : null,
  }));
}

/** The species recorded this visit; the profile keeps none before card M4.D1. */
let species: readonly Species[] = [];

export function keptSpecies(): readonly Species[] {
  return species;
}

/**
 * What an ended run adds, for this visit at once, so that the next run finds nothing new twice. The host is told too:
 * until card M4.D1 it answers `not_yet`, and a reload forgets the gains; from then on its profile is the one that holds.
 */
export async function recordRun(
  summary: RunSummary,
  gains: { readonly entries: readonly string[]; readonly insight: number; readonly species: Species | null },
): Promise<void> {
  const { archive, insight } = current;
  current = {
    ...current,
    archive: { ...archive, discovered: [...archive.discovered, ...gains.entries] },
    insight: insight + gains.insight,
  };
  if (gains.species) species = [...species, gains.species];
  const answer = await host.finishRun(summary);
  if (answer.ok) current = answer.profile;
}

/** `name` is free already (rules/species.ts `uniqueName`). */
export async function renameSpecies(id: string, name: string): Promise<void> {
  species = species.map((s) => (s.id === id ? { ...s, name } : s));
  const answer = await host.renameSpecies(id, name);
  if (answer.ok) current = answer.profile;
}
