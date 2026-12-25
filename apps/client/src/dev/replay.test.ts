import {
  canReroll,
  createPlayer,
  createWorld,
  encodeLog,
  hashWorld,
  type InputFrame,
  NEUTRAL_FRAME,
  type Player,
  PROFILES,
  playRun,
  REROLL,
  run,
} from '@eb/game-core';
import type { RunFile } from '@eb/shared/schemas';
import { describe, expect, it } from 'vitest';
import { sampleContent, sampleMap } from '../game/samples';
import { STEP_SECONDS } from '../game/session';
import { ledThere, openReplay, type Replay, readRunFile } from './replay';

const content = sampleContent();
const map = sampleMap('first_pool', 1);
const unlocked = content.mutations.filter((m) => m.unlock === 'research').map((m) => m.id);
const body = content.bodies[0]?.id as string;
const start = { body, unlocked, rerolls: 1, deepRanks: true, gentle: false };

/** A scripted player's run with every mutation unlocked, as the recorder would write it. */
function recorded(most = 60 * 60): RunFile & { offers: number } {
  const world = createWorld({ map, content, seed: 7, start });
  const frames: InputFrame[] = [];
  const greedy = createPlayer(PROFILES.greedy, 7);
  // It draws the first offer again, as a person may.
  const player: Player = {
    frame: (w) => (canReroll(w) ? { ...NEUTRAL_FRAME, choose: REROLL } : greedy.frame(w)),
  };
  const { taken } = playRun(world, { player, most, onStep: (_, frame) => frames.push(frame) });
  return {
    ...{ version: 4, sample: 'first_pool', seed: 7, start, log: encodeLog(frames) },
    ...{ step: world.step, hash: hashWorld(world), offers: taken.length },
  };
}

const file = recorded();

function playOut(replay: Replay): void {
  for (let i = 0; i < 100_000 && !replay.done; i++) replay.advance(STEP_SECONDS, () => null);
}

describe('the replay', () => {
  it('leads where the run was recorded, as Node does, at any speed', () => {
    expect(file.offers).toBeGreaterThan(0);
    const { seed, log, step, hash } = file;
    const node = run({ map, content, seed, start, log });
    expect(node.rerolled).toBe(1);
    expect([node.step, hashWorld(node)]).toEqual([step, hash]);
    for (const rate of [1, 4]) {
      const replay = openReplay(file);
      replay.rate = rate;
      playOut(replay);
      expect(ledThere(replay, file)).toBe(true);
    }
  });

  it('is another run without its start', () => {
    const replay = openReplay({ ...file, start: { ...start, unlocked: [] } });
    playOut(replay);
    expect(ledThere(replay, file)).toBe(false);
  });

  it('goes to a step, past the offers, and rests at the end of the log', () => {
    const replay = openReplay(file);
    replay.seek(100);
    expect([replay.world.step, replay.done]).toEqual([100, false]);
    replay.rate = 0;
    replay.nudge();
    replay.advance(STEP_SECONDS, () => null);
    expect(replay.world.step).toBe(101);
    replay.seek(Number.POSITIVE_INFINITY);
    replay.nudge();
    replay.advance(STEP_SECONDS, () => null);
    expect(ledThere(replay, file)).toBe(true);
  });

  it('plays a log that stops before the run does', () => {
    const short = recorded(200);
    const replay = openReplay(short);
    replay.rate = 4;
    playOut(replay);
    replay.advance(1, () => null);
    expect([replay.world.ended, ledThere(replay, short)]).toEqual([null, true]);
  });

  it('refuses what is no run file, an older one, and other rules', () => {
    const { offers: _, ...plain } = file;
    expect(readRunFile(JSON.stringify(plain))).toEqual(plain);
    expect(() => readRunFile('{')).toThrow();
    expect(() => readRunFile(JSON.stringify({ ...plain, version: 1 }))).toThrow(/version/);
    expect(() => openReplay({ ...plain, log: 'eb1.1.0' })).toThrow(/rules 1/);
  });
});
