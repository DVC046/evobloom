import { createWorld, PLAYER, type SimEvent } from '@eb/game-core';
import { describe, expect, it } from 'vitest';
import { sampleContent, sampleMap } from '../../game/samples';
import { SCENE } from '../palette';
import { BODY, bodyHears, bodyStep, createBody } from './body';
import { cueOf, warningIn } from './cues';
import { EFFECT_IDS, EFFECTS, type EffectId, EffectShow, MOST_SPRITES, PLACES } from './show';
import { PATTERN, SHAPE, Sprites } from './sprites';

const target = { x: 0, z: 0, radius: 0.5 };
const cue = { x: 2, z: 1, radius: 0.5, angle: 0, reach: 1.2, who: 3, color: SCENE.rare };
const sprites = () => new Sprites(PLACES * MOST_SPRITES);
const never = () => null;
const world = () => createWorld({ map: sampleMap('first_pool', 1), content: sampleContent(), seed: 1 });

/** The places of what is drawn: x, y, z of each sprite. */
function placesOf(s: Sprites): number[][] {
  return Array.from({ length: s.count }, (_, i) => [...s.matrices.slice(i * 16 + 12, i * 16 + 15)]);
}
const farthest = (s: Sprites) =>
  Math.max(...placesOf(s).map(([x, , z]) => Math.hypot(x as number, z as number)));

describe('the show', () => {
  it('plays each effect within its sprites and its time, then frees its place', () => {
    for (const id of EFFECT_IDS) {
      const show = new EffectShow();
      const to = sprites();
      show.start(id, cue);
      show.advance(EFFECTS[id].seconds / 2, never);
      show.draw(to, target, false);
      expect(to.count, id).toBeGreaterThan(0);
      expect(to.count, id).toBeLessThanOrEqual(MOST_SPRITES);
      for (const v of [...to.matrices, ...to.colors, ...to.shapes]) expect(v, id).not.toBeNaN();
      for (let i = 0; i < 3; i++) show.advance(EFFECTS[id].seconds, never);
      show.draw(to, target, false);
      expect([show.live, to.count], id).toEqual([0, 0]);
    }
  });

  it('draws in what is eaten, and with reduced motion fades it in its place', () => {
    for (const still of [false, true]) {
      const show = new EffectShow();
      const to = sprites();
      show.start('fx_feed', cue);
      show.draw(to, target, still);
      const from = farthest(to);
      show.advance(EFFECTS.fx_feed.seconds * 0.95, never);
      show.draw(to, target, still);
      if (still) expect(farthest(to)).toBeCloseTo(from, 6);
      else expect(farthest(to)).toBeLessThan(from / 2);
    }
  });

  it('shows the lane of a lunge and fills it with the warning, moving or not', () => {
    for (const still of [false, true]) {
      const show = new EffectShow();
      const to = sprites();
      show.start('fx_warn', cue);
      for (const fill of [0.25, 0.75]) {
        show.advance(1, (who) => (who === cue.who ? fill : null));
        show.draw(to, target, still);
        expect(to.shapes[0]).toBe(SHAPE.lane);
        expect(to.shapes[1]).toBeCloseTo(fill);
        // Its length and middle: the circle where it starts and where it ends, and nothing beyond.
        expect(to.matrices[0]).toBeCloseTo(cue.reach + 2 * cue.radius);
        expect(to.matrices[12]).toBeCloseTo(cue.x + cue.reach / 2);
      }
      show.advance(1, never);
      show.advance(1, never);
      expect(show.live).toBe(0);
    }
  });

  it('keeps to its places: what matters less gives way, a warning never does', () => {
    const show = new EffectShow();
    const full = (id: EffectId) => Array.from({ length: PLACES }, () => show.start(id, cue));
    expect(full('fx_dissolve')).not.toContain(false);
    expect(show.start('fx_feed', cue)).toBe(true);
    expect(show.live).toBe(PLACES);
    expect(full('fx_warn')).not.toContain(false);
    expect(show.start('fx_feed', cue)).toBe(false);
    const to = sprites();
    show.draw(to, target, false);
    expect(to.count).toBe(PLACES);
  });
});

describe('dangers at once', () => {
  const drawn = (patterns: boolean, ...start: [EffectId, Partial<typeof cue> & { pattern?: number }][]) => {
    const show = new EffectShow();
    const to = sprites();
    to.patterns = patterns;
    for (const [id, more] of start) show.start(id, { ...cue, ...more });
    show.draw(to, target, true);
    return Array.from({ length: to.count }, (_, i) => ({
      shape: to.shapes[i * 4],
      pattern: to.shapes[i * 4 + 3],
      size: to.matrices[i * 16],
    }));
  };

  it('marks each with its own pattern, and none unless the player asks', () => {
    const w = world();
    const events = [...w.content.events.values()].map((e) => {
      const found = cueOf({ step: 0, x: 0, y: 0, type: 'event_warned', id: e.id, steps: 180 } as SimEvent, w);
      return ['fx_event', { pattern: found?.[1].pattern ?? PATTERN.none }] as [EffectId, { pattern: number }];
    });
    const dangers: [EffectId, Partial<typeof cue> & { pattern?: number }][] = [
      ['fx_warn', { reach: 1.2 }],
      ['fx_warn', { reach: 0 }],
      ['fx_spore_cloud', {}],
      ...events,
    ];
    // An event's tint begins from nothing: with reduced motion it stands at once.
    const marks = dangers.map((d) => drawn(true, d)[0]?.pattern);
    expect(marks).not.toContain(PATTERN.none);
    expect(new Set(marks).size).toBe(dangers.length);
    for (const d of dangers) expect(drawn(false, d)[0]?.pattern).toBe(PATTERN.none);
  });

  it('draws what hurts over everything else and an event under it, whichever began first', () => {
    const shapes = drawn(true, ['fx_warn', {}], ['fx_grow', {}], ['fx_event', { pattern: PATTERN.dots }]);
    expect(shapes.map((s) => s.shape)).toEqual([SHAPE.disc, SHAPE.ring, SHAPE.lane]);
  });

  it("shows a cloud's edge where it hurts", () => {
    const edge = drawn(false, ['fx_spore_cloud', { radius: 2 }]).find((s) => s.shape === SHAPE.lane);
    expect(edge?.size).toBeCloseTo(4);
  });
});

describe('the cues', () => {
  const at = { step: 0, x: 3, y: 4 };
  const bite = { by: 14, id: 'x', amount: 5, left: 0 };

  it('starts the effect of each event, at its place', () => {
    const w = world();
    const mutation = [...w.content.mutations.values()][0];
    const events: [SimEvent, EffectId | undefined][] = [
      [{ ...at, type: 'fed', food: 0, id: 'x', tag: 'algae', biomass: 1, left: 0 }, 'fx_feed'],
      [{ ...at, type: 'eaten', who: 1, by: PLAYER, id: 'x', tag: 'organism', biomass: 1 }, 'fx_feed'],
      [{ ...at, type: 'eaten', who: 1, by: 2, id: 'x', tag: 'organism', biomass: 1 }, undefined],
      [{ ...at, type: 'energy_collected', amount: 1, total: 1 }, 'fx_energy'],
      [{ ...at, type: 'grew', sizeClass: 2 }, 'fx_grow'],
      [{ ...at, type: 'mutated', id: mutation?.id ?? '', rank: 1 }, 'fx_mutation'],
      [{ ...at, type: 'damaged', who: PLAYER, angle: 0, ...bite }, 'fx_hurt'],
      [{ ...at, type: 'died', who: 0, by: 14, id: 'x' }, 'fx_dissolve'],
      [{ ...at, type: 'run_ended', reason: 'died' }, undefined],
    ];
    for (const [e, id] of events) {
      const found = cueOf(e, w);
      expect(found?.[0], e.type).toBe(id);
      if (found) expect(found[1], e.type).toMatchObject({ x: 3, z: 4 });
    }
    Object.assign(w.creature, { magnet: { kind: 'magnet', radius: 1, pull: 1 } });
    expect(cueOf(events[0]?.[0] as SimEvent, w)?.[0]).toBe('fx_absorb');
  });

  it('marks a rare find, and only that', () => {
    const w = world();
    const organisms = [...w.content.organisms.values()];
    const rare = organisms.find((o) => o.rarity === 'rare');
    const common = organisms.find((o) => o.rarity === 'common');
    const matter = [...w.content.resources.values()].find((r) => r.discovery);
    const hidden = w.content.synergies.find((s) => s.hidden);
    const plain = w.content.synergies.find((s) => !s.hidden);
    if (!rare || !common || !matter || !hidden || !plain)
      throw new Error('the sample has no rare find to test');
    const found = (kind: 'organism' | 'resource' | 'synergy' | 'event', id: string) =>
      cueOf({ ...at, type: 'discovered', kind, id }, w);
    expect(found('organism', rare.id)).toEqual(['fx_discovery', { x: 3, z: 4, radius: rare.radius }]);
    expect(found('resource', matter.id)?.[0]).toBe('fx_discovery');
    expect(found('synergy', hidden.id)?.[0]).toBe('fx_discovery');
    for (const [kind, id] of [
      ['organism', common.id],
      ['synergy', plain.id],
      ['event', 'x'],
    ] as const)
      expect(found(kind, id), `${kind}:${id}`).toBeNull();
  });

  it('follows a warning to its lunge, and drops one that is broken off', () => {
    const w = world();
    const biter = w.organisms.find((o) => o.bite);
    if (!biter?.bite) throw new Error('nobody bites');
    const warning = warningIn(w);
    expect(warning(biter.who)).toBeNull();
    Object.assign(biter.attack, { phase: 'warn', warned: 0 });
    w.step = biter.bite.warn / 2;
    expect(warning(biter.who)).toBeCloseTo(0.5);
    biter.attack.phase = 'cooldown';
    expect(warning(biter.who)).toBeNull();
  });

  it('follows a swelling until it bursts', () => {
    const w = world();
    const puff = w.organisms.find((o) => o.kind.onTouch);
    const touch = puff?.kind.onTouch;
    if (!puff || !touch) throw new Error('nothing bursts on touch');
    const warning = warningIn(w);
    expect(warning(puff.who)).toBeNull();
    w.step = 500;
    Object.assign(puff, { swellFrom: w.step - touch.warn / 2, cloudUntil: w.step + touch.duration });
    expect(warning(puff.who)).toBeCloseTo(0.5);
    w.step += touch.warn;
    expect(warning(puff.who)).toBeNull();
  });
});

describe("the creature's body", () => {
  const grow = (still: boolean) => {
    const b = createBody(0.5);
    return Array.from({ length: 60 }, () => {
      bodyStep(b, 0.7, 1 / 60, still);
      return b.radius;
    });
  };

  it('swells to a new size, a little past it and back', () => {
    const radii = grow(false);
    expect(radii[0]).toBeLessThan(0.52);
    expect(Math.max(...radii)).toBeGreaterThan(0.7 * 1.07);
    expect(Math.max(...radii)).toBeLessThanOrEqual(0.7 * (1 + BODY.swell.over) + 1e-9);
    expect(radii.at(-1)).toBeCloseTo(0.7, 9);
  });

  it('takes the new size at once with reduced motion', () => {
    for (const r of grow(true)) expect(r).toBeCloseTo(0.7, 9);
  });

  it('flashes and is squashed by a hit on itself, not on another', () => {
    const w = world();
    const hit = {
      step: 0,
      x: 0,
      y: 0,
      type: 'damaged',
      by: 1,
      id: 'x',
      amount: 5,
      left: 9,
      angle: 1,
    } as const;
    const b = createBody(0.5);
    bodyHears(b, { ...hit, who: 0 }, w);
    bodyStep(b, 0.5, 1 / 60, false);
    expect([b.shine, b.squash]).toEqual([0, 0]);
    bodyHears(b, { ...hit, who: PLAYER }, w);
    bodyStep(b, 0.5, 1 / 60, false);
    expect(b.shine).toBe(1);
    expect(b.squash).toBeCloseTo(BODY.hurt.squash);
    for (let i = 0; i < 30; i++) bodyStep(b, 0.5, 1 / 60, false);
    expect([b.shine, b.squash]).toEqual([0, 0]);
  });
});
