// A run's end (docs/game/13-ui-ux.md#results): what it adds to the profile, by the shared rules, and the plain data
// the results screen shows of it, kept by the flow store once the run is gone: names as text keys.
import type { ContentIndex } from '@eb/game-core';
import { RESEARCH } from '@eb/game-data';
import { insightFor, newEntries } from '@eb/shared/rules/insight';
import { speciesOf } from '@eb/shared/rules/species';
import type { DiscoveryKind, RunSummary, Species } from '@eb/shared/schemas';
import type { Profile } from '@eb/shared/schemas/profile';
import type { RunResult } from '../app/flow';
import type { Session } from './session';

/** How long an ended run stays on screen before its result, in ms: the goal's light, the last bite. Quit: none. */
export const END_SHOWN_MS = 1600;

/** What was kept before the run, and its day. */
export interface Before {
  readonly profile: Pick<Profile, 'archive' | 'insight'>;
  readonly species: readonly Species[];
  /** `YYYY-MM-DD`. */
  readonly date: string;
}

/** What a run adds to what is kept. */
export interface Gains {
  readonly entries: readonly string[];
  readonly insight: number;
  readonly species: Species | null;
}

export interface RunEnd {
  readonly summary: RunSummary;
  readonly gains: Gains;
  readonly result: RunResult;
}

/** The player's own day, `YYYY-MM-DD`. */
export function dayOf(now: Date): string {
  const two = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}`;
}

function entryOf(content: ContentIndex, id: string): { id: string; kind: DiscoveryKind; name: string } | [] {
  const kinds = [
    ['organism', content.organisms.get(id)],
    ['mutation', content.mutations.get(id)],
    ['synergy', content.synergies.find((s) => s.id === id)],
    ['event', content.events.get(id)],
    ['resource', content.resources.get(id)],
  ] as const;
  for (const [kind, found] of kinds) if (found) return { id, kind, name: found.name };
  return [];
}

/** The cheapest research the Insight does not reach yet, or null when it reaches all. */
export function nextResearch(total: number): { name: string; cost: number } | null {
  const [next] = RESEARCH.filter((r) => r.cost > total).sort((a, b) => a.cost - b.cost);
  return next ? { name: next.name, cost: next.cost } : null;
}

/** Null while the run goes on. */
export function endOf(session: Session, { profile, species: known, date }: Before): RunEnd | null {
  const { content } = session.world;
  const summary = session.summary();
  const { outcome } = summary;
  if (outcome === null) return null;
  const mutations = [...content.mutations.values()];
  const gains: Gains = {
    entries: newEntries(summary, profile.archive),
    insight: insightFor(summary, profile.archive),
    species: speciesOf(summary, { mutations, known, date }),
  };
  const total = profile.insight + gains.insight;
  return {
    summary,
    gains,
    result: {
      outcome,
      steps: summary.steps,
      sizeClass: summary.sizeClass,
      mutations: summary.mutations.map(({ id, rank }) => {
        const mutation = content.mutations.get(id);
        return { id, family: mutation?.family ?? '', name: mutation?.name ?? id, rank };
      }),
      killedBy: summary.killedBy && (content.organisms.get(summary.killedBy)?.name ?? null),
      energy: summary.energy,
      objective: { ...summary.objective },
      discoveries: gains.entries.flatMap((id) => entryOf(content, id)),
      insight: { gained: gains.insight, total, next: nextResearch(total) },
      species: gains.species && { id: gains.species.id, name: gains.species.name },
    },
  };
}
