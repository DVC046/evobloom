import { createWorld } from '@eb/game-core';
import { describe, expect, it } from 'vitest';
import { sampleContent, sampleMap } from '../game/samples';
import { SCENE } from '../rendering/palette';
import { drawLife, Lines, PIECES, type PlaceOf } from './lines';

const world = createWorld({ map: sampleMap('first_pool', 1), content: sampleContent(), seed: 1 });
const placeOf: PlaceOf = (who, out) =>
  Object.assign(out, { x: world.organisms[who]?.x, y: world.organisms[who]?.y });
const drawn = (show: { reaches: boolean; homes: boolean }) => {
  const lines = new Lines(world.organisms.length);
  drawLife(lines, world, placeOf, show);
  return lines;
};
const circles = (lines: Lines, color: number) =>
  lines.colors.subarray(0, lines.count).filter((c) => c === color).length / (PIECES * 2);

describe('the reaches and homes', () => {
  it('draws nothing until asked', () => {
    expect(drawn({ reaches: false, homes: false }).count).toBe(0);
  });

  it('draws a circle for every bite, and has room for all at once', () => {
    const lines = drawn({ reaches: true, homes: true });
    expect(circles(lines, SCENE.danger)).toBe(world.organisms.filter((d) => d.bite).length);
    expect(lines.count).toBeLessThan(lines.colors.length);
  });

  it('marks every den, and leaves out the dead', () => {
    const before = drawn({ reaches: false, homes: true }).count;
    const [first] = world.organisms;
    if (!first) throw new Error('an empty pool');
    first.health = 0;
    expect(drawn({ reaches: false, homes: true }).count).toBeLessThan(before);
  });
});
