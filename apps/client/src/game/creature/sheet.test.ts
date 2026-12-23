import { describe, expect, it } from 'vitest';
import { cellOf, PER_PAGE, pageOf, pagesOf, ROUND, SCRIPT, sheetOf, subsets, swellAt } from './sheet';

describe('the creature sheet', () => {
  it('shows every set of six parts once, the fewest first, on eight pages', () => {
    const all = subsets(6);
    expect(all).toHaveLength(64);
    expect(new Set(all.map((s) => s.join())).size).toBe(64);
    expect(all.slice(0, 3)).toEqual([[], [0], [1]]);
    expect(all.at(-1)).toEqual([0, 1, 2, 3, 4, 5]);
    expect(pagesOf(6)).toBe(8);
    const items = ['a', 'b', 'c', 'd', 'e', 'f'];
    const pages = Array.from({ length: 8 }, (_, p) => pageOf(items, p));
    for (const page of pages) expect(page).toHaveLength(PER_PAGE);
    expect(pages.flat()).toHaveLength(64);
    expect(pages[7]?.at(-1)).toEqual(items);
  });

  it('reads the page and the rank, within what there is', () => {
    expect(sheetOf('?creatures', 8)).toEqual({ page: 0, rank: 1 });
    expect(sheetOf('?creatures=7&rank=3', 8)).toEqual({ page: 7, rank: 3 });
    expect(sheetOf('?creatures=12&rank=9', 8)).toEqual({ page: 7, rank: 3 });
  });

  it('lays a page out round the origin, and scripts a round', () => {
    expect(cellOf(0, 8, 4, 2)).toEqual({ x: -3, z: -1 });
    expect(cellOf(7, 8, 2, 2)).toEqual({ x: 1, z: 3 });
    expect(swellAt(0)).toBe(0);
    expect(swellAt(ROUND / 2)).toBeCloseTo(1);
    for (const { at } of SCRIPT) expect(at).toBeLessThan(ROUND);
  });
});
