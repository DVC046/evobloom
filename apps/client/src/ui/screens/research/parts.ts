// What the research screen works out for itself: the order of the nodes and the icon of each.
import type { Research } from '@eb/shared/schemas';
import { type IconName, isIconName } from '../../kit/icons';

const ICONS: Readonly<Record<Exclude<Research['unlocks']['kind'], 'mutation'>, IconName>> = {
  starting_adaptation: 'evolution',
  reroll: 'again',
  deep_ranks: 'objective',
  precise_clues: 'archive',
};

export function iconOf({ unlocks }: Pick<Research, 'unlocks'>): IconName {
  if (unlocks.kind !== 'mutation') return ICONS[unlocks.kind];
  return isIconName(unlocks.mutation) ? unlocks.mutation : 'research';
}

/**
 * First a bought node with a choice to make before a run, then what can still be bought, the cheapest first, then
 * the rest. Taken once as the screen opens: a node bought there stays where it was pressed.
 */
export function orderOf(nodes: readonly Research[], bought: readonly string[]): Research[] {
  const place = (node: Research) => {
    if (!bought.includes(node.id)) return 1;
    return node.unlocks.kind === 'starting_adaptation' ? 0 : 2;
  };
  return [...nodes].sort((a, b) => place(a) - place(b) || a.cost - b.cost);
}
