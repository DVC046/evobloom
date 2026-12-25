// The host of this visit (docs/systems/host.md) and what the interface shows of it: whether the profile
// is saved, and what went wrong with it.
import {
  BrowserHost,
  type Changed,
  type Gains,
  type Host,
  MemoryHost,
  NO_GAINS,
  type Recorded,
  type RunSummary,
  type SaveProblem,
} from '@eb/host';
import { newProfile, type Profile, type Settings } from '@eb/shared/schemas/profile';
import { create } from 'zustand';
import { metrics } from './metrics';
import { databaseStore, localStore, oneTabAtATime } from './storage';

/** `/?fresh`: a new profile in memory; the one on the device is neither read nor written. */
export function createHost(search: string): Host {
  if (new URLSearchParams(search).has('fresh')) return new MemoryHost();
  return new BrowserHost([databaseStore, localStore], newSaveId, oneTabAtATime);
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

function settle(answer: Changed): void {
  current = answer.profile;
  if (!answer.ok) return;
  const { saved, problem } = answer;
  // A profile set aside stays on show for the visit; a failure to save shows while it lasts.
  useSaves.setState((s) => ({
    saved,
    problem: problem && problem !== 'recovered' ? problem : s.problem === 'set_aside' ? s.problem : null,
  }));
}

/** One of the host's ops, e.g. `changeProfile((h) => h.research(node))`: `currentProfile` and the title follow it. */
export async function changeProfile(op: (host: Host) => Promise<Changed>): Promise<Changed> {
  const answer = await op(host);
  settle(answer);
  return answer;
}

export async function saveSettings(settings: Settings): Promise<void> {
  await changeProfile((h) => h.saveSettings(settings));
}

/** What an ended run added, and the profile with it. */
export interface Kept {
  readonly gains: Gains;
  readonly profile: Profile;
}

/** Counts an ended run; one counted before adds nothing. */
export async function recordRun(summary: RunSummary, recorded: Recorded): Promise<Kept> {
  const answer = await host.finishRun(summary, recorded);
  settle(answer);
  // Opt-in playtest metrics (metrics.ts): a run counted before is not sent again.
  if (answer.ok || answer.reason !== 'counted')
    metrics.runEnded(summary, answer.ok ? answer.gains.entries : []);
  if (!answer.ok) return { gains: NO_GAINS, profile: answer.profile };
  if (answer.saved && answer.gains.insight > 0) void askToPersist();
  return { gains: answer.gains, profile: answer.profile };
}

let asked = false;

/** Asks the browser, once a visit, not to clear the profile when the device runs short of room. */
async function askToPersist(): Promise<void> {
  if (asked) return;
  asked = true;
  try {
    // Missing over plain http.
    if (!(await navigator.storage?.persisted?.())) await navigator.storage?.persist?.();
  } catch {
    // The profile is saved all the same.
  }
}

/** The profile as the text of a file (host.md#export-and-import). */
export function exportProfile(): Promise<string> {
  return host.exportProfile();
}
