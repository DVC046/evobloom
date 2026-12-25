// A lesson on screen: the line for each device, what is marked in the pool, and the session that carries the lessons.
import { createTeaching, hashWorld, type World } from '@eb/game-core';
import { LESSONS, LESSONS_BY_ID } from '@eb/game-data';
import type { Lesson } from '@eb/shared/schemas';
import { describe, expect, it, vi } from 'vitest';
import { sampleContent, sampleMap } from '../../game/samples';
import { Session, STEP_SECONDS } from '../../game/session';
import { InputState } from '../../input/state';
import { lineOf, markOf } from './lesson';
import type { Sight } from './projection';

const options = { map: sampleMap('first_pool', 1), content: sampleContent(), seed: 1 };
const make = (known: string[] = []) =>
  new Session(options, new InputState('keys'), createTeaching(LESSONS, known));
const nowhere = () => null;
const swim = (session: Session, steps: number) => {
  session.input.press('KeyD');
  for (let i = 0; i < steps; i++) session.advance(STEP_SECONDS, nowhere);
};

/** Ten pixels a unit, the creature in the middle of 400 × 600. */
const sightOn = ({ creature: c }: World): Sight => ({
  window: { left: 0, top: 0, right: 400, bottom: 600 },
  edge: { left: 0, top: 0, right: 400, bottom: 600 },
  place: (x, y) => ({ x: 200 + (x - c.x) * 10, y: 300 + (y - c.y) * 10 }),
});

describe('the line of a lesson', () => {
  it('is the one of the device used last, else the one for all', () => {
    const { swim, eat } = LESSONS_BY_ID as Record<string, Lesson>;
    if (!swim || !eat) throw new Error('no lesson to test');
    expect((['touch', 'keys', 'mouse'] as const).map((d) => lineOf(swim, d))).toEqual([
      'lesson.swim.touch',
      'lesson.swim.keys',
      'lesson.swim.mouse',
    ]);
    expect(lineOf(eat, 'keys')).toBe('lesson.eat.text');
  });
});

describe('the mark of a lesson', () => {
  it('stands round the creature, and round the nearest food in view', () => {
    const { world } = make();
    const { creature: c, food } = world;
    const sight = sightOn(world);
    expect(markOf(world, sight, 'move')).toMatchObject({ key: 'creature', x: 200, y: 300 });
    food.x[3] = c.x + 1;
    food.y[3] = c.y;
    food.left[3] = 1;
    expect(markOf(world, sight, 'food')).toMatchObject({ key: 'food:3', x: 210, y: 300 });
  });

  it('is round who warns while it warns, and none for a part of the HUD or under an offer', () => {
    const { world } = make();
    const sight = sightOn(world);
    expect(markOf(world, sight, 'warning')).toBeNull();
    const biter = world.organisms.find((o) => o.bite);
    if (!biter) throw new Error('the sample has no biter');
    Object.assign(biter, { x: world.creature.x + 3, y: world.creature.y });
    biter.attack.phase = 'warn';
    expect(markOf(world, sight, 'warning')).toMatchObject({ key: `organism:${biter.who}`, x: 230 });
    expect(markOf(world, sight, 'energy')).toBeNull();
    world.offer = [];
    expect(markOf(world, sight, 'move')).toBeNull();
  });
});

describe('a session with lessons', () => {
  it('tells of each line and what is learned, and its world is as without them', () => {
    const session = make();
    const plain = new Session(options, new InputState('keys'));
    const told = vi.fn();
    session.subscribe(told);
    expect(session.lesson).toBeNull();
    swim(session, 1);
    expect(session.lesson?.id).toBe('swim');
    expect(told).toHaveBeenCalledTimes(1);
    swim(session, 119);
    swim(plain, 120);
    expect(session.learned).toContain('swim');
    expect(session.lesson?.id).not.toBe('swim');
    expect(hashWorld(session.world)).toBe(hashWorld(plain.world));
  });

  it('a skip counts as learned, and one the profile knows never shows', () => {
    const session = make(['swim']);
    swim(session, 1);
    expect(session.lesson?.id).toBe('eat');
    const told = vi.fn();
    session.subscribe(told);
    session.skipLesson();
    expect(told).toHaveBeenCalledTimes(1);
    expect(session.learned).toEqual(['eat']);
    expect(session.lesson?.id).toBe('grow');
    session.quit();
    expect(session.lesson).toBeNull();
  });
});
