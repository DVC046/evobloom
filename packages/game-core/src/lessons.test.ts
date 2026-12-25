import { LESSONS } from '@eb/game-data';
import { type Lesson, LessonEvent } from '@eb/shared/schemas';
import { describe, expect, it } from 'vitest';
import type { EventInput, SimEvent } from './events';
import { emit } from './events';
import crossing from './golden/first_pool_crossing.json';
import wander from './golden/first_pool_wander.json';
import { CONTENTS, MAPS } from './golden/fixture';
import lively from './golden/lively_pool_events.json';
import spores from './golden/living_pool_spores.json';
import living from './golden/living_pool_wander.json';
import whole from './golden/living_pool_whole.json';
import won from './golden/run_won.json';
import { hashWorld } from './hash';
import { createTeaching, showing, skipLesson, teach } from './lessons';
import { playRun } from './players/play';
import { createPlayer, PROFILES, type ProfileName } from './players/player';
import { CONTENT, poolOf } from './players/real';
import { run } from './run';
import { type Content, createWorld, GENTLE_CALM, GENTLE_SEED, type World, type WorldMap } from './world';

// Every event a lesson may wait for is one the simulation emits (tsc checks the assignment).
const LESSON_EVENTS: readonly SimEvent['type'][] = LessonEvent.options;

const GOLDEN = { crossing, wander, living, whole, spores, lively, won };
type Golden = (typeof GOLDEN)[keyof typeof GOLDEN];
const optionsOf = (g: Golden) => ({
  map: MAPS[g.map] as WorldMap,
  content: CONTENTS[(g as { content?: string }).content ?? 'plain'] as Content,
  seed: g.seed,
  start: { rerolls: 1, deepRanks: true },
});

/** A golden run watched by the lessons: what it learned (and how), and its hash. */
function watched(g: Golden, known: string[] = []) {
  const t = createTeaching(LESSONS, known);
  const shown: string[] = [];
  const end = run({
    ...optionsOf(g),
    log: g.log,
    onStep: (w) => {
      teach(t, w);
      const now = showing(t)?.id;
      if (now && shown.at(-1) !== now) shown.push(now);
    },
  });
  const status = Object.fromEntries(t.lessons.map((l) => [l.lesson.id, l.status]));
  return { t, shown, status, hash: hashWorld(end) };
}

const lesson = (id: string, shows: Lesson['shows'], done: Lesson['done'], order: number): Lesson => ({
  id,
  order,
  text: `test.${id}.text`,
  lights: 'move',
  shows,
  done,
});
const ONE_EVENT = (event: LessonEvent) => ({ kind: 'event', event, count: 1 }) as const;
const TOY: Lesson[] = [
  lesson('first', { kind: 'start' }, { kind: 'swum', distance: 2 }, 1),
  lesson('second', { kind: 'start' }, { kind: 'event', event: 'fed', count: 2 }, 2),
  lesson('urgent', ONE_EVENT('evolution_ready'), ONE_EVENT('mutated'), 3),
  lesson('timed', ONE_EVENT('warning_started'), { kind: 'shown', steps: 3 }, 4),
];

/** A world that only the test moves: one step's events, then the lessons. */
function stage(lessons = TOY, known: string[] = []) {
  const world = createWorld({ ...optionsOf(crossing) });
  const t = createTeaching(lessons, known);
  const at = (...events: EventInput[]): string | null => {
    world.events.length = 0;
    for (const e of events) emit(world, e);
    teach(t, world);
    world.step += 1;
    return showing(t)?.id ?? null;
  };
  return { world, t, at };
}

const fed = (x: number, y: number): EventInput => ({
  type: 'fed',
  food: 0,
  id: 'nutrient',
  tag: 'nutrient',
  biomass: 1,
  left: 0,
  x,
  y,
});
const ready = (w: World): EventInput => ({
  type: 'evolution_ready',
  evolution: 1,
  cards: [],
  x: w.creature.x,
  y: w.creature.y,
});
const mutated = (w: World): EventInput => ({
  type: 'mutated',
  id: 'x',
  rank: 1,
  x: w.creature.x,
  y: w.creature.y,
});

describe('the lessons', () => {
  it('wait only for events the simulation emits', () => {
    expect(LESSON_EVENTS.length).toBeGreaterThan(0);
  });

  it('each completes in a golden run, done rather than skipped', () => {
    const learned = new Set<string>();
    for (const g of Object.values(GOLDEN)) {
      const { status } = watched(g);
      for (const [id, s] of Object.entries(status)) if (s === 'done') learned.add(id);
    }
    expect([...learned].sort()).toEqual(LESSONS.map((l) => l.id).sort());
  });

  it('show one at a time in a whole run, the first lines in their order', () => {
    const { shown, t } = watched(won);
    expect(shown.slice(0, 2)).toEqual(['swim', 'eat']);
    expect(shown).toContain('evolve');
    expect(new Set(t.learned).size).toBe(t.learned.length);
  });

  it('watch the run and never change it', () => {
    for (const g of Object.values(GOLDEN)) expect(watched(g).hash).toBe(g.hash);
  });

  it('a lesson the profile has learned never shows', () => {
    const ids = LESSONS.map((l) => l.id);
    const { shown, t } = watched(won, ids);
    expect(shown).toEqual([]);
    expect(t.learned).toEqual([]);
  });

  it('the lowest order shows first; the next follows when it is done', () => {
    const { world, at } = stage();
    expect(at()).toBe('first');
    world.creature.x += 1;
    expect(at()).toBe('first');
    world.creature.x += 1.5;
    expect(at()).toBe('second');
  });

  it('a skipped lesson never blocks: the next shows, and skipping all ends them', () => {
    const { t, at } = stage();
    expect(at()).toBe('first');
    skipLesson(t);
    expect(showing(t)?.id).toBe('second');
    expect(t.learned).toEqual(['first']);
    skipLesson(t, true);
    expect(showing(t)).toBeNull();
    expect(t.lessons.every((l) => l.status === 'skipped' || l.status === 'done')).toBe(true);
    expect(at()).toBeNull();
  });

  it('one that comes later goes first; the one it pushed aside comes back', () => {
    const { world, at } = stage();
    at();
    world.creature.x += 3;
    expect(at()).toBe('second');
    expect(at(ready(world))).toBe('urgent');
    expect(at(mutated(world))).toBe('second');
  });

  it('what the player did before its line came is learned without showing', () => {
    const { world, t, at } = stage();
    const { x, y } = world.creature;
    expect(at(fed(x, y), fed(x, y))).toBe('first');
    expect(t.lessons[1]?.status).toBe('done');
    world.creature.x += 3;
    expect(at()).toBeNull();
    expect(t.learned).toEqual(['second', 'first']);
  });

  it('`within` counts only events near the creature; `shown` counts the steps shown', () => {
    const near = lesson(
      'near',
      { kind: 'event', event: 'fed', count: 1, within: 2 },
      { kind: 'shown', steps: 3 },
      1,
    );
    const { world, t, at } = stage([near]);
    const { x, y } = world.creature;
    expect(at(fed(x + 5, y))).toBeNull();
    expect(at(fed(x + 1, y))).toBe('near');
    expect([at(), at(), at()]).toEqual(['near', 'near', null]);
    expect(t.learned).toEqual(['near']);
  });
});

describe('the gentle first run', () => {
  it('keeps the pool calm longer, and says so in its origin', () => {
    const map = poolOf(GENTLE_SEED);
    const plain = createWorld({ map, content: CONTENT, seed: GENTLE_SEED });
    const gentle = createWorld({ map, content: CONTENT, seed: GENTLE_SEED, start: { gentle: true } });
    expect(gentle.gentle).toBe(true);
    expect(gentle.origin).not.toBe(plain.origin);
    expect(plain.director.nextAt).toBeLessThan(GENTLE_CALM);
    expect(gentle.director.nextAt).toBeGreaterThanOrEqual(GENTLE_CALM);
  });

  it.each(['cautious', 'greedy', 'random'] as ProfileName[])(
    'its pool is one a %s player wins unhurt',
    (name) => {
      const world = createWorld({
        map: poolOf(GENTLE_SEED),
        content: CONTENT,
        seed: GENTLE_SEED,
        start: { gentle: true },
      });
      const played = playRun(world, { player: createPlayer(PROFILES[name], GENTLE_SEED), most: 180 * 60 });
      expect([played.summary.outcome, played.firstHurt]).toEqual(['goal', null]);
    },
    60_000,
  );
});
