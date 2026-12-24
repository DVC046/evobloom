import { Rng } from '@eb/shared';
import { describe, expect, it } from 'vitest';
import { type InputFrame, NEUTRAL_FRAME, packFrame } from './input';
import { decodeLog, encodeLog, MAX_LOG_CHARS, MAX_LOG_STEPS } from './log';
import { RULES_VERSION } from './world';

const still = packFrame(NEUTRAL_FRAME).toString(36);
const east = packFrame({ x: 127, y: 0, buttons: 0 }).toString(36);

describe('the input log', () => {
  it('gives back every frame, choices and extremes included', () => {
    const rng = new Rng('frames');
    const frames: InputFrame[] = [
      { x: -127, y: -127, buttons: 0 },
      { x: 127, y: 127, buttons: 1, choose: 2 },
    ];
    for (let i = 0; i < 2_000; i++) {
      const base = { x: rng.int(-127, 127), y: rng.int(-127, 127), buttons: rng.int(0, 1) };
      const frame = rng.chance(0.1) ? { ...base, choose: rng.int(0, 2) } : base;
      for (let n = rng.int(1, 40); n > 0; n--) frames.push(frame);
    }
    expect(decodeLog(encodeLog(frames))).toEqual({ rules: RULES_VERSION, frames });
  });

  it('writes runs of equal frames, and an empty log', () => {
    const frames = [...Array<InputFrame>(600).fill(NEUTRAL_FRAME), { x: 127, y: 0, buttons: 0 }];
    expect(encodeLog(frames, 2)).toBe(`eb1.2.${still}*go,${east}`);
    expect(encodeLog([], 2)).toBe('eb1.2.');
    expect(decodeLog('eb1.2.')).toEqual({ rules: 2, frames: [] });
  });

  it('brings a frame into range as the step does', () => {
    expect(encodeLog([{ x: 900, y: 0.5, buttons: 0 }], 2)).toBe(`eb1.2.${east}`);
  });

  it.each([
    ['nothing', ''],
    ['another format', `eb2.2.${still}`],
    ['no rules', `eb1..${still}`],
    ['rules 0', `eb1.0.${still}`],
    ['an empty run', `eb1.2.${still},`],
    ['a space', `eb1.2. ${still}`],
    ['a line end', `eb1.2.${still}\n`],
    ['capitals', `eb1.2.${still.toUpperCase()}`],
    ['a leading zero', `eb1.2.0${still}`],
    ['a count of 0', `eb1.2.${still}*0`],
    ['a count of 1', `eb1.2.${still}*1`],
    ['no count', `eb1.2.${still}*`],
    ['one run in two', `eb1.2.${still},${still}*3`],
    ['an axis out of range', `eb1.2.${(255).toString(36)}`],
    ['a button that is not there', `eb1.2.${(0x047f7f).toString(36)}`],
    ['a choice past the reroll', `eb1.2.${(0x05007f7f).toString(36)}`],
    ['a word over 32 bits', `eb1.2.${(2 ** 32 + 0x7f7f).toString(36)}`],
  ])('refuses %s', (_, text) => {
    expect(() => decodeLog(text)).toThrow(/decodeLog/);
  });

  it('refuses more steps than the longest log, before making them', () => {
    const max = MAX_LOG_STEPS.toString(36);
    expect(decodeLog(`eb1.2.${still}*${max}`).frames.length).toBe(MAX_LOG_STEPS);
    expect(() => decodeLog(`eb1.2.${still}*${max},${east}`)).toThrow(/steps/);
    expect(() => decodeLog(`eb1.2.${still}*zzzzzz`)).toThrow(/steps/);
    expect(() => decodeLog('x'.repeat(MAX_LOG_CHARS + 1))).toThrow(/characters/);
    expect(() => encodeLog(Array(MAX_LOG_STEPS + 1).fill(NEUTRAL_FRAME))).toThrow(/steps/);
  });

  it('the longest log that changes every step fits', () => {
    const widest = { x: 127, y: 127, buttons: 1, choose: 2 };
    const frames = Array.from({ length: MAX_LOG_STEPS }, (_, i) => (i % 2 ? widest : { ...widest, x: 126 }));
    const text = encodeLog(frames);
    expect(text.length).toBeLessThanOrEqual(MAX_LOG_CHARS);
    expect(decodeLog(text).frames.length).toBe(MAX_LOG_STEPS);
  });
});
