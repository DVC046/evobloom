import { describe, expect, it } from 'vitest';
import { AssetBuildError, budgetOf, buildAsset } from './build';
import { box, cylinder, plate } from './kernel/primitives';
import { icosphere } from './kernel/spheres';
import { sample } from './sample';
import { type AssetSpec, defineAsset } from './spec';

const tile = (thickness = 0.1) => plate(1, 1, thickness);
/** A 1 u slab of rock: right as it is; each test breaks one thing. */
const slab = (over: Partial<AssetSpec> = {}): AssetSpec => ({
  id: 'test_slab',
  category: 'terrain',
  size: [1, 0.1, 1],
  slots: ['rock'],
  build: ({ m }) => m.part(tile(), { slot: 'rock' }),
  ...over,
});
const refusal = (spec: AssetSpec): string => {
  try {
    buildAsset(defineAsset(spec));
  } catch (error) {
    if (error instanceof AssetBuildError) return error.message;
    throw error;
  }
  throw new Error('it was not refused');
};

describe('defineAsset', () => {
  it('takes a right spec', () => {
    expect(buildAsset(defineAsset(slab())).problems).toEqual([]);
  });

  it.each<[string, Partial<AssetSpec>, string]>([
    ['an id', { id: 'Test Slab' }, "the id 'Test Slab' is not snake_case"],
    ['a category', { category: 'tile' as 'terrain' }, "'tile' is not a category (body, part"],
    ['a size', { size: [1, 0, 1] }, 'its size is not three positive numbers'],
    ['a slot', { slots: ['marble' as 'rock'] }, "'marble' is not a material slot of the library"],
    ['no slots', { slots: [] }, 'it declares no material slots'],
    ['a slot twice', { slots: ['rock', 'rock'] }, "it declares the slot 'rock' twice"],
    ['a node', { nodes: { Lid: [0, 0, 0] } }, "the node 'Lid' is not a snake_case name"],
    ['the root', { nodes: { root: [0, 0, 0] } }, "the node 'root' is always there: leave it out"],
    ['a socket-like node', { nodes: { socket_top: [0, 0, 0] } }, "'socket_top' is named like a socket"],
    ['sockets off a body', { sockets: { top: [0, 0, 0] } }, 'a terrain has no sockets: only a body does'],
    [
      'an unknown socket',
      { category: 'body', sockets: { hand: [0, 0, 0] } as AssetSpec['sockets'] & object },
      "'hand' is not a socket of a body (top, rear",
    ],
    ['a variant twice', { variants: ['a', 'a'] }, "it declares the variant 'a' twice"],
  ])('refuses %s with a sentence', (_, over, sentence) => {
    expect(() => defineAsset(slab(over))).toThrow(sentence);
  });
});

describe('buildAsset refuses what breaks the contract or the budget', () => {
  it('a slot it uses but does not declare, and one it declares but does not use', () => {
    expect(refusal(slab({ build: ({ m }) => m.part(tile(), { slot: 'algae' }) }))).toBe(
      "test_slab: a part is on the slot 'algae', which the spec does not declare (rock); it declares the slot 'rock' but no part is on it",
    );
  });

  it('a slot outside the library, at once', () => {
    const lava = slab({ build: ({ m }) => m.part(tile(), { slot: 'lava' as 'rock' }) });
    expect(() => buildAsset(defineAsset(lava))).toThrow("'lava' is not a material slot of the library");
  });

  it('a model bigger than its size, or far smaller', () => {
    expect(refusal(slab({ size: [0.8, 0.1, 0.8] }))).toContain(
      'test_slab: it reaches from -0.5 u to 0.5 u on x: outside its declared size 0.8 u × 0.1 u × 0.8 u',
    );
    expect(refusal(slab({ size: [1, 0.5, 1] }))).toBe(
      'test_slab: it is 0.1 u tall, less than half its declared 0.5 u: the declared size is wrong',
    );
  });

  it('a model that floats, sinks or faces the wrong way', () => {
    const lifted = (y: number) =>
      slab({
        size: [1, 0.15, 1],
        build: ({ m }) => m.part(tile().translate([0, y, 0]), { slot: 'rock' }),
      });
    expect(refusal(lifted(0.05))).toBe(
      'test_slab: its lowest point is at y = 0.05 u: it floats; the origin is on the floor',
    );
    expect(refusal(lifted(-0.02))).toMatch(/reaches from -0.02 u to 0.08 u on y: outside/);
    const sideways = slab({
      size: [0.6, 0.1, 1],
      build: ({ m }) => m.part(plate(1, 0.6, 0.1), { slot: 'rock' }),
    });
    expect(refusal(sideways)).toContain('it would fit turned a quarter: its front is +Z');
  });

  it('a part away from its socket or too big; it may hang below and behind its origin', () => {
    const tail = (z: number, depth = 0.7) =>
      slab({
        id: 'test_tail',
        category: 'part',
        socket: 'rear',
        size: [0.2, 0.2, 0.7],
        slots: ['flesh'],
        build: ({ m }) => m.part(box([0.2, 0.2, depth]).translate([0, 0, z]), { slot: 'flesh' }),
      });
    expect(buildAsset(defineAsset(tail(-0.35))).problems).toEqual([]);
    expect(refusal(tail(-0.5))).toBe(
      'test_tail: it reaches from -0.85 u to -0.15 u on z: away from its origin, which sits on the socket',
    );
    expect(refusal(tail(-0.45, 0.9))).toBe(
      'test_tail: it reaches from -0.9 u to 0 u on z: outside its declared size 0.2 u × 0.2 u × 0.7 u',
    );
  });

  it('over the triangle budget and over the slots of its category', () => {
    const ball = (detail: number, detailed = false) =>
      slab({
        category: 'organism',
        size: [1, 1, 1],
        detailed,
        build: ({ m }) => m.part(icosphere(0.5, detail).translate([0, 0.5, 0]), { slot: 'rock' }),
      });
    expect(refusal(ball(3))).toBe("test_slab: 1280 triangles > 700, an organism's budget");
    expect(buildAsset(defineAsset(ball(3, true))).info.detailed).toBe(true);
    expect(refusal(ball(4, true))).toBe("test_slab: 5120 triangles > 5000, a detailed organism's budget");
    expect(budgetOf('organism', true)).toEqual({ triangles: 5_000, materials: 4 });
    const three = slab({
      slots: ['rock', 'rock_dark', 'algae'],
      build: ({ m }) => {
        for (const slot of ['rock', 'rock_dark', 'algae'] as const) m.part(tile(), { slot });
      },
    });
    expect(refusal(three)).toBe("test_slab: 3 material slots > 2, a terrain's budget");
  });

  it('a node with no parts, a part on an undeclared node, a socket outside the size, no parts', () => {
    expect(refusal(slab({ nodes: { lid: [0, 0.1, 0] } }))).toBe("test_slab: the node 'lid' has no parts");
    expect(refusal(slab({ build: ({ m }) => m.part(tile(), { slot: 'rock', node: 'lid' }) }))).toBe(
      "test_slab: a part names the node 'lid', which the spec does not declare",
    );
    expect(refusal(slab({ category: 'body', sockets: { top: [0, 0.5, 0] } }))).toBe(
      "test_slab: the socket 'top' at [0, 0.5, 0] is outside the declared size",
    );
    expect(refusal(slab({ build: () => {} }))).toBe('test_slab: build() added no parts');
  });

  it('with strict off it builds and lists the problems instead', () => {
    const built = buildAsset(defineAsset(slab({ size: [1, 0.5, 1] })), { strict: false });
    expect(built.problems).toHaveLength(1);
    expect(built.nodes).toHaveLength(1);
  });
});

describe('variants', () => {
  const rocks = defineAsset(
    slab({
      variants: ['a', 'b'],
      size: [1.1, 0.5, 1.1],
      build: ({ m, rng }) =>
        m.part(cylinder(0.5, 0.5, 0.5).jitter(rng.fork('wear'), [0.04, 0, 0.04]), { slot: 'rock' }),
    }),
  );

  it('each has its own stream; the first is the default; an unknown one is refused', () => {
    const [first, a, b] = [
      buildAsset(rocks),
      buildAsset(rocks, { variant: 'a' }),
      buildAsset(rocks, { variant: 'b' }),
    ];
    expect(first).toEqual(a);
    expect(b.info.variant).toBe('b');
    expect(b.nodes).not.toEqual(a.nodes);
    expect(() => buildAsset(rocks, { variant: 'c' })).toThrow("test_slab: it has no variant 'c' (a, b)");
  });
});

describe('the sample', () => {
  it('builds within its contract: its slots, its nodes on their pivots, its sockets', () => {
    const built = buildAsset(sample);
    expect(built.info.slots).toEqual(['membrane', 'core', 'shell', 'eye']);
    expect(built.nodes.map((n) => [n.name, n.pivot, n.meshes.map((x) => x.slot)])).toEqual([
      [null, [0, 0, 0], ['membrane', 'shell']],
      ['core', [0, 0.34, 0], ['core']],
      ['eyes', [0, 0.5, 0.36], ['eye']],
    ]);
    // 320 of the skin, 80 of the core, two eyes of 80, two spikes of 5 + 3.
    expect(built.info.stats).toMatchObject({ triangles: 576, materials: 4, draws: 4 });
    expect(built.info.stats.bounds.min[1]).toBe(0);
  });
});
