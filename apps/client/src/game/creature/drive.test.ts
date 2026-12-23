import { PLAYER, type SimEvent } from '@eb/game-core';
import { describe, expect, it } from 'vitest';
import { burstWatch, createDrive, driveHears, driveStep, FED_SECONDS } from './drive';

const at = { step: 10, x: 0, y: 0 };
const heard = (e: Record<string, unknown>) => ({ ...at, ...e }) as unknown as SimEvent;

describe('the drive', () => {
  it('feeds on a meal and settles again', () => {
    const d = createDrive();
    expect(driveHears(d, heard({ type: 'eaten', by: PLAYER, who: 3, id: 'x' }))).toBeNull();
    expect(d.fed).toBe(1);
    driveStep(d, 2, 4, 0.3, FED_SECONDS / 2);
    expect(d).toEqual({ pace: 0.5, fed: 0.5, veil: 0.3 });
    driveStep(d, 9, 4, 0, FED_SECONDS);
    expect(d).toEqual({ pace: 1, fed: 0, veil: 0 });
  });

  it('cues the parts: brace when it is hurt, mend on a heal, the pulse’s charge over its steps', () => {
    const d = createDrive();
    expect(driveHears(d, heard({ type: 'damaged', who: PLAYER, by: 2 }))).toEqual({ clip: 'brace' });
    expect(driveHears(d, heard({ type: 'damaged', who: 2, by: PLAYER }))).toBeNull();
    expect(driveHears(d, heard({ type: 'healed', amount: 1, left: 3 }))).toEqual({ clip: 'mend' });
    expect(driveHears(d, heard({ type: 'pulse_charging', id: 'p', radius: 2, steps: 45 }))).toEqual({
      clip: 'charge',
      seconds: 0.75,
    });
    expect(driveHears(d, heard({ type: 'pulse_fired', id: 'p', radius: 2, touched: 0 }))).toEqual({
      clip: 'discharge',
    });
  });

  it('cues a burst once, for as long as it lasts', () => {
    const watch = burstWatch(0);
    expect(watch(0, 100)).toBeNull();
    expect(watch(130, 100)).toEqual({ clip: 'burst', seconds: 0.5 });
    expect(watch(130, 101)).toBeNull();
  });
});
