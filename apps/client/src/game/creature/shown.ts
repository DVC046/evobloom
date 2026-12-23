// The creature on screen, for the dev handle (`main.tsx`). No three here: the main chunk imports it.

/** What the creature on screen costs: its draw calls (shadows included), its body's, and each grown part's. */
export interface CreatureStats {
  calls: number;
  body: number;
  /** The most it may cost with all six parts, and one part (parts.ts). */
  budget: number;
  partBudget: number;
  parts: { asset: string; calls: number; placeholder: boolean }[];
}

let read: (() => CreatureStats) | null = null;

/** The scene tells how to measure its creature; null when it goes. */
export function showCreature(next: (() => CreatureStats) | null): void {
  read = next;
}

export function creatureStats(): CreatureStats | null {
  return read?.() ?? null;
}
