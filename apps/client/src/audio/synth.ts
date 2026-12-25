// The synthesiser (docs/systems/audio.md): a planned note or a drone made of Web Audio nodes, on any context (an offline
// one renders the same). It knows no bus, no volume and no place: who calls it gives the node to play into.
import type { Rng } from '@eb/shared';
import type { CueSound, DroneVoice, LoopSound, NoteVoice } from '@eb/shared/schemas';
import { type CueAbout, type PlannedNote, pitch, planCue, planRepeat } from './plan';

type NoiseColor = 'white' | 'pink' | 'brown';

export interface Synth {
  readonly ctx: BaseAudioContext;
  readonly noise: Readonly<Record<NoiseColor, AudioBuffer>>;
  readonly rng: Rng;
}

/** An exponential ramp cannot reach 0: this is silence. */
const SILENT = 0.0001;
const NOISE_SECONDS = 2;

/** A synthesiser on a context, its noise made once: two seconds of each colour, looped by every voice of noise. */
export function createSynth(ctx: BaseAudioContext, rng: Rng): Synth {
  const make = (next: (white: number) => number) => {
    const buffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * NOISE_SECONDS), ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = next(rng.range(-1, 1));
    return buffer;
  };
  // Pink by Paul Kellet's economy filter; brown as white noise summed with a leak.
  let b0 = 0;
  let b1 = 0;
  let b2 = 0;
  let sum = 0;
  const noise = {
    white: make((w) => w * 0.5),
    pink: make((w) => {
      b0 = 0.99765 * b0 + w * 0.099046;
      b1 = 0.963 * b1 + w * 0.2965164;
      b2 = 0.57 * b2 + w * 1.0526913;
      return (b0 + b1 + b2 + w * 0.1848) * 0.11;
    }),
    brown: make((w) => {
      sum = (sum + 0.02 * w) / 1.02;
      return sum * 3.5;
    }),
  };
  return { ctx, noise, rng };
}

/** What makes the sound: `main` is heard, `all` is started and stopped with it. */
interface Source {
  readonly main: AudioScheduledSourceNode;
  readonly all: AudioScheduledSourceNode[];
}

/** `fall`: seconds in which a bell's brightness fades; a drone keeps its own. */
function makeSource(
  synth: Synth,
  source: NoteVoice['source'],
  semitones: number,
  when: number,
  fall: number | null,
): Source {
  const { ctx } = synth;
  if (source.kind === 'noise') {
    const node = ctx.createBufferSource();
    node.buffer = synth.noise[source.color];
    node.loop = true;
    node.start(when, synth.rng.range(0, NOISE_SECONDS));
    return { main: node, all: [node] };
  }
  const hz = pitch(source.hz, semitones);
  const osc = ctx.createOscillator();
  osc.type = source.wave;
  osc.frequency.value = hz;
  const detune = source.detune ?? 0;
  osc.detune.setValueAtTime(detune, when);
  if (source.bend)
    osc.detune.linearRampToValueAtTime(detune + source.bend.cents, when + source.bend.ms / 1000);
  osc.start(when);
  if (!source.fm) return { main: osc, all: [osc] };
  const mod = ctx.createOscillator();
  mod.frequency.value = hz * source.fm.ratio;
  const depth = ctx.createGain();
  const swing = hz * source.fm.depth;
  depth.gain.setValueAtTime(swing, when);
  if (fall !== null) depth.gain.exponentialRampToValueAtTime(swing * 0.05, when + fall);
  mod.connect(depth).connect(osc.frequency);
  mod.start(when);
  return { main: osc, all: [osc, mod] };
}

function makeFilter(ctx: BaseAudioContext, filter: NonNullable<NoteVoice['filter']>, when: number) {
  const node = ctx.createBiquadFilter();
  node.type = filter.type;
  node.Q.value = filter.q;
  node.frequency.setValueAtTime(filter.hz, when);
  if (filter.sweep)
    node.frequency.exponentialRampToValueAtTime(filter.sweep.hz, when + filter.sweep.ms / 1000);
  return node;
}

/** Plays one note into `out`, its cue beginning at `when` (the context's seconds); returns when it is over. */
function playNote(synth: Synth, note: PlannedNote, when: number, out: AudioNode): number {
  const { ctx } = synth;
  const { source, filter, env } = note.voice;
  const start = when + note.at;
  const peak = start + env.attack / 1000;
  const fall = peak + env.hold / 1000;
  const end = fall + env.decay / 1000;
  const level = Math.max(note.gain, SILENT);

  const amp = ctx.createGain();
  amp.gain.setValueAtTime(0, start);
  amp.gain.linearRampToValueAtTime(level, peak);
  amp.gain.setValueAtTime(level, fall);
  amp.gain.exponentialRampToValueAtTime(SILENT, end);

  const { main, all } = makeSource(synth, source, note.semitones, start, end - start);
  if (filter) main.connect(makeFilter(ctx, filter, start)).connect(amp);
  else main.connect(amp);
  amp.connect(out);
  for (const node of all) node.stop(end);
  main.onended = () => amp.disconnect();
  return end;
}

/** Plays a cue once into `out` from `when`; returns when its last note (and echo) is over, in the context's seconds. */
export function playCue(synth: Synth, cue: CueSound, about: CueAbout, when: number, out: AudioNode): number {
  const { ctx } = synth;
  const notes = planCue(cue, about, synth.rng);
  if (!cue.echo) return Math.max(...notes.map((n) => playNote(synth, n, when, out)));

  const { ms, feedback, gain } = cue.echo;
  const dry = ctx.createGain();
  const delay = ctx.createDelay(1);
  const again = ctx.createGain();
  const wet = ctx.createGain();
  delay.delayTime.value = ms / 1000;
  again.gain.value = feedback;
  wet.gain.value = gain;
  dry.connect(out);
  dry.connect(delay).connect(wet).connect(out);
  delay.connect(again).connect(delay);
  const last = Math.max(...notes.map((n) => playNote(synth, n, when, dry)));
  // The echoes until they are a hundredth as loud; then a silent source's end takes the nodes away.
  const repeats = feedback > 0 ? Math.ceil(Math.log(0.01) / Math.log(feedback)) : 0;
  const end = last + ((1 + repeats) * ms) / 1000;
  const timer = ctx.createConstantSource();
  timer.offset.value = 0;
  timer.connect(dry);
  timer.start(when);
  timer.stop(end);
  timer.onended = () => {
    for (const node of [timer, dry, delay, again, wet]) node.disconnect();
  };
  return end;
}

function startDrone(synth: Synth, voice: DroneVoice, when: number, out: AudioNode) {
  const { ctx } = synth;
  const { main, all } = makeSource(synth, voice.source, 0, when, null);
  const amp = ctx.createGain();
  amp.gain.value = voice.gain;
  const filter = voice.filter ? makeFilter(ctx, voice.filter, when) : null;
  if (filter) main.connect(filter).connect(amp);
  else main.connect(amp);
  amp.connect(out);
  for (const lfo of voice.lfos) {
    const target = lfo.target === 'gain' ? amp.gain : filter?.frequency;
    if (!target) continue;
    const osc = ctx.createOscillator();
    osc.frequency.value = lfo.rate;
    const depth = ctx.createGain();
    depth.gain.value = target.value * lfo.depth;
    osc.connect(depth).connect(target);
    osc.start(when);
    all.push(osc);
  }
  return all;
}

export interface PlayingLoop {
  /** Places the repeats that begin before `until` (the context's seconds): call it again before then. */
  schedule(until: number): void;
  /** Fades out in `fade` seconds and lets everything go. */
  stop(fade: number): void;
}

/** Starts a loop into `out` from `when`. Its drones run by themselves; `schedule` places its repeats ahead. */
export function startLoop(synth: Synth, loop: LoopSound, when: number, out: AudioNode): PlayingLoop {
  const { ctx } = synth;
  const level = ctx.createGain();
  level.connect(out);
  const drones = loop.drones.flatMap((d) => startDrone(synth, d, when, level));
  // The first turn comes at once, so that a pad is not silent for its longest wait.
  const turns = loop.repeats.map((repeat) => ({ repeat, at: when }));
  return {
    schedule(until) {
      for (const turn of turns)
        while (turn.at < until) {
          const { wait, notes } = planRepeat(turn.repeat, synth.rng);
          // A tab that slept comes back to now, not to all it missed.
          const at = Math.max(turn.at, ctx.currentTime);
          for (const note of notes) playNote(synth, note, at, level);
          turn.at = at + wait;
        }
    },
    stop(fade) {
      const now = ctx.currentTime;
      level.gain.setValueAtTime(1, now);
      level.gain.linearRampToValueAtTime(0, now + fade);
      for (const node of drones) node.stop(now + fade);
      const timer = ctx.createConstantSource();
      timer.start(now);
      timer.stop(now + fade);
      timer.onended = () => level.disconnect();
    },
  };
}
