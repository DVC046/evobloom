import { MODULES } from '@eb/game-data';
import { cellIndex } from '@eb/shared';
import { CELL, firstPool, isRock, type PoolMap } from '@eb/worldgen';
import { describe, expect, it } from 'vitest';
import { byLook, patchFor, poolLayout, RIM, TILE, within } from './layout';

const map = firstPool(MODULES).map as PoolMap;
const layout = poolLayout(map);

describe('the pool on screen', () => {
  it('puts one rock on every rock cell and round the map, and none in the water', () => {
    const cells = layout.rock.map((r) => `${r.x - 0.5},${r.z - 0.5}`);
    expect(new Set(cells).size).toBe(cells.length);
    for (const r of layout.rock) expect(isRock(map, r.x - 0.5, r.z - 0.5)).toBe(true);
    const inside = map.cells.filter((c) => c === 1).length;
    const round = (map.width + 2 * RIM) * (map.height + 2 * RIM) - map.width * map.height;
    expect(cells.length).toBe(inside + round);
  });

  it('lays silt under all the water', () => {
    const tiles = new Set(layout.silt.map((s) => `${(s.x - TILE / 2) / TILE},${(s.z - TILE / 2) / TILE}`));
    for (let y = 0; y < map.height; y++)
      for (let x = 0; x < map.width; x++)
        if (!isRock(map, x, y))
          expect(tiles.has(`${Math.floor(x / TILE)},${Math.floor(y / TILE)}`)).toBe(true);
  });

  it('grows fronds beside rocks, never on a mark of the map', () => {
    expect(layout.fronds.length).toBeGreaterThan(10);
    const marked = new Set(
      [...map.spots, ...map.homes, map.start, map.goal].map((c) => cellIndex(map, c.x, c.y)),
    );
    expect(layout.vents.length).toBeGreaterThan(0);
    for (const f of [...layout.fronds, ...layout.vents]) {
      expect(isRock(map, f.x - 0.5, f.z - 0.5)).toBe(false);
      expect(marked.has(cellIndex(map, f.x - 0.5, f.z - 0.5))).toBe(false);
    }
  });

  it('lays a shoal on every shallow cell, all one way, and grows nothing there', () => {
    const cells = Uint8Array.from(map.cells);
    const shallow = layout.fronds.map((f) => cellIndex(map, f.x - 0.5, f.z - 0.5));
    for (const i of shallow) cells[i] = CELL.shallow;
    const { shoals, fronds, vents } = poolLayout({ ...map, cells });
    const at = (p: { x: number; z: number }) => cellIndex(map, p.x - 0.5, p.z - 0.5);
    expect(shoals.map(at)).toEqual(shallow);
    expect(shoals.every((s) => s.turn === 0)).toBe(true);
    for (const p of [...fronds, ...vents]) expect(shallow).not.toContain(at(p));
  });

  it('draws every piece in view, also when the view has moved a little since', () => {
    const start = { x: 8, z: 8, reach: 10 };
    const patch = patchFor(null, start);
    expect(within(layout.rock, patch).length).toBeLessThan(layout.rock.length);
    const near = { ...start, x: 9.5 };
    expect(patchFor(patch, near)).toBe(patch);
    const drawn = new Set(within(layout.rock, patch));
    for (const r of within(layout.rock, near)) expect(drawn.has(r)).toBe(true);
    expect(patchFor(patch, { ...start, x: 10.5 })).toMatchObject({ x: 10.5, z: 8 });
    expect(patchFor(patch, { ...start, reach: 12 })).not.toBe(patch);
  });

  it('looks the same every time, and loses nothing among the looks', () => {
    expect(poolLayout(map)).toEqual(layout);
    expect(byLook(layout.rock, 3).flat()).toHaveLength(layout.rock.length);
  });
});
