import { describe, expect, it } from 'vitest';
import { type BuiltAsset, buildAsset } from './build';
import { readGlb, toGlb } from './glb';
import { box, cone } from './kernel/primitives';
import { icosphere } from './kernel/spheres';
import type { Vec3 } from './kernel/vec';
import { type BodySocket, fitProblems, SOCKET_DIRECTION, socketRotation } from './sockets';
import { type AssetSpec, defineAsset } from './spec';

const bodySpec = (sockets: AssetSpec['sockets']): AssetSpec => ({
  id: 'test_body',
  category: 'body',
  size: [1, 1, 1],
  slots: ['membrane'],
  sockets,
  build: ({ m }) => m.part(icosphere(0.5).translate([0, 0.5, 0]), { slot: 'membrane' }),
});
const body = buildAsset(
  defineAsset(
    bodySpec({ skin: [0, 0, 0], rear: { at: [0, 0.4, -0.45], dir: [0, 3, -4] }, top: [0, 0.95, 0] }),
  ),
);
/** A tail that reaches from the socket to -Z. */
const tail = (over: Partial<AssetSpec> = {}, z = -0.35, depth = 0.7) =>
  defineAsset({
    id: 'test_tail',
    category: 'part',
    socket: 'rear',
    size: [0.2, 0.2, depth],
    slots: ['flesh'],
    build: ({ m }) => m.part(box([0.2, 0.2, depth]).translate([0, 0, z]), { slot: 'flesh' }),
    ...over,
  });
const spike = (over: Partial<AssetSpec> = {}) =>
  defineAsset({
    id: 'test_spike',
    category: 'part',
    socket: 'top',
    size: [0.2, 0.3, 0.2],
    slots: ['shell'],
    build: ({ m }) => m.part(cone(0.1, 0.3, 6), { slot: 'shell' }),
    ...over,
  });
const problemsOf = (...parts: BuiltAsset[]) =>
  fitProblems(
    body.info,
    parts.map((part) => part.info),
  );

/** Rotates p by the unit quaternion q = [x, y, z, w]. */
const turn = (p: Readonly<Vec3>, [x, y, z, w]: readonly number[]): Vec3 => {
  const [qx, qy, qz, qw] = [x, y, z, w] as [number, number, number, number];
  const t: Vec3 = [2 * (qy * p[2] - qz * p[1]), 2 * (qz * p[0] - qx * p[2]), 2 * (qx * p[1] - qy * p[0])];
  return [
    p[0] + qw * t[0] + qy * t[2] - qz * t[1],
    p[1] + qw * t[1] + qz * t[0] - qx * t[2],
    p[2] + qw * t[2] + qx * t[1] - qy * t[0],
  ];
};

describe('the spec', () => {
  it.each<[string, () => unknown, string]>([
    [
      'a part without a socket',
      () => tail({ socket: undefined }),
      'a part names the socket it grows on (top, rear',
    ],
    [
      'a part on no known socket',
      () => tail({ socket: 'hand' as BodySocket }),
      "'hand' is not a socket of a body",
    ],
    [
      'a body on a socket',
      () => defineAsset({ ...bodySpec({}), socket: 'top' }),
      'a body grows on no socket: only a part does',
    ],
    [
      'a socket without a direction',
      () => defineAsset(bodySpec({ top: { at: [0, 1, 0], dir: [0, 0, 0] } })),
      "the socket 'top' has no direction",
    ],
    [
      'a rear that points forward',
      () => defineAsset(bodySpec({ rear: { at: [0, 0.5, 0], dir: [0, 0, 1] } })),
      "the socket 'rear' points along [0, 0, 1]: a quarter turn or more from its usual [0, 0, -1]",
    ],
  ])('refuses %s', (_, define, message) => {
    expect(define).toThrow(message);
  });

  it('gives a bare point its usual direction, and makes a given one a unit', () => {
    expect(body.info.sockets).toEqual({
      top: { at: [0, 0.95, 0], dir: [0, 1, 0] },
      rear: { at: [0, 0.4, -0.45], dir: [0, 0.6, -0.8] },
      skin: { at: [0, 0, 0], dir: [0, 1, 0] },
    });
  });
});

describe('a part on a body', () => {
  it('two parts on their sockets fit', () => {
    expect(problemsOf(buildAsset(tail()), buildAsset(spike()))).toEqual([]);
  });

  it('refuses a missing socket', () => {
    const inside = buildAsset(spike({ socket: 'core' }));
    expect(problemsOf(inside)).toEqual(["test_spike: test_body has no socket 'core' (top, rear, skin)"]);
  });

  it('refuses an oversized part', () => {
    expect(problemsOf(buildAsset(tail({}, -0.6, 1.2)))).toEqual([
      'test_tail: it is 1.2 u on z, more than the 1.1 u test_body has room for',
    ]);
  });

  it('refuses a second part on a socket, but lets overlays share the skin', () => {
    expect(problemsOf(buildAsset(tail()), buildAsset(tail({ id: 'test_fin' })))).toEqual([
      "test_fin: the socket 'rear' already holds test_tail",
    ]);
    const skin = (id: string) => buildAsset(spike({ id, socket: 'skin' }));
    expect(problemsOf(skin('test_a'), skin('test_b'))).toEqual([]);
  });

  it('refuses what is no part, and a body that is none', () => {
    expect(problemsOf(body)).toEqual(['test_body: a body does not grow on a body']);
    expect(fitProblems(buildAsset(tail()).info, [])).toEqual(['test_tail: a part is no body for parts']);
  });

  it('refuses a part modelled the wrong way round when it is built', () => {
    expect(() => buildAsset(tail({}, 0.3))).toThrow(
      "it reaches only 0.05 u out of the socket 'rear' (-z): it grows into the body",
    );
  });
});

describe('the exported nodes', () => {
  it('read back with their transforms', async () => {
    const { sockets } = await readGlb(await toGlb(body));
    expect(Object.keys(sockets)).toEqual(['top', 'rear', 'skin']);
    expect(sockets.top).toEqual({ at: [0, 0.95, 0], rotation: [0, 0, 0, 1] });
    expect(sockets.rear?.at).toEqual([0, 0.4, -0.45]);
    const turned = turn(SOCKET_DIRECTION.rear, sockets.rear?.rotation ?? []);
    for (const [k, n] of [0, 0.6, -0.8].entries()) expect(turned[k]).toBeCloseTo(n, 6);
  });

  it('a part says its socket in its glb', async () => {
    expect((await readGlb(await toGlb(buildAsset(tail())))).info.socket).toBe('rear');
  });

  it('each usual direction turns nothing', () => {
    for (const [name, dir] of Object.entries(SOCKET_DIRECTION)) {
      expect(socketRotation(name as BodySocket, [...dir] as Vec3)).toEqual([0, 0, 0, 1]);
    }
  });
});
