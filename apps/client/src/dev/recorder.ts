// The run recorder (docs/systems/testing.md#a-recorded-run), development only: the run on screen as a file, and the
// last runs that were left. Types only from the game: the title must not load the simulation.
import { RUN_FILE_VERSION, type RunFile } from '@eb/shared/schemas';
import type { Session } from '../game/session';

/** So many left runs are kept, until the page is closed. */
export const KEPT = 5;
const kept: RunFile[] = [];

/** `?dev` in a development build. */
export function wantsDev(search: string): boolean {
  return import.meta.env.DEV && new URLSearchParams(search).has('dev');
}

/** What the run started from, read off its world. */
function startOf({ body, pool, adaptation, rerolls, deepRanks, gentle }: Session['world']): RunFile['start'] {
  const unlocked = pool.filter((m) => m.unlock === 'research').map((m) => m.id);
  const adapted = adaptation ? { adaptation: adaptation.id } : {};
  return { body: body.id, unlocked, ...adapted, rerolls, deepRanks, gentle };
}

export function runFileOf(session: Session, sample: string): RunFile {
  const { seed, step, hash } = session.projection();
  return {
    version: RUN_FILE_VERSION,
    sample,
    seed,
    start: startOf(session.world),
    step,
    hash,
    log: session.log(),
  };
}

/** Keeps a run that is left; one that never stepped is none (strict mode mounts twice). */
export function keepRun(session: Session, sample: string): void {
  if (session.world.step === 0) return;
  kept.unshift(runFileOf(session, sample));
  kept.length = Math.min(kept.length, KEPT);
}

/** The newest first. */
export function keptRuns(): readonly RunFile[] {
  return kept;
}

export function fileName({ sample, seed, step }: RunFile): string {
  return `evobloom-${sample}-${seed}-${step}.json`;
}

/** Hands the file to the browser's downloads; works on plain http, as a phone on the local network has it. */
export function download(run: RunFile): void {
  const url = URL.createObjectURL(new Blob([`${JSON.stringify(run)}\n`], { type: 'application/json' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName(run);
  link.click();
  // A phone may ask first: the file must still be there after the answer.
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
