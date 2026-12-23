// Sockets (docs/systems/assets.md#sockets, ADR 0015): named points with a direction on a body, where parts
// grow. A part names its socket and is modelled in the creature's space for that socket's usual
// direction (a tail reaches to -Z); on a body whose socket leans, the socket's node turns the part with it.
import { type AssetCategory, BODY_SOCKETS } from '@eb/shared/rules/assets';
import type { AssetInfo } from './build';
import type { Quat } from './clips';
import { cross, dot, finite3, length, normalize, type Vec3 } from './kernel/vec';

/** A socket's node in the glb is `socket_<name>`: a body has both a node and a socket called `core`. */
export const SOCKET_PREFIX = 'socket_';

export type BodySocket = (typeof BODY_SOCKETS)[number];

export interface SocketPoint {
  /** In the body's space. */
  at: Vec3;
  /** Which way a part grows from it; a unit vector once defined. */
  dir: Vec3;
}
export type Sockets = Partial<Record<BodySocket, SocketPoint>>;
/** As a spec writes them: a bare point has its socket's usual direction. */
export type SocketsSpec = Partial<Record<BodySocket, Vec3 | SocketPoint>>;

/** Each socket's usual direction. The front is +Z and up is +Y, so the creature's left is +X. */
export const SOCKET_DIRECTION: Readonly<Record<BodySocket, Readonly<Vec3>>> = {
  top: [0, 1, 0],
  rear: [0, 0, -1],
  front: [0, 0, 1],
  left: [1, 0, 0],
  right: [-1, 0, 0],
  under: [0, -1, 0],
  skin: [0, 1, 0],
  core: [0, 1, 0],
};
/** Their parts wrap the body or sit in it: they do not grow outwards. */
const AROUND: readonly BodySocket[] = ['skin', 'core'];
/** The skin may hold several overlays; any other socket holds one part. */
const SHARED: BodySocket = 'skin';

/** A part is at most this much of its body's size on each axis (a shell is a little larger than its body). */
export const PART_ROOM = 1.1;
/** At least this share of a part's length along its socket's direction lies outwards of its origin. */
export const MIN_OUTWARD = 0.25;

const TOLERANCE = 1e-3;
const u = (units: number): string => `${Math.round(units * 1000) / 1000 || 0} u`;
const usual = (name: BodySocket): Vec3 => [...SOCKET_DIRECTION[name]] as Vec3;
const list = BODY_SOCKETS.join(', ');
const isSocket = (name: unknown): name is BodySocket => BODY_SOCKETS.includes(name as BodySocket);

/** The sockets with their directions, in the library's order (the bytes do not hang on how the spec was typed). */
export function checkSockets(
  category: AssetCategory,
  spec: SocketsSpec,
): { problems: string[]; sockets: Sockets } {
  const problems: string[] = [];
  const sockets: Sockets = {};
  const names = Object.keys(spec);
  if (names.length && category !== 'body')
    problems.push(`a ${category} has no sockets: only a body does, for parts to grow on`);
  for (const name of names)
    if (!isSocket(name)) problems.push(`'${name}' is not a socket of a body (${list})`);
  for (const name of BODY_SOCKETS) {
    const given = spec[name];
    if (given === undefined) continue;
    const { at, dir } = Array.isArray(given) ? { at: given, dir: usual(name) } : given;
    if (!finite3(at)) problems.push(`the socket '${name}' is not at a point [x, y, z]`);
    else if (!finite3(dir) || length(dir) < TOLERANCE)
      problems.push(`the socket '${name}' has no direction [x, y, z]`);
    else if (dot(normalize(dir), usual(name)) < TOLERANCE)
      problems.push(
        `the socket '${name}' points along [${dir.join(', ')}]: a quarter turn or more from its usual [${usual(name).join(', ')}]`,
      );
    else sockets[name] = { at: [at[0], at[1], at[2]], dir: normalize(dir).map((n) => n || 0) as Vec3 };
  }
  return { problems, sockets };
}

/** A part names the one socket it grows on; nothing else does. */
export function partSocketProblems(category: AssetCategory, socket: unknown): string[] {
  if (category !== 'part')
    return socket === undefined ? [] : [`a ${category} grows on no socket: only a part does`];
  if (socket === undefined) return [`a part names the socket it grows on (${list})`];
  return isSocket(socket) ? [] : [`'${String(socket)}' is not a socket of a body (${list})`];
}

/** The shortest turn from a socket's usual direction to `dir`: the rotation of its node. */
export function socketRotation(name: BodySocket, dir: Vec3): Quat {
  const from = usual(name);
  const [x, y, z] = cross(from, dir);
  const w = 1 + dot(from, dir);
  const l = Math.sqrt(x * x + y * y + z * z + w * w);
  // `|| 0`: no negative zeros, which JSON would not bring back.
  return [x / l || 0, y / l || 0, z / l || 0, w / l];
}

/** A part made the wrong way round: it reaches into the body instead of out of it. */
export function outwardProblems(socket: BodySocket, { min, max }: { min: Vec3; max: Vec3 }): string[] {
  if (AROUND.includes(socket)) return [];
  const dir = usual(socket);
  const k = dir.findIndex((n) => n !== 0) as 0 | 1 | 2;
  const outward = dir[k] > 0 ? max[k] : -min[k];
  if (outward >= (max[k] - min[k]) * MIN_OUTWARD) return [];
  const way = `${dir[k] > 0 ? '+' : '-'}${'xyz'[k]}`;
  return [
    `it reaches only ${u(Math.max(0, outward))} out of the socket '${socket}' (${way}): it grows into the body`,
  ];
}

/** What keeps these parts from growing on this body together, one sentence each; empty when they fit. */
export function fitProblems(body: AssetInfo, parts: readonly AssetInfo[]): string[] {
  if (body.category !== 'body') return [`${body.id}: a ${body.category} is no body for parts`];
  const problems: string[] = [];
  const taken = new Map<BodySocket, string>();
  for (const { id, category, socket, stats } of parts) {
    if (category !== 'part' || !socket) {
      problems.push(`${id}: a ${category} does not grow on a body`);
      continue;
    }
    if (!body.sockets[socket]) {
      const has = Object.keys(body.sockets).join(', ') || 'none';
      problems.push(`${id}: ${body.id} has no socket '${socket}' (${has})`);
      continue;
    }
    const holder = taken.get(socket);
    if (holder !== undefined && socket !== SHARED)
      problems.push(`${id}: the socket '${socket}' already holds ${holder}`);
    taken.set(socket, id);
    for (const k of [0, 1, 2] as const) {
      const extent = stats.bounds.max[k] - stats.bounds.min[k];
      const room = body.size[k] * PART_ROOM;
      if (extent > room + TOLERANCE)
        problems.push(
          `${id}: it is ${u(extent)} on ${'xyz'[k]}, more than the ${u(room)} ${body.id} has room for`,
        );
    }
  }
  return problems;
}
