// A run's end for the result screen (docs/game/13-ui-ux.md#results): the summary the session tallied, with
// the names' keys the content holds, as plain data the flow store keeps once the run is gone.
import type { RunResult } from '../app/flow';
import type { Session } from './session';

/** How long an ended run stays on screen before its result, in ms: the goal's light, the last bite. Quit: none. */
export const END_SHOWN_MS = 1600;

/** Null while the run goes on. */
export function resultOf(session: Session): RunResult | null {
  const { content } = session.world;
  const summary = session.summary();
  if (summary.outcome === null) return null;
  return {
    outcome: summary.outcome,
    steps: summary.steps,
    sizeClass: summary.sizeClass,
    mutations: summary.mutations.map(({ id, rank }) => {
      const mutation = content.mutations.get(id);
      return { id, family: mutation?.family ?? '', name: mutation?.name ?? id, rank };
    }),
    killedBy: summary.killedBy && (content.organisms.get(summary.killedBy)?.name ?? null),
  };
}
