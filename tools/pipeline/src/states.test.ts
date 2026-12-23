import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { type Asset, type BuiltAsset, buildAsset } from '@eb/assetkit';
import { beforeAll, describe, expect, it } from 'vitest';
import { REPO } from './paths';
import { poseAt } from './pose';
import { trianglesOf } from './raster';
import { dangerGlow } from './states';

let built: BuiltAsset;
beforeAll(async () => {
  const file = pathToFileURL(join(REPO, 'tools', 'assetkit', 'src', 'sample.ts')).href;
  built = buildAsset(((await import(file)) as { sample: Asset }).sample);
});
const lowest = (pose = {}) =>
  Math.min(...trianglesOf(built, pose).flatMap((tri) => tri.p.map((point) => point[1])));

describe('a pose', () => {
  it('is the clip at its keys and between them', () => {
    expect(poseAt(built, 'blink', 0.3).eyes?.scale?.[1]).toBeCloseTo(0.1);
    expect(poseAt(built, 'blink', 0.15).eyes?.scale?.[1]).toBeCloseTo(0.55);
    expect(poseAt(built, 'motion/core', 0.8).core?.scale?.[0]).toBeCloseTo(1.15);
    expect(() => poseAt(built, 'warn', 0)).toThrow("no clip 'warn'");
  });

  it('lifts every node with the root', () => {
    expect(lowest()).toBeCloseTo(0);
    expect(lowest(poseAt(built, 'blink', 0.4))).toBeCloseTo(0.12);
    const eyes = (pose = {}) =>
      Math.max(...trianglesOf(built, pose).flatMap((t) => (t.slot === 'eye' ? t.p.map((p) => p[1]) : [])));
    const pose = poseAt(built, 'blink', 1);
    expect(eyes({ ...pose, root: { translation: [0, 0.12, 0] } })).toBeCloseTo(eyes() + 0.12);
  });
});

it('lights the danger glow with the state: rising over a warning, full in the attack, dark otherwise', () => {
  expect([dangerGlow('warn', 0.2), dangerGlow('warn', 1)]).toEqual([0.2, 1]);
  expect(dangerGlow('lunge', 0)).toBe(1);
  expect(dangerGlow('swim', 0.5)).toBe(0);
});
