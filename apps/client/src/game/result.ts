// A run's end (docs/game/13-ui-ux.md#results): the plain data the results screen shows of it and of what it added, kept by the flow store once the run is gone: names as text keys.
import type { ContentIndex } from '@eb/game-core';
import { RESEARCH } from '@eb/game-data';
import type { DiscoveryKind } from '@eb/shared/schemas';
import type { RunResult } from '../app/flow';
import type { Kept } from '../platform/host';
import type { Session } from './session';

/** How long an ended run stays on screen before its result, in ms: the goal's light, the last bite. Quit: none. */
export const END_SHOWN_MS = 1600;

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

/** The cheapest research not bought that the Insight does not reach yet, or null when it reaches all. */
export function nextResearch(
  total: number,
  bought: readonly string[],
): { name: string; cost: number } | null {
  const [next] = RESEARCH.filter((r) => r.cost > total && !bought.includes(r.id)).sort(
    (a, b) => a.cost - b.cost,
  );
  return next ? { name: next.name, cost: next.cost } : null;
}

/** Null while the run goes on. */
export function resultOf(session: Session, { gains, profile }: Kept): RunResult | null {
  const { content } = session.world;
  const summary = session.summary();
  const { outcome } = summary;
  if (outcome === null) return null;
  return {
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
    insight: {
      gained: gains.insight,
      total: profile.insight,
      next: nextResearch(profile.insight, profile.research),
    },
    species: gains.species && { id: gains.species.id, name: gains.species.name },
  };
}
