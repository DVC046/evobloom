import { describe, expect, it } from 'vitest';
import { around, dissolveMotes, distanceOf, heldOf, MOTES, moteAt, NODE } from './layout';

describe('the result stage', () => {
  it('holds the creature alone, or with the Node behind it on success', () => {
    const alone = heldOf('quit', 0.7);
    const won = heldOf('goal', 0.7);
    expect(alone).toMatchObject({ x: 0, y: 0.7, z: 0 });
    expect(won.r).toBeGreaterThan(alone.r);
    // The Node's centre and the creature's both lie inside.
    expect(Math.hypot(won.x - NODE.x, won.z - NODE.z)).toBeLessThan(won.r);
    expect(Math.hypot(won.x, won.y - 0.7, won.z)).toBeLessThan(won.r);
  });

  it('the sphere round two holds both', () => {
    const a = { x: 0, y: 0, z: 0, r: 1 };
    const b = { x: 4, y: 0, z: 0, r: 1 };
    expect(around(a, b)).toEqual({ x: 2, y: 0, z: 0, r: 3 });
    expect(around(a, { x: 0.2, y: 0, z: 0, r: 0.5 })).toBe(a);
  });

  it('stands further back on a narrow window', () => {
    const held = heldOf('goal', 0.7);
    expect(distanceOf(held, 0.5, 24)).toBeGreaterThan(distanceOf(held, 2, 24));
  });

  it('the motes rise from the body and shrink away, the same each time', () => {
    const motes = dissolveMotes();
    expect(motes).toHaveLength(MOTES);
    expect(dissolveMotes()).toEqual(motes);
    const m = { angle: 0, out: 1, phase: 0, size: 0.1 };
    const at = (s: number) => moteAt(m, s, 1, { x: 0, y: 0, z: 0, s: 0 });
    const early = at(0.5);
    const late = at(3);
    expect(late.y).toBeGreaterThan(early.y);
    expect(late.s).toBeLessThan(early.s);
    expect(at(0).s).toBe(0);
  });
});
