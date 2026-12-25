// The session (docs/systems/client.md#the-session): owns one run's world, its clock and its input log.
// The simulation steps at 60 Hz whatever the display does; the picture lies between the last two steps.
// No React and no three here: a scene calls `advance` once a frame and reads `view`. An open offer stops the
// steps until `choose` names a card: the next step takes it, and the log holds no frame of the wait.
import {
  BUTTON,
  canReroll,
  createWorld,
  encodeLog,
  type Grown,
  hashWorld,
  type InputFrame,
  NEUTRAL_FRAME,
  objectiveProgress,
  REROLL,
  type RunSummary,
  RunTally,
  type SimEvent,
  showing,
  skipLesson,
  step,
  type Teaching,
  teach,
  type World,
  type WorldOptions,
} from '@eb/game-core';
import { TAU } from '@eb/shared';
import type { Lesson } from '@eb/shared/schemas';
import type { Aim, InputState } from '../input/state';

export const STEP_SECONDS = 1 / 60;
/** After a long frame at most this many steps are caught up; the rest of the time is dropped. */
export const MAX_CATCH_UP = 5;
/** A sixtieth of a second measured a hair short still is one step. */
const HAIR = 1e-6;
/** How long the picture takes to come to a stop when an offer opens (docs/game/13-ui-ux.md#the-mutation-choice). */
export const SLOW_SECONDS = 0.3;

/** The creature as this frame draws it, between the last two steps. Places in u, speeds in u per second. */
export interface CreatureView {
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** Radians: 0 is east, a quarter turn is south. */
  facing: number;
}

const grownOf = (grown: readonly Grown[]) => grown.map(({ mutation, rank }) => ({ id: mutation.id, rank }));

const between = (from: number, to: number, share: number) => from + (to - from) * share;

/** Turns the short way round. */
function betweenAngles(from: number, to: number, share: number): number {
  const turn = to - from;
  return from + (turn - TAU * Math.round(turn / TAU)) * share;
}

export class Session {
  readonly world: World;
  readonly input: InputState;
  /** Written by `advance`; read it by reference. */
  readonly view: CreatureView;
  /** What happened in the steps of the last `advance`, in order: for effects and sound. */
  readonly heard: SimEvent[] = [];
  /** Fed after every step, for the result (docs/systems/simulation.md#the-summary). */
  private readonly tally = new RunTally();
  /** How many events of each type the run has had, for the dev handle. */
  private readonly seen: Partial<Record<SimEvent['type'], number>> = {};
  /** How far the picture is from the step before the last (0) to the last (1). */
  share = 1;
  /** How fast its time runs: 1 but for the dev panel, whose slow motion slows it and 0 holds it. The steps are the same. */
  rate = 1;
  private readonly frames: InputFrame[] = [];
  private readonly before: CreatureView;
  /** Where each organism was before the last step: x, y and facing, three numbers per `who`. */
  private others: Float64Array;
  /** How many of them there were then: who was born since has no place before. */
  private known = 0;
  /** Time not yet stepped, in seconds. */
  private owed = 0;
  private stopped = false;
  /** The next frame's length counts the pause: it is no time of the run. */
  private resumed = false;
  /** The card of the open offer the next step takes. */
  private picked: number | null = null;
  /** Seconds the open offer has stood. */
  private waited = 0;
  private readonly listeners = new Set<() => void>();
  /** The offer and the end the listeners were last told of. */
  private told: World['offer'] = null;
  private toldEnd: World['ended'] = null;
  /** The lessons that watch this run, or null when none does. */
  private readonly teaching: Teaching | null;
  /** The line that shows now, and how many are done or skipped, as the listeners were last told. */
  private toldLesson: Lesson | null = null;
  private toldLearned = 0;

  constructor(options: WorldOptions, input: InputState, teaching: Teaching | null = null) {
    this.teaching = teaching;
    this.world = createWorld(options);
    this.input = input;
    const { x, y, vx, vy, facing } = this.world.creature;
    this.before = { x, y, vx, vy, facing };
    this.view = { ...this.before };
    this.others = new Float64Array(this.world.organisms.length * 3);
    this.remember();
  }

  get paused(): boolean {
    return this.stopped;
  }

  /** True while an offer is open and no card is picked: the steps wait. */
  get choosing(): boolean {
    return this.world.offer !== null && this.picked === null && this.world.ended === null;
  }

  /**
   * How fast the picture moves, 1 to 0, for all that is drawn with its own time: 0 while paused, and slowing
   * to 0 over `SLOW_SECONDS` while an offer waits; the dev panel's `rate` counts too.
   */
  get pace(): number {
    if (this.stopped) return 0;
    if (!this.choosing) return this.rate;
    const left = Math.max(0, 1 - this.waited / SLOW_SECONDS);
    return left * left * this.rate;
  }

  /** The lesson whose line shows now; none once the run has ended. The same object while it is the same lesson. */
  get lesson(): Lesson | null {
    return this.teaching && this.world.ended === null ? showing(this.teaching) : null;
  }

  /** The ids of the lessons this run has taught or the player skipped, in that order: it only grows. */
  get learned(): readonly string[] {
    return this.teaching?.learned ?? [];
  }

  /** Skips the lesson that shows: it counts as learned, and the next one that is ready shows. */
  skipLesson(): void {
    if (!this.teaching || !this.lesson) return;
    skipLesson(this.teaching);
    this.tell();
  }

  /** Picks a card of the open offer: the next step takes it. False when there is no such card, or one is picked. */
  choose(card: number): boolean {
    if (!this.choosing || !this.world.offer?.[card]) return false;
    this.picked = card;
    return true;
  }

  /** Draws the open offer again (Second Look): a frame of its own, taken and logged at once. False when it may not. */
  reroll(): boolean {
    if (!this.choosing || !canReroll(this.world)) return false;
    this.take({ ...NEUTRAL_FRAME, choose: REROLL });
    this.tell();
    return true;
  }

  /**
   * Gives the run up: one frame with `quit`, taken and logged at once, also while paused or choosing. False
   * when the run has already ended.
   */
  quit(): boolean {
    if (this.world.ended !== null) return false;
    this.picked = null;
    const { x, y, vx, vy, facing } = this.world.creature;
    Object.assign(this.before, { x, y, vx, vy, facing });
    this.remember();
    this.take({ x: 0, y: 0, buttons: BUTTON.quit });
    this.look();
    this.tell();
    return true;
  }

  /** What the run did so far; all it did once it has ended. */
  summary(): RunSummary {
    return this.tally.summary(this.world);
  }

  /**
   * `listener` is called when an offer opens or closes, at a pause and its end, when a lesson shows, goes or is
   * learned, and when the run ends; returns how to stop.
   */
  readonly subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  /** Owes one step more, taken by the next `advance`: at `rate` 0 the run goes step by step. A choice waits for its card. */
  nudge(): void {
    if (!this.choosing) this.owed += STEP_SECONDS;
  }

  pause(): void {
    const was = this.stopped;
    this.stopped = true;
    this.input.release();
    if (!was) this.call();
  }

  resume(): void {
    if (!this.stopped) return;
    this.stopped = false;
    this.resumed = true;
    this.input.release();
    this.call();
  }

  /** One drawn frame of `seconds`: takes the steps it owes, then sets `view`. Returns the steps taken. */
  advance(seconds: number, aim: Aim): number {
    this.heard.length = 0;
    if (this.stopped || this.world.ended !== null) return 0;
    if (this.choosing) {
      // The picture rests where the offer opened, and the wait is no time of the run.
      this.waited += seconds;
      return 0;
    }
    if (this.resumed) this.resumed = false;
    else this.owed = Math.min(this.owed + seconds * this.rate, MAX_CATCH_UP * STEP_SECONDS);

    let steps = 0;
    while (this.owed >= STEP_SECONDS - HAIR && this.world.ended === null && !this.choosing) {
      this.owed = Math.max(0, this.owed - STEP_SECONDS);
      const { x, y, vx, vy, facing } = this.world.creature;
      Object.assign(this.before, { x, y, vx, vy, facing });
      this.remember();
      const taken = this.input.takeFrame(aim);
      this.take(this.picked === null ? taken : { ...taken, choose: this.picked });
      this.picked = null;
      steps++;
    }
    this.look();
    this.tell();
    return steps;
  }

  /** One step on `frame`: logged, taken, heard and tallied. */
  private take(frame: InputFrame): void {
    this.frames.push(frame);
    step(this.world, frame);
    this.heard.push(...this.world.events);
    for (const { type } of this.world.events) this.seen[type] = (this.seen[type] ?? 0) + 1;
    this.tally.take(this.world);
    if (this.teaching) teach(this.teaching, this.world);
  }

  private tell(): void {
    const { offer, ended } = this.world;
    const { lesson, learned } = this;
    const taught = lesson !== this.toldLesson || learned.length !== this.toldLearned;
    if (offer === this.told && ended === this.toldEnd && !taught) return;
    this.toldLesson = lesson;
    this.toldLearned = learned.length;
    if (offer !== this.told) {
      this.told = offer;
      this.waited = 0;
      // A thumb or a key held when the pool stops is let go: the cards take the next touch.
      if (offer) this.input.release();
    }
    this.toldEnd = ended;
    this.call();
  }

  private call(): void {
    for (const listener of this.listeners) listener();
  }

  private remember(): void {
    const { organisms } = this.world;
    if (this.others.length < organisms.length * 3) this.others = new Float64Array(organisms.length * 6);
    this.known = organisms.length;
    const { others } = this;
    this.world.organisms.forEach(({ x, y, facing }, who) => {
      others[who * 3] = x;
      others[who * 3 + 1] = y;
      others[who * 3 + 2] = facing;
    });
  }

  /** Organism `who` as this frame draws it, between the last two steps. */
  organismAt(who: number, out: { x: number; y: number; facing: number }): void {
    const { others, share } = this;
    const d = this.world.organisms[who];
    if (!d) return;
    // Born in the last step: it has no place before.
    if (who >= this.known) {
      Object.assign(out, { x: d.x, y: d.y, facing: d.facing });
      return;
    }
    out.x = between(others[who * 3] as number, d.x, share);
    out.y = between(others[who * 3 + 1] as number, d.y, share);
    out.facing = betweenAngles(others[who * 3 + 2] as number, d.facing, share);
  }

  private look(): void {
    const { view, before, world } = this;
    const now = world.creature;
    // An ended run takes no more steps: it rests on its last one. So does an offer that opened with steps still owed.
    const share = world.ended === null ? Math.min(1, this.owed / STEP_SECONDS) : 1;
    this.share = share;
    view.x = between(before.x, now.x, share);
    view.y = between(before.y, now.y, share);
    view.vx = between(before.vx, now.vx, share);
    view.vy = between(before.vy, now.vy, share);
    view.facing = betweenAngles(before.facing, now.facing, share);
  }

  /** Every frame taken so far, as `run` of game-core replays it. */
  log(): string {
    return encodeLog(this.frames);
  }

  /** The world as a little plain data, for the dev handle. */
  projection() {
    const { world } = this;
    const { x, y, vx, vy, facing, health, sizeClass, radius, module, mutations, energy } = world.creature;
    const { width, height, start, goal } = world.map;
    const { food } = world;
    const bitable: { x: number; y: number }[] = [];
    for (let i = 0; i < food.count; i++)
      if ((food.left[i] ?? 0) > 0 && (food.ready[i] ?? 0) <= world.step)
        bitable.push({ x: food.x[i] ?? 0, y: food.y[i] ?? 0 });
    return {
      seed: world.seed,
      step: world.step,
      hash: hashWorld(world),
      paused: this.stopped,
      ended: world.ended,
      device: this.input.device,
      /** A profile's first run, its calm lengthened. */
      gentle: world.gentle,
      /** The id of the lesson that shows, and those done or skipped in this run. */
      lesson: this.lesson?.id ?? null,
      learned: [...this.learned],
      creature: {
        ...{ x, y, vx, vy, facing, health, sizeClass, radius, module, energy },
        mutations: grownOf(mutations),
      },
      /** The objective's current step and how far it is, or null once all are done. */
      objective: objectiveProgress(world),
      /** How many events of each type the run has had. */
      events: { ...this.seen },
      /** The food that can be bitten now, in u. */
      food: bitable,
      /** The ids the offer draws from: the first mutations and those the run's start unlocked. */
      pool: world.pool.map((m) => m.id),
      /** What else research gave the run: offers it may draw again, and rank III. */
      rerolls: world.rerolls,
      deepRanks: world.deepRanks,
      /** The open offer's cards, or null. */
      offer: world.offer && grownOf(world.offer),
      map: { width, height, start: { ...start }, goal: { ...goal } },
      organisms: world.organisms.map(({ id, x, y, health, attack }) => ({
        id,
        x,
        y,
        health,
        phase: attack.phase,
        since: attack.since,
      })),
    };
  }
}
