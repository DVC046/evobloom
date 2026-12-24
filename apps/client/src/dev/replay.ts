// A recorded run on screen (docs/systems/testing.md#the-replay-viewer): a session whose frames come from the log
// instead of the devices, so the scene and the HUD draw it as they draw a run being played.
import {
  BUTTON,
  decodeLog,
  hashWorld,
  type InputFrame,
  NEUTRAL_FRAME,
  REROLL,
  RULES_VERSION,
  type WorldOptions,
} from '@eb/game-core';
import { RunFile } from '@eb/shared/schemas';
import { sampleContent, sampleMap } from '../game/samples';
import { Session, STEP_SECONDS } from '../game/session';
import { type Aim, InputState } from '../input/state';

/** An offer stands so long before the recorded card is taken (s, at full speed). */
export const CHOICE_SHOWN = 1.2;

/** The device of a replay: the log. */
class LogInput extends InputState {
  /** Frames given so far. */
  at = 0;

  private readonly recorded: readonly InputFrame[];

  constructor(recorded: readonly InputFrame[]) {
    super('keys');
    this.recorded = recorded;
  }

  get next(): InputFrame | undefined {
    return this.recorded[this.at];
  }

  override takeFrame(): InputFrame {
    const frame = this.next ?? NEUTRAL_FRAME;
    this.at++;
    return frame;
  }
}

export class Replay extends Session {
  private readonly recorded: LogInput;
  /** How long the open offer has been shown. */
  private offered = 0;

  constructor(options: WorldOptions, frames: readonly InputFrame[]) {
    const recorded = new LogInput(frames);
    super(options, recorded);
    this.recorded = recorded;
  }

  /** Every recorded frame is played, or the run has ended. */
  get done(): boolean {
    return this.world.ended !== null || this.recorded.next === undefined;
  }

  /** At the log's end the steps wait, as at an offer. */
  override get choosing(): boolean {
    return super.choosing || (this.world.ended === null && this.done);
  }

  override advance(seconds: number, aim: Aim): number {
    if (super.choosing) {
      this.offered += seconds * this.rate;
      if (this.offered >= CHOICE_SHOWN) this.answer();
    }
    return super.advance(seconds, aim);
  }

  override nudge(): void {
    this.answer();
    super.nudge();
  }

  /** Plays on to `step` at once, or to the end if that comes first. There is no way back: open the file again. */
  seek(step: number): void {
    const { rate } = this;
    this.rate = 1;
    while (this.world.step < step && !this.done) {
      this.answer();
      this.advance(STEP_SECONDS, () => null);
    }
    this.rate = rate;
    // What happened on the way is not to be seen or heard now.
    this.heard.length = 0;
  }

  /** Gives an open offer what the log has for it: its card, a new draw, or giving up. */
  private answer(): void {
    this.offered = 0;
    while (super.choosing) {
      const { next } = this.recorded;
      if (!next) return;
      if (next.buttons & BUTTON.quit) this.quit();
      else if (next.choose === REROLL && this.reroll()) {
        // The session took a frame of its own; the new cards are shown as long as the first.
        this.recorded.at++;
        return;
      }
      // The card goes with the next step, which takes this frame.
      else if (next.choose !== undefined && this.choose(next.choose)) return;
      // `step` passes over any other frame while an offer is open.
      this.recorded.at++;
    }
  }
}

/** Throws on a text that is no recorded run. */
export function readRunFile(text: string): RunFile {
  const read = RunFile.safeParse(JSON.parse(text));
  if (read.success) return read.data;
  const [issue] = read.error.issues;
  throw new Error(`${issue?.path.join('.') || 'the file'}: ${issue?.message}`);
}

/** The run at its start. Throws on a bad log, one of other rules, and a map or a start the content has not. */
export function openReplay({ sample, seed, start, log }: RunFile): Replay {
  const { rules, frames } = decodeLog(log);
  if (rules !== RULES_VERSION)
    throw new Error(`the log was played by rules ${rules}, these are rules ${RULES_VERSION}`);
  const { adaptation, ...rest } = start;
  const from = { ...rest, ...(adaptation ? { adaptation } : {}) };
  return new Replay({ map: sampleMap(sample, seed), content: sampleContent(), seed, start: from }, frames);
}

/** Whether a replay that is done led where the file says. */
export function ledThere(replay: Replay, { step, hash }: RunFile): boolean {
  return replay.world.step === step && hashWorld(replay.world) === hash;
}
