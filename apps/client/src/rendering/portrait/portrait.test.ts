import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { frameOf, sizeShare } from './framing';
import { creaturePortrait, keyOf, type PortraitSpec } from './spec';
import { createStudio, type Drawer } from './studio';

const of = (asset: string): PortraitSpec => ({ kind: 'model', asset });
const grown = (asset: string, rank: number) => ({
  mutation: { part: { asset, socket: 'top' as const } },
  rank,
});

describe('a portrait spec', () => {
  it('has one key for one picture, whatever the order of the parts', () => {
    const body = { asset: 'blob' };
    const a = creaturePortrait(body, [grown('tail', 1), grown('pores', 2)], 2);
    const b = creaturePortrait(body, [grown('pores', 2), grown('tail', 1)], 2);
    expect(keyOf(a)).toBe(keyOf(b));
    expect(keyOf(creaturePortrait(body, [grown('pores', 2), grown('tail', 2)], 2))).not.toBe(keyOf(a));
    expect(keyOf({ ...a, sizeClass: 3 })).not.toBe(keyOf(a));
    expect(keyOf({ ...a, colour: 'other' })).not.toBe(keyOf(a));
  });

  it('shows an offered mutation at its new rank, once, and comes close to it', () => {
    const spec = creaturePortrait({ asset: 'blob' }, [grown('tail', 1), grown('pores', 1)], 2, {
      offered: grown('tail', 2),
    });
    expect(spec.focus).toBe('tail');
    expect(spec.parts.map((p) => [p.asset, p.rank])).toEqual([
      ['pores', 1],
      ['tail', 2],
    ]);
  });
});

describe('the framing', () => {
  const all = { l: -2, r: 2, b: -1, t: 1 };
  it('holds all of it, and a small creature fills less', () => {
    expect(frameOf(all).half).toBeGreaterThan(2);
    expect(frameOf(all, sizeShare(1)).half).toBeGreaterThan(frameOf(all, sizeShare(5)).half);
    expect(sizeShare(0)).toBe(sizeShare(1));
    expect(sizeShare(9)).toBe(1);
  });
  it('centres on a part, all of the part inside', () => {
    const part = { l: 1, r: 2, b: 0, t: 1 };
    const frame = frameOf(all, 1, part);
    expect([frame.x, frame.y]).toEqual([1.5, 0.5]);
    expect(frame.half).toBeGreaterThan(0.5);
    expect(frame.half).toBeLessThan(frameOf(all).half);
  });
});

describe('the studio', () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());

  function setUp(capacity = 2) {
    const draw = vi.fn(async (spec: PortraitSpec) => {
      if (keyOf(spec) === 'model:bad') throw new Error('no such model');
      return `url:${keyOf(spec)}`;
    });
    const dispose = vi.fn();
    const open = vi.fn(async (): Promise<Drawer> => ({ draw, dispose }));
    return { draw, dispose, open, studio: createStudio(open, { capacity, idleMs: 1000 }) };
  }

  it('draws a picture once, also when asked twice at a time', async () => {
    const { studio, draw } = setUp();
    const [a, b] = await Promise.all([studio.portrait(of('a')), studio.portrait(of('a'))]);
    expect(a).toBe(b);
    expect(await studio.portrait(of('a'))).toBe(a);
    expect(studio.peek(of('a'))).toBe(a);
    expect(draw).toHaveBeenCalledTimes(1);
  });

  it('keeps no more than its capacity, the lately asked first', async () => {
    const { studio } = setUp();
    await studio.portrait(of('a'));
    await studio.portrait(of('b'));
    studio.peek(of('a'));
    await studio.portrait(of('c'));
    expect(studio.size).toBe(2);
    expect(studio.peek(of('b'))).toBeUndefined();
    expect(studio.peek(of('a'))).toBeDefined();
  });

  it('closes the drawer when idle and opens another when asked again', async () => {
    const { studio, open, dispose } = setUp();
    await studio.portrait(of('a'));
    await vi.advanceTimersByTimeAsync(900);
    expect(dispose).not.toHaveBeenCalled();
    await studio.portrait(of('b'));
    await vi.advanceTimersByTimeAsync(1100);
    expect(dispose).toHaveBeenCalledTimes(1);
    await studio.portrait(of('c'));
    expect(open).toHaveBeenCalledTimes(2);
  });

  it('a failure is told, not kept', async () => {
    const { studio, draw } = setUp();
    await expect(studio.portrait(of('bad'))).rejects.toThrow('no such model');
    expect(studio.peek(of('bad'))).toBeUndefined();
    await expect(studio.portrait(of('bad'))).rejects.toThrow();
    expect(draw).toHaveBeenCalledTimes(2);
  });
});
