// What a step costs in the page, for the perf spec, which imports it as the page runs it: timed in batches, for a page
// that is not cross-origin isolated reads its clock to 0.1 ms, coarser than a step. Not in the dev handle: the title
// must not load the simulation.
import { type InputFrame, NEUTRAL_FRAME, step, type World } from '@eb/game-core';

const BATCH = 100;
const TAKE_FIRST: InputFrame = { ...NEUTRAL_FRAME, choose: 0 };

/**
 * Steps `world` on, `batches` × 100 steps with no input, each batch timed at once: the mean step and the dearest
 * batch's, in µs; an offer takes its first card, an end stops it. The run on screen goes on by them; its log does
 * not have them (a spec's measurement, not play).
 */
export function timeSteps(world: World, batches = 6): { meanUs: number; dearestUs: number } {
  let all = 0;
  let dearest = 0;
  let done = 0;
  for (let b = 0; b < batches && world.ended === null; b++) {
    const before = performance.now();
    // An open offer holds the steps: its first card is taken.
    for (let i = 0; i < BATCH; i++) step(world, world.offer ? TAKE_FIRST : NEUTRAL_FRAME);
    const took = performance.now() - before;
    all += took;
    dearest = Math.max(dearest, took);
    done++;
  }
  const us = (ms: number) => Math.round((ms * 1000) / BATCH);
  return { meanUs: done ? us(all / done) : 0, dearestUs: us(dearest) };
}
