import { MATERIAL_SLOTS } from '@eb/shared/rules/assets';
import { describe, expect, it } from 'vitest';
import { batches, fieldSize, PATH } from './field';

describe('the development field', () => {
  it('shows every slot as boxes and spheres, about 300 things, the same every time', () => {
    const all = batches();
    expect(all).toEqual(batches());
    expect(all).toHaveLength(MATERIAL_SLOTS.length * 2);
    expect(all.flatMap((b) => b.things).length).toBeGreaterThan(280);
  });

  it('leaves the path free', () => {
    for (const t of batches().flatMap((b) => b.things))
      expect(Math.abs(Math.hypot(t.x, t.z) - PATH.radius)).toBeGreaterThan(PATH.clear);
  });

  it('reads the size class from the address', () => {
    expect(['?field', '?field=3', '?field=9'].map(fieldSize)).toEqual([1, 3, 5]);
  });
});
