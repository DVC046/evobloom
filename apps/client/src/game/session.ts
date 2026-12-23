// The session (docs/systems/client.md#the-session): owns one run's world, its clock and its input log.
// The simulation steps at 60 Hz whatever the display does; the picture lies between the last two steps.
// No React and no three here: a scene calls `advance` once a frame and reads `view`.
import {
  createWorld,
  encodeLog,
  hashWorld,
  type InputFrame,
  type SimEvent,
  step,
  type World,
  type WorldOptions,
} from '@eb/game-core';
import { TAU } from '@eb/shared';
import type { Aim, InputState } from '../input/state';

export const STEP_SECONDS = 1 / 60;
/** After a long frame at most this many steps are caught up; the rest of the time is dropped. */
export const MAX_CATCH_UP = 5;
/** A sixtieth of a second measured a hair short still is one step. */
const HAIR = 1e-6;

/** The creature as this frame draws it, between the last two steps. Places in u, speeds in u per second. */
export interface CreatureView {
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** Radians: 0 is east, a quarter turn is south. */
  facing: number;
}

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
  /** How far the picture is from the step before the last (0) to the last (1). */
  share = 1;
  private readonly frames: InputFrame[] = [];
  private readonly before: CreatureView;
  /** Where each organism was before the last step: x, y and facing, three numbers per `who`. */
  private readonly others: Float64Array;
  /** Time not yet stepped, in seconds. */
  private owed = 0;
  private stopped = false;
  /** The next frame's length counts the pause: it is no time of the run. */
  private resumed = false;

  constructor(options: WorldOptions, input: InputState) {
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

  pause(): void {
    this.stopped = true;
    this.input.release();
  }

  resume(): void {
    if (!this.stopped) return;
    this.stopped = false;
    this.resumed = true;
    this.input.release();
  }

  /** One drawn frame of `seconds`: takes the steps it owes, then sets `view`. Returns the steps taken. */
  advance(seconds: number, aim: Aim): number {
    this.heard.length = 0;
    if (this.stopped || this.world.ended !== null) return 0;
    if (this.resumed) this.resumed = false;
    else this.owed = Math.min(this.owed + seconds, MAX_CATCH_UP * STEP_SECONDS);

    let steps = 0;
    while (this.owed >= STEP_SECONDS - HAIR && this.world.ended === null) {
      this.owed = Math.max(0, this.owed - STEP_SECONDS);
      const { x, y, vx, vy, facing } = this.world.creature;
      Object.assign(this.before, { x, y, vx, vy, facing });
      this.remember();
      const taken = this.input.takeFrame(aim);
      // Until there are cards to choose from (M1.C3) an open offer takes its first: the run would wait for ever.
      const frame = this.world.offer ? { ...taken, choose: 0 } : taken;
      this.frames.push(frame);
      step(this.world, frame);
      this.heard.push(...this.world.events);
      steps++;
    }
    this.look();
    return steps;
  }

  private remember(): void {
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
    out.x = between(others[who * 3] as number, d.x, share);
    out.y = between(others[who * 3 + 1] as number, d.y, share);
    out.facing = betweenAngles(others[who * 3 + 2] as number, d.facing, share);
  }

  private look(): void {
    const { view, before, world } = this;
    const now = world.creature;
    // An ended run takes no more steps: it rests on its last one.
    const share = world.ended === null ? this.owed / STEP_SECONDS : 1;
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
    const { x, y, vx, vy, facing, health, sizeClass, radius, module } = world.creature;
    const { width, height, start, goal } = world.map;
    return {
      seed: world.seed,
      step: world.step,
      hash: hashWorld(world),
      paused: this.stopped,
      ended: world.ended,
      device: this.input.device,
      creature: { x, y, vx, vy, facing, health, sizeClass, radius, module },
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
