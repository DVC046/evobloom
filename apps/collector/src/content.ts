// What the report reads of the content: the mutations with their families, and the rare ids (rarity rare or ancient).
import { MUTATIONS, ORGANISMS } from '@eb/game-data';
import type { ReportContent } from './report';

export function reportContent(): ReportContent {
  const rare = [...MUTATIONS, ...ORGANISMS].filter((c) => c.rarity === 'rare' || c.rarity === 'ancient');
  return {
    mutations: MUTATIONS.map(({ id, family }) => ({ id, family })),
    rare: new Set(rare.map((c) => c.id)),
  };
}
