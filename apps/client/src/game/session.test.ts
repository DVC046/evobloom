import { hashWorld, run } from '@eb/game-core';
import { describe, expect, it, vi } from 'vitest';
import { InputState } from '../input/state';
import { sampleContent, sampleMap, sampleOf, seedOf } from './samples';
import { MAX_CATCH_UP, Session, SLOW_SECONDS, STEP_SECONDS } from './session';

const nowhere = () => null;
const options = { map: sampleMap('first_pool', 1), content: sampleContent(), seed: 1 };
const make = () => new Session(options, new InputState('keys'));

describe('the session', () => {
  it('takes 60 steps a second whatever the display does', () => {
    for (const hz of [30, 60, 90, 144]) {
      const session = make();
      let steps = 0;
      for (let i = 0; i < hz * 2; i++) steps += session.advance(1 / hz, nowhere);
      expect(Math.abs(steps - 120), `${hz} Hz`).toBeLessThanOrEqual(1);
      expect(session.world.step).toBe(steps);
    }
  });

  it('catches up at most five steps after a long frame and drops the rest', () => {
    const session = make();
    expect(session.advance(3, nowhere)).toBe(MAX_CATCH_UP);
    expect(session.advance(0, nowhere)).toBe(0);
  });

  it('draws between the last two steps', () => {
    const session = make();
    session.input.press('KeyD');
    for (let i = 0; i < 30; i++) session.advance(STEP_SECONDS, nowhere);
    const from = session.view.x;
    session.advance(STEP_SECONDS / 2, nowhere);
    const half = session.view.x;
    session.advance(STEP_SECONDS / 2, nowhere);
    expect(half).toBeGreaterThan(from);
    expect(session.view.x).toBeGreaterThan(half);
    expect(half - from).toBeCloseTo(session.view.x - half, 3);
    expect(session.view.x).toBeLessThanOrEqual(session.world.creature.x);
  });

  it('draws an organism born in the last step where it is, and follows it from there', () => {
    const session = make();
    const born = () => session.world.events.find((e) => e.type === 'divided');
    // A nutrient cell divides within ten seconds.
    for (let i = 0; i < 700 && !born(); i++) session.advance(STEP_SECONDS, nowhere);
    const who = born()?.who as number;
    const at = { x: 0, y: 0, facing: 0 };
    const near = () => {
      const { x, y } = session.world.organisms[who] as { x: number; y: number };
      session.organismAt(who, at);
      return Math.hypot(at.x - x, at.y - y);
    };
    expect(near()).toBe(0);
    for (let i = 0; i < 5; i++) {
      session.advance(STEP_SECONDS, nowhere);
      expect(near()).toBeLessThan(0.02);
    }
  });

  it('stands still while paused, lets the input go, and owes nothing for the pause', () => {
    const session = make();
    session.input.press('KeyD');
    session.advance(STEP_SECONDS, nowhere);
    session.pause();
    expect(session.advance(1, nowhere)).toBe(0);
    session.resume();
    expect(session.advance(600, nowhere)).toBe(0);
    expect(session.advance(STEP_SECONDS, nowhere)).toBe(1);
    expect(session.world.input.x).toBe(0);
  });

  it('runs slower, stands still and goes step by step for the dev panel', () => {
    const session = make();
    session.rate = 0.25;
    let steps = 0;
    for (let i = 0; i < 60; i++) steps += session.advance(STEP_SECONDS, nowhere);
    expect(Math.abs(steps - 15)).toBeLessThanOrEqual(1);
    session.rate = 0;
    expect(session.advance(1, nowhere)).toBe(0);
    session.nudge();
    expect(session.advance(1, nowhere)).toBe(1);
    expect(session.advance(1, nowhere)).toBe(0);
    session.pause();
    expect(session.pace).toBe(0);
  });

  it('keeps a log that replays to the same world', () => {
    const session = make();
    const keys = ['KeyD', 'KeyS', 'KeyA'];
    for (let i = 0; i < 400; i++) {
      if (i % 100 === 0) session.input.press(keys[(i / 100) % 3] as string);
      if (i % 130 === 0) session.input.release();
      session.advance(1 / 75, nowhere);
    }
    const hash = hashWorld(run({ ...options, log: session.log() }));
    expect(hash).toBe(hashWorld(session.world));
    expect(session.projection()).toMatchObject({ step: session.world.step, seed: 1, hash, ended: null });
  });

  it('waits on an offer until a card is chosen, slows the picture, and the log replays the choice', () => {
    const { bodies, ...content } = sampleContent();
    const eager = bodies.map((body) => ({ ...body, evolveAt: [1] }));
    const quick = { ...options, content: { ...content, bodies: eager } };
    const session = new Session(quick, new InputState('keys'));
    let told = 0;
    session.subscribe(() => told++);
    const keys = ['KeyD', 'KeyS', 'KeyA', 'KeyW'];
    for (let i = 0; i < 1200 && !session.choosing; i++) {
      if (i % 90 === 0) {
        session.input.release();
        session.input.press(keys[(i / 90) % 4] as string);
      }
      session.advance(STEP_SECONDS, nowhere);
    }
    expect(session.choosing).toBe(true);
    expect(told).toBe(1);
    const offer = session.world.offer ?? [];
    const { step } = session.world;
    const frames = session.log();
    expect(session.pace).toBe(1);
    expect(session.advance(SLOW_SECONDS / 2, nowhere)).toBe(0);
    expect(session.pace).toBeGreaterThan(0);
    expect(session.pace).toBeLessThan(1);
    expect(session.advance(5, nowhere)).toBe(0);
    expect(session.pace).toBe(0);
    expect(session.world.step).toBe(step);
    expect(session.log()).toBe(frames);

    expect(session.choose(3)).toBe(false);
    expect(session.choose(offer.length - 1)).toBe(true);
    expect(session.choose(0)).toBe(false);
    expect(session.advance(STEP_SECONDS, nowhere)).toBe(1);
    expect(told).toBe(2);
    expect(session.choosing).toBe(false);
    expect(session.world.creature.mutations.map((g) => g.mutation)).toEqual([offer.at(-1)?.mutation]);
    expect(session.projection().creature.mutations).toEqual([{ id: offer.at(-1)?.mutation.id, rank: 1 }]);
    expect(hashWorld(run({ ...quick, log: session.log() }))).toBe(hashWorld(session.world));
  });

  it('draws an offer again while it waits, once, as a frame the log replays', () => {
    const { bodies, ...content } = sampleContent();
    const eager = bodies.map((body) => ({ ...body, evolveAt: [1] }));
    const quick = { ...options, content: { ...content, bodies: eager }, start: { rerolls: 1 } };
    const session = new Session(quick, new InputState('keys'));
    expect(session.reroll()).toBe(false);
    const keys = ['KeyD', 'KeyS', 'KeyA', 'KeyW'];
    for (let i = 0; i < 1200 && !session.choosing; i++) {
      if (i % 90 === 0) {
        session.input.release();
        session.input.press(keys[(i / 90) % 4] as string);
      }
      session.advance(STEP_SECONDS, nowhere);
    }
    const { offer, step } = session.world;
    let told = 0;
    session.subscribe(() => told++);
    expect([session.reroll(), session.reroll()]).toEqual([true, false]);
    expect([told, session.choosing, session.world.step]).toEqual([1, true, step]);
    expect(session.world.offer).not.toEqual(offer);
    expect(session.choose(0)).toBe(true);
    session.advance(STEP_SECONDS, nowhere);
    expect(hashWorld(run({ ...quick, log: session.log() }))).toBe(hashWorld(session.world));
  });

  it('quits in one logged frame, also while paused, tells of the pause and the end, and tallies the run', () => {
    const session = make();
    let told = 0;
    session.subscribe(() => told++);
    session.input.press('KeyD');
    for (let i = 0; i < 30; i++) session.advance(STEP_SECONDS, nowhere);
    expect(session.summary()).toMatchObject({ outcome: null, steps: 30 });
    session.pause();
    expect(told).toBe(1);
    expect(session.quit()).toBe(true);
    expect(told).toBe(2);
    expect(session.quit()).toBe(false);
    expect(session.world.ended).toBe('quit');
    expect(session.summary()).toMatchObject({ outcome: 'quit', steps: 31, sizeClass: 1, mutations: [] });
    session.resume();
    expect(session.advance(1, nowhere)).toBe(0);
    expect(hashWorld(run({ ...options, log: session.log() }))).toBe(hashWorld(session.world));
  });

  it('knows its samples by name', () => {
    expect(sampleOf('?play')).toBe('seeded');
    expect(sampleOf('')).toBe('seeded');
    expect(sampleOf('?play=other')).toBe('other');
    expect(() => sampleMap('other', 1)).toThrow('no sample "other"');
  });

  it('takes its seed from the address, and refuses what is none', () => {
    expect(seedOf('?play&seed=7')).toBe(7);
    expect(seedOf('?play&seed=7', 3)).toBe(9);
    expect(() => new Session({ ...options, seed: seedOf('?seed=x') }, new InputState('keys'))).toThrow(
      'seed',
    );
  });

  it('draws the first seed of a visit when the address has none, and goes on from it', async () => {
    let drawn = 0;
    const draw = vi.spyOn(crypto, 'getRandomValues').mockImplementation((array) => {
      (array as unknown as Uint32Array)[0] = drawn;
      return array;
    });
    const visit = async (random: number) => {
      drawn = random;
      vi.resetModules();
      return (await import('./samples')).seedOf;
    };
    try {
      const [one, other] = [await visit(41), await visit(0xffffffff)];
      expect([one(''), one('?play'), one('?seed='), one('', 3)]).toEqual([42, 42, 42, 44]);
      expect(other('')).not.toBe(one(''));
      expect(other('')).toBeLessThanOrEqual(1_000_000);
      expect(other('?seed=7')).toBe(7);
    } finally {
      draw.mockRestore();
    }
  });
});
