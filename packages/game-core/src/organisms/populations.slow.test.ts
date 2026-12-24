import { dcos, dsin, Rng, TAU } from '@eb/shared';
import { expect, it } from 'vitest';
import { CONTENT as FIXTURE } from '../golden/fixture';
import type { InputFrame } from '../input';
import { CONTENT, poolOf } from '../players/real';
import { step } from '../step';
import { createWorld } from '../world';
import { REFILL_EVERY } from './spawn';

const MINUTES = 20;
const SAMPLE_EVERY = 60;

it(`on pools by seed, every population holds its band over ${MINUTES} minutes`, () => {
  // The real organisms; a creature nobody can hurt swims at random and never ends the run.
  const content = { ...CONTENT, objective: FIXTURE.objective };
  const bands = content.biome.populations.flatMap(({ organism, min, max }) => {
    const kind = content.organisms.find((o) => o.id === organism);
    if (!kind || kind.appearsWhen) return [];
    const cap = kind.behaviours.reduce(
      (most, b) => (b.kind === 'divide' ? Math.max(most, b.cap) : most),
      max,
    );
    return [{ organism, min, top: cap, under: 0, samples: 0, raided: 0, raids: 0, run: 0, longest: 0 }];
  });
  for (let seed = 1; seed <= 3; seed++) {
    const world = createWorld({ map: poolOf(seed), content, seed });
    world.creature.safeUntil = Number.MAX_SAFE_INTEGER;
    const rng = new Rng(seed);
    let frame: InputFrame = { x: 0, y: 0, buttons: 0 };
    for (let i = 0; i < MINUTES * 3_600; i++) {
      if (i % 90 === 0) {
        const angle = rng.range(0, TAU);
        frame = { x: Math.round(dcos(angle) * 127), y: Math.round(dsin(angle) * 127), buttons: 0 };
      }
      step(world, world.offer ? { ...frame, choose: 0 } : frame);
      if (i % SAMPLE_EVERY !== 0) continue;
      // Predators that a migration brought eat those who live here: that time is counted apart.
      const raid = world.organisms.some((o) => o.health > 0 && o.visit !== 'lives' && o.kind.attack);
      for (const band of bands) {
        if (i === 0) band.run = 0;
        let alive = 0;
        for (const o of world.organisms)
          if (o.id === band.organism && o.health > 0 && o.visit === 'lives') alive++;
        expect(alive, `${band.organism} on seed ${seed}`).toBeLessThanOrEqual(band.top);
        band.run = alive < band.min ? band.run + 1 : 0;
        band[raid ? 'raids' : 'samples']++;
        if (band.run > 0) band[raid ? 'raided' : 'under']++;
        band.longest = Math.max(band.longest, band.run);
      }
    }
    expect(world.ended).toBeNull();
  }
  for (const band of bands) {
    // Under its min only until the next refill, and seldom.
    expect(band.longest, band.organism).toBeLessThanOrEqual(REFILL_EVERY / SAMPLE_EVERY);
    expect(band.under / band.samples, band.organism).toBeLessThan(0.05);
    // Measured: up to 10 % (the small hunters).
    expect(band.raided / band.raids, `${band.organism} in a raid`).toBeLessThan(0.15);
  }
}, 600_000);
