// The first session's lessons (docs/systems/simulation.md#lessons, M5.A1): which line shows now, read off the run.
// They watch the world after each step and never write it, so a run with lessons and one without hash alike. Rules
// match a lesson's conditions (event types, distances), never its id: the content says what each teaches.
import type { Lesson, LessonDone, LessonShows } from '@eb/shared/schemas';
import type { World } from './world';

/** Where a lesson is: a line shows one `showing` lesson at most. */
export type LessonStatus = 'waiting' | 'ready' | 'showing' | 'done' | 'skipped';

export interface Taught {
  readonly lesson: Lesson;
  status: LessonStatus;
  /** The step it became ready, or -1. */
  readyAt: number;
  /** Steps it has shown, over all its turns. */
  shown: number;
}

export interface Teaching {
  /** In the content's order. */
  readonly lessons: readonly Taught[];
  /** The ids done or skipped in this run, in that order: what the profile keeps. */
  readonly learned: string[];
  /** How far the creature has swum (u), and where it was after the last step. */
  swum: number;
  last: { x: number; y: number } | null;
  /** Per lesson, how often each of its two conditions' events came. */
  readonly counts: { shows: number; done: number }[];
}

/** The run's lessons: those the profile has done (`known`) never show. */
export function createTeaching(lessons: readonly Lesson[], known: readonly string[] = []): Teaching {
  const old = new Set(known);
  return {
    lessons: lessons.map((lesson) => ({
      lesson,
      status: old.has(lesson.id) ? 'done' : 'waiting',
      readyAt: -1,
      shown: 0,
    })),
    learned: [],
    swum: 0,
    last: null,
    counts: lessons.map(() => ({ shows: 0, done: 0 })),
  };
}

/** The events of this step that a condition counts. */
function counted(world: World, when: LessonShows | LessonDone): number {
  if (when.kind !== 'event') return 0;
  const { x, y } = world.creature;
  const reach = when.within ?? Number.POSITIVE_INFINITY;
  let n = 0;
  for (const e of world.events) {
    if (e.type !== when.event) continue;
    const dx = e.x - x;
    const dy = e.y - y;
    if (dx * dx + dy * dy > reach * reach) continue;
    n += 1;
  }
  return n;
}

function met(t: Teaching, when: LessonShows | LessonDone, count: number, shown: number): boolean {
  switch (when.kind) {
    case 'start':
      return true;
    case 'event':
      return count >= when.count;
    case 'swum':
      return t.swum >= when.distance;
    case 'shown':
      return shown >= when.steps;
  }
}

function finish(t: Teaching, taught: Taught, status: 'done' | 'skipped'): void {
  taught.status = status;
  t.learned.push(taught.lesson.id);
}

/** The lesson that shows: of those ready, the latest to become so; of the same step, the lowest `order`. */
function choose(t: Teaching): void {
  let best: Taught | null = null;
  for (const taught of t.lessons) {
    if (taught.status !== 'ready' && taught.status !== 'showing') continue;
    if (
      !best ||
      taught.readyAt > best.readyAt ||
      (taught.readyAt === best.readyAt && taught.lesson.order < best.lesson.order)
    )
      best = taught;
  }
  for (const taught of t.lessons) {
    if (taught.status === 'showing' && taught !== best) taught.status = 'ready';
  }
  if (best) best.status = 'showing';
}

/** After each step (the world's events are this step's). An ended run teaches nothing more. */
export function teach(t: Teaching, world: World): void {
  const { x, y } = world.creature;
  if (t.last) {
    const dx = x - t.last.x;
    const dy = y - t.last.y;
    t.swum += Math.sqrt(dx * dx + dy * dy);
  }
  t.last = { x, y };
  if (world.ended !== null && world.events.every((e) => e.type !== 'run_ended')) return;

  t.lessons.forEach((taught, i) => {
    const c = t.counts[i] as { shows: number; done: number };
    c.shows += counted(world, taught.lesson.shows);
    c.done += counted(world, taught.lesson.done);
    if (taught.status === 'showing') taught.shown += 1;
    if (taught.status === 'waiting' && met(t, taught.lesson.shows, c.shows, 0)) {
      taught.status = 'ready';
      taught.readyAt = world.step;
    }
    // What the player did before its line came, or while it showed, is learned.
    if (
      (taught.status === 'ready' || taught.status === 'showing') &&
      met(t, taught.lesson.done, c.done, taught.status === 'showing' ? taught.shown : -1)
    )
      finish(t, taught, 'done');
  });
  choose(t);
}

/** The lesson that shows now, or null. */
export function showing(t: Teaching): Lesson | null {
  return t.lessons.find((taught) => taught.status === 'showing')?.lesson ?? null;
}

/** The player skips the line that shows (`all`: every lesson not done); the next ready one shows. Never blocks. */
export function skipLesson(t: Teaching, all = false): void {
  for (const taught of t.lessons) {
    if (taught.status === 'showing' || (all && taught.status !== 'done' && taught.status !== 'skipped'))
      finish(t, taught, 'skipped');
  }
  choose(t);
}
