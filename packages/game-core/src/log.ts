// The input log (docs/systems/simulation.md#the-log): every frame of a run as one short line of text,
// `eb1.<rules version>.<run>,<run>…`. A run of equal frames is the frame's word (`packFrame`) in base 36,
// with `*<count>` when there is more than one. A log has exactly one spelling, and `decodeLog` takes no other.
import { type InputFrame, packFrame, unpackFrame } from './input';
import { RULES_VERSION } from './world';

const FORMAT = 'eb1';
/** The longest log: an hour of steps, far beyond any run. */
export const MAX_LOG_STEPS = 60 * 60 * 60;
/** No log within MAX_LOG_STEPS is longer: at worst each step is a run of five digits and a comma. */
export const MAX_LOG_CHARS = 32 + MAX_LOG_STEPS * 6;

export interface InputLog {
  /** The rules it was played by; `run` replays no other version. */
  readonly rules: number;
  readonly frames: readonly InputFrame[];
}

/** The frames given to `step`, in order. They are brought into range as `step` does, so the replay is equal. */
export function encodeLog(frames: readonly InputFrame[], rules = RULES_VERSION): string {
  if (!Number.isSafeInteger(rules) || rules < 1) throw new RangeError(`encodeLog: rules version ${rules}`);
  if (frames.length > MAX_LOG_STEPS)
    throw new RangeError(`encodeLog: ${frames.length} steps, more than ${MAX_LOG_STEPS}`);
  const runs: string[] = [];
  let word = 0;
  let count = 0;
  const flush = () => {
    if (count > 0) runs.push(word.toString(36) + (count > 1 ? `*${count.toString(36)}` : ''));
  };
  for (const frame of frames) {
    const next = packFrame(frame);
    if (count > 0 && next === word) {
      count += 1;
      continue;
    }
    flush();
    word = next;
    count = 1;
  }
  flush();
  return `${FORMAT}.${rules}.${runs.join(',')}`;
}

/** The log of a text; throws on anything `encodeLog` does not write. The size is checked before the work. */
export function decodeLog(text: string): InputLog {
  if (text.length > MAX_LOG_CHARS)
    throw new RangeError(`decodeLog: ${text.length} characters, more than ${MAX_LOG_CHARS}`);
  const head = /^eb1\.([1-9]\d{0,8})\./.exec(text);
  if (!head) throw new Error(`decodeLog: not an ${FORMAT} log`);
  const frames: InputFrame[] = [];
  const body = text.slice(head[0].length);
  let last = -1;
  for (const [i, part] of (body === '' ? [] : body.split(',')).entries()) {
    const match = /^(0|[1-9a-z][0-9a-z]{0,5})(?:\*([1-9a-z][0-9a-z]{0,5}))?$/.exec(part);
    const word = match ? Number.parseInt(match[1] as string, 36) : -1;
    const count = match?.[2] === undefined ? 1 : Number.parseInt(match[2], 36);
    const frame = unpackFrame(word);
    // One spelling: a word some frame packs to, no `*1`, no two runs that are one.
    if (!match || packFrame(frame) !== word || match[2] === '1' || word === last)
      throw new Error(`decodeLog: run ${i} is not one: "${part.slice(0, 20)}"`);
    if (frames.length + count > MAX_LOG_STEPS)
      throw new RangeError(`decodeLog: more than ${MAX_LOG_STEPS} steps`);
    for (let n = 0; n < count; n++) frames.push(frame);
    last = word;
  }
  return { rules: Number(head[1]), frames };
}
