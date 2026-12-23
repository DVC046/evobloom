// A run played in the browser, played again in Node from its log: same map, content and seed, no page.
import { sampleContent, sampleMap } from '@eb/client/samples';
import { hashWorld, run } from '@eb/game-core';

/** What `GameDriver.log` took from the page. */
export interface Recording {
  sample: string;
  /** With the sample's organisms. */
  wild: boolean;
  seed: number;
  /** What `encodeLog` wrote, and the step and the world's hash it led to. */
  log: string;
  step: number;
  hash: string;
}

/** Where the log leads in Node. */
export function replay({ sample, wild, seed, log }: Recording): { step: number; hash: string } {
  const world = run({ map: sampleMap(sample), content: sampleContent(wild), seed, log });
  return { step: world.step, hash: hashWorld(world) };
}
