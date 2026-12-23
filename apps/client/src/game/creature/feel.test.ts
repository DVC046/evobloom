import { PI } from '@eb/shared';
import { describe, expect, it } from 'vitest';
import {
  type Build,
  createFeel,
  FEEL,
  type Feel,
  feelStep,
  plainTune,
  type Seen,
  type Shape,
  shapeOf,
  tuneOf,
  yawOf,
} from './feel';

const TOP = 3.6;
const HZ = 60;
const seen = (speed: number, facing = 0, died = false): Seen =>
  Object.freeze({
    vx: speed * Math.cos(facing),
    vy: speed * Math.sin(facing),
    facing,
    topSpeed: TOP,
    died,
  });
const shape = (feel: Feel): Shape => shapeOf(feel, { across: 1, up: 1, along: 1 });

const BARE: Build = { armor: 0, burst: null, magnet: null, regen: null, pulse: null, camouflage: null };
/** A fresh feel tuned by the bare body with `more`. */
const built = (more: Partial<Build>, facing = 0): Feel => {
  const feel = createFeel(facing);
  tuneOf({ ...BARE, ...more }, feel.tune);
  return feel;
};
const range = (xs: number[]) => Math.max(...xs) - Math.min(...xs);
const ON = {};

/** Runs `seconds` and returns what `read` saw after each frame. */
function watch(feel: Feel, s: Seen, seconds: number, read: (f: Feel) => number, hz = HZ, still = false) {
  const out: number[] = [];
  for (let i = 0; i < Math.round(seconds * hz); i++) {
    feelStep(feel, s, 1 / hz, still);
    out.push(read(feel));
  }
  return out;
}

describe("the creature's feel", () => {
  it('stretches along its way at speed and keeps its volume through everything', () => {
    const feel = createFeel(0);
    const volumes: number[] = [];
    const volume = (f: Feel) => {
      const { across, up, along } = shape(f);
      volumes.push(across * up * along);
      return along;
    };
    watch(feel, seen(TOP), 2, volume);
    const { along, across } = shape(feel);
    expect(along).toBeCloseTo(1 + FEEL.stretch.speed, 1);
    expect(across).toBeLessThan(1);
    watch(feel, seen(TOP, PI), 1, volume);
    watch(feel, seen(0, PI), 1, volume);
    for (const v of volumes) expect(v).toBeCloseTo(1, 9);
  });

  it('squashes when it stops, then comes to rest', () => {
    const feel = createFeel(0);
    watch(feel, seen(TOP), 2, () => 0);
    const stop = watch(feel, seen(0), 4, (f) => f.stretch.at);
    expect(Math.min(...stop)).toBeLessThan(-0.03);
    expect(Math.abs(stop.at(-1) as number)).toBeLessThan(0.001);
  });

  it('turns quickly, not instantly, and the short way round', () => {
    const feel = createFeel(3);
    const turn = watch(feel, seen(TOP, -3), 0.5, (f) => f.heading);
    // From 3 to -3 is a little step over the seam, never back through 0.
    for (const h of turn) expect(Math.abs(h)).toBeGreaterThan(2.9);
    const back = createFeel(0);
    const half = watch(back, seen(TOP, PI - 0.01), 0.5, (f) => f.heading);
    expect(half[0]).toBeLessThan(0.3);
    expect(half.at(-1)).toBeCloseTo(PI - 0.01, 1);
  });

  it('leans out of a turn and wobbles after it', () => {
    const feel = createFeel(0);
    const lean = watch(feel, seen(TOP, PI / 2), 4, (f) => f.lean.at);
    // A turn to the right throws its top to the left; then it swings past the middle.
    expect(Math.min(...lean)).toBeLessThan(-0.08);
    expect(Math.max(...lean)).toBeGreaterThan(0.04);
    expect(Math.abs(lean.at(-1) as number)).toBeLessThan(0.002);
  });

  it('breathes at rest only', () => {
    const feel = createFeel(0);
    const rest = watch(feel, seen(0), FEEL.breath.seconds, (f) => shape(f).up);
    expect(Math.max(...rest) - Math.min(...rest)).toBeCloseTo(2 * FEEL.breath.amount, 2);
    watch(feel, seen(TOP), 4, () => 0);
    const swim = watch(feel, seen(TOP), FEEL.breath.seconds, (f) => shape(f).up);
    expect(Math.max(...swim) - Math.min(...swim)).toBeLessThan(0.002);
  });

  it('plays the clip of its state, the weights always one in all', () => {
    const feel = createFeel(0);
    const sum = (f: Feel) => f.weights.idle + f.weights.swim + f.weights.dissolve;
    const sums = watch(feel, seen(TOP), 1, sum);
    expect(feel.weights.swim).toBeGreaterThan(0.99);
    sums.push(...watch(feel, seen(0), 1, sum));
    expect(feel.weights.idle).toBeGreaterThan(0.99);
    sums.push(...watch(feel, seen(0, 0, true), FEEL.dissolve + 1, sum));
    expect(feel.weights.dissolve).toBeGreaterThan(0.99);
    expect(feel.clips.dissolve).toBe(1);
    for (const s of sums) expect(s).toBeCloseTo(1, 9);
  });

  it('looks the same at 30 and 144 frames a second', () => {
    const [slow, fast] = [30, 144].map((hz) => {
      const feel = createFeel(0);
      watch(feel, seen(TOP, 1), 0.5, () => 0, hz);
      return feel;
    }) as [Feel, Feel];
    expect(slow.heading).toBeCloseTo(fast.heading, 2);
    expect(slow.stretch.at).toBeCloseTo(fast.stretch.at, 1);
    expect(slow.lean.at).toBeCloseTo(fast.lean.at, 1);
  });

  it('with reduced motion turns, but neither stretches, wobbles nor breathes', () => {
    const feel = createFeel(0);
    const up = watch(feel, seen(TOP, 1), 1, (f) => shape(f).up, HZ, true);
    expect(feel.heading).toBeCloseTo(1, 2);
    expect(feel.lean.at).toBe(0);
    expect(new Set(up)).toEqual(new Set([1]));
  });

  describe('by its build', () => {
    it('is the plain feel for the bare body', () => {
      expect(tuneOf(BARE, plainTune())).toEqual(plainTune());
    });

    it('is heavier with armour: stretches, leans and breathes less, sways slower and turns later', () => {
      const lean = (f: Feel) => watch(f, seen(TOP, PI / 2), 3, (g) => g.lean.at);
      const plain = built({});
      const heavy = built({ armor: FEEL.build.heavyAt });
      expect(Math.min(...lean(heavy))).toBeGreaterThan(Math.min(...lean(plain)) * 0.7);
      for (const f of [plain, heavy]) watch(f, seen(TOP), 3, () => 0);
      expect(shape(heavy).along - 1).toBeCloseTo(FEEL.stretch.speed * FEEL.build.heavy.stretch, 2);
      const breath = (f: Feel) => range(watch(f, seen(0), 4, (g) => shape(g).up));
      expect(breath(heavy)).toBeLessThan(breath(plain) * 0.7);
      const half = built({ armor: FEEL.build.heavyAt / 2 }).tune;
      expect(half.stretch).toBeCloseTo((1 + FEEL.build.heavy.stretch) / 2, 9);
      expect(built({ armor: 99 }).tune).toEqual(heavy.tune);
      const turned = (f: Feel) => watch(f, seen(TOP, 1), 0.1, (g) => g.heading).at(-1) as number;
      expect(turned(built({ armor: 10 }))).toBeLessThan(turned(built({})));
    });

    it('with a burst stretches more, and more again past its top speed, keeping its volume', () => {
      const plain = built({});
      const lithe = built({ burst: ON });
      for (const f of [plain, lithe]) watch(f, seen(TOP), 3, () => 0);
      expect(shape(lithe).along).toBeGreaterThan(shape(plain).along);
      const burst = watch(lithe, seen(TOP * 1.6), 0.3, (f) => shape(f).along);
      expect(Math.max(...burst)).toBeGreaterThan(shape(plain).along + 0.1);
      const { across, up, along } = shape(lithe);
      expect(across * up * along).toBeCloseTo(1, 9);
      // Without a burst, being faster than its top speed stretches it no further.
      watch(plain, seen(TOP * 1.6), 3, () => 0);
      expect(shape(plain).along).toBeCloseTo(1 + FEEL.stretch.speed, 2);
    });

    it('breathes deeper with pores, quicker with living cells, shallower hidden; quivers charged', () => {
      const breath = (f: Feel) => range(watch(f, seen(0), 4, (g) => shape(g).up));
      expect(breath(built({ magnet: ON }))).toBeGreaterThan(breath(built({})) * 1.3);
      expect(breath(built({ camouflage: ON }))).toBeLessThan(breath(built({})) * 0.7);
      const cycle = (f: Feel) => watch(f, seen(0), 1, (g) => g.breath).at(-1) as number;
      expect(cycle(built({ regen: ON }))).toBeGreaterThan(cycle(built({})) * 1.3);
      // The first swing back of a lean after a turn comes sooner on a charged skin.
      const swing = (f: Feel) => {
        const lean = watch(f, seen(TOP, PI / 2), 2, (g) => g.lean.at);
        return lean.indexOf(Math.max(...lean));
      };
      expect(swing(built({ pulse: ON }))).toBeLessThan(swing(built({})));
    });
  });

  it("turns the model's front, +Z, to where it looks", () => {
    for (const heading of [0, PI / 2, 2]) {
      expect(Math.sin(yawOf(heading))).toBeCloseTo(Math.cos(heading), 9);
      expect(Math.cos(yawOf(heading))).toBeCloseTo(Math.sin(heading), 9);
    }
  });
});
