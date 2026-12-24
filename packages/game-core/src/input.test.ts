import { describe, expect, it } from 'vitest';
import {
  BUTTON,
  buttonsOf,
  clampFrame,
  type InputFrame,
  isHeld,
  isInputFrame,
  moveVector,
  NEUTRAL_FRAME,
  packFrame,
  quantizeMove,
  REROLL,
  sameFrame,
  unpackFrame,
} from './input';

describe('the input frame', () => {
  it('clamps anything into range, and an in-range frame stays itself', () => {
    const wild = clampFrame({ x: 999.7, y: Number.NaN, buttons: 0xff, choose: 4 });
    expect(wild).toEqual({ x: 127, y: 0, buttons: BUTTON.pause | BUTTON.quit });
    expect(clampFrame({ x: -0.5, y: Number.NEGATIVE_INFINITY, buttons: 0 })).toEqual(NEUTRAL_FRAME);
    expect(clampFrame({ x: -12, y: 7, buttons: 1, choose: 2 })).toEqual({
      x: -12,
      y: 7,
      buttons: 1,
      choose: 2,
    });
  });

  it('knows a valid frame', () => {
    expect(isInputFrame(NEUTRAL_FRAME)).toBe(true);
    expect(isInputFrame({ x: 127, y: -127, buttons: 1, choose: 0 })).toBe(true);
    expect(isInputFrame({ x: 0, y: 0, buttons: 0, choose: REROLL })).toBe(true);
    expect(unpackFrame(packFrame({ x: 0, y: 0, buttons: 0, choose: REROLL })).choose).toBe(REROLL);
    const bad: InputFrame[] = [
      { x: 128, y: 0, buttons: 0 },
      { x: 0, y: 0.5, buttons: 0 },
      { x: 0, y: 0, buttons: 4 },
      { x: 0, y: 0, buttons: 2 ** 32 },
      { x: 0, y: 0, buttons: 0, choose: REROLL + 1 },
      { x: 0, y: 0, buttons: 0, choose: -1 },
    ];
    for (const frame of bad) expect(isInputFrame(frame), JSON.stringify(frame)).toBe(false);
  });

  it('quantizes a direction: full strength on the circle, partial strength kept, longer shortened', () => {
    expect(quantizeMove(1, 0)).toEqual({ x: 127, y: 0 });
    expect(quantizeMove(0, -0.5)).toEqual({ x: 0, y: -63 });
    expect(quantizeMove(1, 1)).toEqual({ x: 90, y: 90 });
    expect(quantizeMove(30, -40)).toEqual({ x: 76, y: -102 });
    expect(quantizeMove(Number.NaN, 0)).toEqual({ x: 0, y: 0 });
  });

  it('reads a move never longer than 1', () => {
    for (let x = -127; x <= 127; x += 2)
      for (let y = -127; y <= 127; y += 2) {
        const v = moveVector({ x, y, buttons: 0 });
        expect(v.x * v.x + v.y * v.y).toBeLessThanOrEqual(1 + 1e-12);
      }
    expect(moveVector({ x: 127, y: 0, buttons: 0 })).toEqual({ x: 1, y: 0 });
  });

  it('packs to one word and back, choice and buttons included', () => {
    const words = new Set<number>();
    for (const x of [-127, -1, 0, 127])
      for (const y of [-127, 0, 1, 127])
        for (const buttons of [0, buttonsOf({ pause: true }), buttonsOf({ quit: true })])
          for (const choose of [undefined, 0, 1, 2]) {
            const frame: InputFrame = choose === undefined ? { x, y, buttons } : { x, y, buttons, choose };
            const word = packFrame(frame);
            expect(sameFrame(unpackFrame(word), frame)).toBe(true);
            words.add(word);
          }
    expect(words.size).toBe(4 * 4 * 3 * 4);
    expect(isHeld({ x: 0, y: 0, buttons: 1 }, 'pause')).toBe(true);
  });
});
