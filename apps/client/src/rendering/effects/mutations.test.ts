import { createWorld, mutate, PLAYER, type SimEvent, step } from '@eb/game-core';
import { describe, expect, it } from 'vitest';
import { sampleContent, sampleMap } from '../../game/samples';
import { FAMILY } from '../palette';
import { BODY, bodyStep, createBody, hiddenOf } from './body';
import { burstsIn, cueOf } from './cues';
import { MUTATION_EFFECTS, type MutationEffectId } from './mutations';
import { EFFECTS, type EffectId, EffectShow, MOST_SPRITES, PLACES } from './show';
import { Sprites } from './sprites';

const world = () => createWorld({ map: sampleMap('first_pool', 1), content: sampleContent(), seed: 1 });
const target = { x: 0, z: 0, radius: 0.5 };
const never = () => null;
const IDS = Object.keys(MUTATION_EFFECTS) as MutationEffectId[];
const placesOf = (s: Sprites) =>
  Array.from({ length: s.count }, (_, i) => [...s.matrices.slice(i * 16 + 12, i * 16 + 15)]);

/** A run of `steps` with all six grown, swimming east and west by turns and resting between: what it cued. */
function runWithAllSix(steps: number) {
  const w = world();
  const cued = new Map<EffectId, number>();
  const hidden: number[] = [];
  const burst = burstsIn(w);
  const hear = (found: ReturnType<typeof cueOf>) => {
    if (found) cued.set(found[0], (cued.get(found[0]) ?? 0) + 1);
  };
  for (const mutation of w.content.mutations.values()) mutate(w, { mutation, rank: 1 });
  for (const e of w.events) hear(cueOf(e, w));
  w.creature.health = w.creature.maxHealth / 2;
  for (let i = 0; i < steps && w.ended === null; i++) {
    const leg = Math.floor(i / 50) % 3;
    step(w, { x: leg === 0 ? 127 : leg === 1 ? -127 : 0, y: 0, buttons: 0 });
    for (const e of w.events) hear(cueOf(e, w));
    hear(burst());
    hidden.push(hiddenOf(w.creature));
  }
  return { cued, hidden, w };
}

describe('the mutation effects', () => {
  it('each plays within its sprites and its time, then frees its place', () => {
    for (const id of IDS) {
      const show = new EffectShow();
      const to = new Sprites(PLACES * MOST_SPRITES);
      show.start(id, { x: 2, z: 1, radius: 1.2, color: FAMILY.energy, tint: FAMILY.defense });
      show.advance(EFFECTS[id].seconds / 2, never);
      show.draw(to, target, false);
      expect(to.count, id).toBeGreaterThan(0);
      expect(to.count, id).toBeLessThanOrEqual(MOST_SPRITES);
      for (const v of [...to.matrices, ...to.colors, ...to.shapes]) expect(v, id).not.toBeNaN();
      show.advance(EFFECTS[id].seconds, never);
      expect(show.live, id).toBe(0);
    }
  });

  it('with reduced motion fade in their place', () => {
    for (const id of IDS) {
      const show = new EffectShow();
      const to = new Sprites(PLACES * MOST_SPRITES);
      show.start(id, { x: 2, z: 1, radius: 1.2, color: FAMILY.energy, tint: FAMILY.defense });
      const seconds = EFFECTS[id].seconds;
      show.advance(seconds * 0.3, never);
      show.draw(to, target, true);
      const early = placesOf(to);
      const scales = Array.from(to.matrices.slice(0, to.count * 16));
      show.advance(seconds * 0.4, never);
      show.draw(to, target, true);
      expect(placesOf(to), id).toEqual(early);
      expect(Array.from(to.matrices.slice(0, to.count * 16)), id).toEqual(scales);
    }
  });

  it('last as long as their event tells, and end what they follow', () => {
    const show = new EffectShow();
    show.start('fx_charge', { x: 0, z: 0, radius: 0.8, seconds: 0.5 });
    show.start('fx_charge', { x: 5, z: 0, radius: 0.8, seconds: 4 });
    show.advance(0.6, never);
    expect(show.live).toBe(1);
    show.start('fx_charge', { x: 0, z: 0, radius: 0.8, seconds: 4 });
    // Goes off at the far one: that one ends, the near one plays on.
    show.start('fx_discharge', { x: 5, z: 0, radius: 0.8 });
    expect(show.live).toBe(2);
    show.advance(EFFECTS.fx_discharge.seconds, never);
    expect(show.live).toBe(1);

    const pulse = new EffectShow();
    pulse.start('fx_pulse_charge', { x: 0, z: 0, radius: 2, seconds: 3 });
    pulse.start('fx_pulse', { x: 0, z: 0, radius: 2 });
    pulse.advance(EFFECTS.fx_pulse.seconds, never);
    expect(pulse.live).toBe(0);
  });

  it('are cued by their events, at their place, timed by their steps', () => {
    const w = world();
    const at = { step: 0, x: 3, y: 4 };
    const [synergy] = w.content.synergies;
    const events: [SimEvent, EffectId, Record<string, number>][] = [
      [{ ...at, type: 'healed', amount: 2, left: 10 }, 'fx_heal', {}],
      [{ ...at, type: 'pulse_charging', id: 'x', radius: 2, steps: 30 }, 'fx_pulse_charge', { seconds: 0.5 }],
      [{ ...at, type: 'pulse_fired', id: 'x', radius: 2, touched: 1 }, 'fx_pulse', { radius: 2 }],
      [{ ...at, type: 'charge_left', id: 'x', radius: 0.8, steps: 120 }, 'fx_charge', { seconds: 2 }],
      [{ ...at, type: 'charge_fired', id: 'x', radius: 0.8, who: PLAYER }, 'fx_discharge', { radius: 0.8 }],
      [{ ...at, type: 'synergy_on', id: synergy?.id ?? '' }, 'fx_synergy', {}],
    ];
    for (const [e, id, more] of events) {
      const found = cueOf(e, w);
      expect(found?.[0], e.type).toBe(id);
      expect(found?.[1], e.type).toMatchObject({ x: 3, z: 4, ...more });
    }
    // The flare has its two mutations' family colours.
    const flare = cueOf(events[5]?.[0] as SimEvent, w)?.[1];
    const families: number[] = Object.values(FAMILY);
    expect(families).toContain(flare?.color);
    expect(families).toContain(flare?.tint);
  });

  it('show in a run with all six: the pulse, a heal, the synergies, the bursts and their charges', () => {
    const { cued, hidden, w } = runWithAllSix(900);
    expect(w.ended).toBeNull();
    for (const id of [
      'fx_synergy',
      'fx_heal',
      'fx_pulse_charge',
      'fx_pulse',
      'fx_burst',
      'fx_charge',
    ] as const)
      expect(cued.get(id), id).toBeGreaterThan(0);
    // Camouflage: deeper while it rests than while it swims.
    expect(Math.max(...hidden)).toBeGreaterThan(Math.min(...hidden));
  });
});

describe('the veil', () => {
  it('follows how hidden the creature is, and shimmers only with motion', () => {
    for (const still of [false, true]) {
      const b = createBody(0.5);
      for (let i = 0; i < 120; i++) bodyStep(b, 0.5, 1 / 60, still, 0.6);
      expect(b.veil).toBeCloseTo(0.6, 2);
      expect(b.shimmer > 0).toBe(!still);
      for (let i = 0; i < 120; i++) bodyStep(b, 0.5, 1 / 60, still, 0);
      expect(b.veil).toBeLessThan(0.01);
    }
    expect(BODY.veil.rate).toBeGreaterThan(0);
  });

  it('is nothing without camouflage', () => {
    const w = world();
    expect(hiddenOf(w.creature)).toBe(0);
  });
});
