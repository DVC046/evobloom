// The creature sheet (`/?creatures=<page>&rank=<1–3>`, development; CreatureSheet.tsx): every set of the parts on the
// body, a page of `PER_PAGE` at a time, the fewest parts first. Plain data, so the pages are tested in Node.

/** Creatures on one page. */
export const PER_PAGE = 8;
/** The time the sheet's script takes, in seconds, round after round (`SCRIPT`). */
export const ROUND = 6;
/** Where a still sheet (reduced motion) holds the script: swimming, veiled. */
export const STILL_AT = ROUND / 2;

/**
 * What the sheet's creatures do in a round, each at its second: a meal, a hit, a heal, the pulse charging and
 * going off, a burst. Their speed and the veil rise and fall with the round.
 */
export const SCRIPT: readonly {
  at: number;
  event: 'fed' | 'hurt' | 'healed' | 'charge' | 'fired' | 'burst';
}[] = [
  { at: 0.4, event: 'fed' },
  { at: 1.4, event: 'hurt' },
  { at: 2.2, event: 'healed' },
  { at: 3, event: 'charge' },
  { at: 4, event: 'fired' },
  { at: 4.8, event: 'burst' },
];

/** The share of top speed and the veil at second `t` of a round: 0 at its start, 1 halfway. */
export function swellAt(t: number): number {
  return 0.5 - 0.5 * Math.cos((2 * Math.PI * t) / ROUND);
}

/** Every subset of `n` things as their indices: the fewest first, then in order. */
export function subsets(n: number): number[][] {
  const all: number[][] = [];
  for (let mask = 0; mask < 1 << n; mask++) {
    const set: number[] = [];
    for (let i = 0; i < n; i++) if (mask & (1 << i)) set.push(i);
    all.push(set);
  }
  const order = (a: number[], b: number[]) => {
    for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return (a[i] as number) - (b[i] as number);
    return 0;
  };
  return all.sort((a, b) => a.length - b.length || order(a, b));
}

export function pagesOf(n: number): number {
  return Math.ceil(2 ** n / PER_PAGE);
}

/** The sets of `items` on page `page`. */
export function pageOf<T>(items: readonly T[], page: number): T[][] {
  return subsets(items.length)
    .slice(page * PER_PAGE, (page + 1) * PER_PAGE)
    .map((set) => set.map((i) => items[i] as T));
}

/** The page and the rank a visit asks for, within what there is. */
export function sheetOf(search: string, pages: number): { page: number; rank: number } {
  const params = new URLSearchParams(search);
  const within = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, Math.floor(v) || lo));
  return {
    page: within(Number(params.get('creatures')), 0, pages - 1),
    rank: within(Number(params.get('rank')), 1, 3),
  };
}

/** Where the `i`th of `count` stands in `cols` columns `gap` apart, the grid centred on the origin. */
export function cellOf(i: number, count: number, cols: number, gap: number): { x: number; z: number } {
  const rows = Math.ceil(count / cols);
  return { x: ((i % cols) - (cols - 1) / 2) * gap, z: (Math.floor(i / cols) - (rows - 1) / 2) * gap };
}
