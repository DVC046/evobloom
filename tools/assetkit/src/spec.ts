// An asset spec (docs/systems/assets.md#the-spec): the contract as data (id, category, size, slots,
// nodes, sockets, clips, motion, variants) and a `build` that adds parts from the kernel, each on a slot. `defineAsset`
// checks the data at once and refuses a wrong spec with a sentence that names what is wrong; what the
// build makes is checked against it by `buildAsset`. Clips and motion: clips.ts, motion.ts.
import type { Rng } from '@eb/shared';
import {
  ASSET_CATEGORIES,
  type AssetCategory,
  BODY_SOCKETS,
  MATERIAL_SLOTS,
  type MaterialSlot,
} from '@eb/shared/rules/assets';
import { type ClipSpec, checkClips, clipChannels } from './clips';
import type { PolyMesh } from './kernel/poly';
import type { Vec3 } from './kernel/vec';
import { checkMotion, type Motion, type MotionSpec, motionPath } from './motion';

/** Every model's top node: what has no node of its own sits on it, and moves only with the whole. */
export const ROOT_NODE = 'root';
/** A socket's node in the glb is `socket_<name>`: a body has both a node and a socket called `core`. */
export const SOCKET_PREFIX = 'socket_';

export type BodySocket = (typeof BODY_SOCKETS)[number];
export type Sockets = Partial<Record<BodySocket, Vec3>>;

export interface PartOptions {
  /** The material slot from the library: never a colour, never a shader. */
  slot: MaterialSlot;
  /** The declared node it moves with (default: the root). */
  node?: string;
}

/** What `build` adds parts to. */
export interface Parts {
  part(poly: PolyMesh, options: PartOptions): Parts;
}

export interface BuildContext {
  m: Parts;
  /** The asset's own stream (`asset/<id>`, a variant's `asset/<id>/<variant>`): fork it per feature. */
  rng: Rng;
  /** Which variant to build; null when the spec declares none. */
  variant: string | null;
}

export interface AssetSpec {
  /** snake_case; the id the game loads it by. Never renamed once published. */
  id: string;
  category: AssetCategory;
  /**
   * [width (x), height (y), depth (z)] in world units: the box the model fills, centred on the origin
   * with its bottom on the floor. A `part` is placed by its socket instead: only its extent counts.
   */
  size: Vec3;
  /** The slots it uses, every one of them and no other. */
  slots: readonly MaterialSlot[];
  /** Moving parts: node name → its pivot (the joint it turns from), in the asset's space. `root` is implied. */
  nodes?: Record<string, Vec3>;
  /** Only on a body: where parts grow (`BODY_SOCKETS`), in the asset's space. */
  sockets?: Sockets;
  /**
   * Named clips, keyframes on the nodes (`root`: the whole), of normalized length: the names are the
   * contract's (the asset's Compendium entry).
   */
  clips?: Record<string, ClipSpec>;
  /** Nodes that move on their own, for ever: node (or `root`) → spin, pulse, bob, slide or sway. */
  motion?: Record<string, MotionSpec>;
  /** Looks of one asset on one contract (`a`, `b`, `c`): each is built on its own. */
  variants?: readonly string[];
  /** The detailed version (a rework): held to `REWORK_BUDGET` instead of `ASSET_BUDGET`. */
  detailed?: boolean;
  /** Adds the parts. */
  build: (ctx: BuildContext) => void;
}

/** A spec that passed its checks, its defaults filled in. */
export type Asset = Omit<Required<AssetSpec>, 'motion'> & { motion: Record<string, Motion> };

/** A spec the contract refuses. */
export class AssetSpecError extends Error {
  constructor(id: string, problems: string[]) {
    super(`${id}: ${problems.join('; ')}`);
    this.name = 'AssetSpecError';
  }
}

const SNAKE_CASE = /^[a-z][a-z0-9_]*$/;
const finite3 = (v: unknown): v is Vec3 =>
  Array.isArray(v) && v.length === 3 && v.every((n) => typeof n === 'number' && Number.isFinite(n));
const copy3 = (v: Vec3): Vec3 => [v[0], v[1], v[2]];
const firstRepeated = <T>(list: readonly T[]): T | undefined => list.find((v, i) => list.indexOf(v) !== i);

function nodeProblems(nodes: Record<string, Vec3>): string[] {
  const problems: string[] = [];
  for (const [name, at] of Object.entries(nodes)) {
    if (name === ROOT_NODE) problems.push(`the node '${ROOT_NODE}' is always there: leave it out`);
    else if (!SNAKE_CASE.test(name)) problems.push(`the node '${name}' is not a snake_case name`);
    else if (name.startsWith(SOCKET_PREFIX))
      problems.push(`the node '${name}' is named like a socket ('${SOCKET_PREFIX}…')`);
    if (!finite3(at)) problems.push(`the node '${name}' is not at a point [x, y, z]`);
  }
  return problems;
}

function socketProblems(category: AssetCategory, sockets: Sockets): string[] {
  const problems: string[] = [];
  const entries = Object.entries(sockets);
  if (entries.length && category !== 'body')
    problems.push(`a ${category} has no sockets: only a body does, for parts to grow on`);
  for (const [name, at] of entries) {
    if (!BODY_SOCKETS.includes(name as BodySocket))
      problems.push(`'${name}' is not a socket of a body (${BODY_SOCKETS.join(', ')})`);
    if (!finite3(at)) problems.push(`the socket '${name}' is not at a point [x, y, z]`);
  }
  return problems;
}

/** The motions with their defaults; one that shares a channel with a clip is refused (they would fight). */
function motionsOf(
  nodes: Record<string, Vec3>,
  clips: Record<string, ClipSpec>,
  declared: Record<string, MotionSpec>,
): { problems: string[]; motion: Record<string, Motion> } {
  const problems: string[] = [];
  const motion: Record<string, Motion> = {};
  const moved = clipChannels(clips);
  for (const [node, spec] of Object.entries(declared)) {
    if (!Object.hasOwn(nodes, node)) problems.push(`the motion of '${node}' moves no declared node`);
    const checked = checkMotion(node, spec);
    problems.push(...checked.problems);
    if (!checked.motion) continue;
    motion[node] = checked.motion;
    const path = motionPath(checked.motion.kind);
    if (moved.has(`${node}.${path}`))
      problems.push(
        `'${node}' has the motion ${checked.motion.kind} and a clip moves its ${path}: they would fight`,
      );
  }
  return { problems, motion };
}

export function defineAsset(spec: AssetSpec): Asset {
  const id = typeof spec.id === 'string' && spec.id ? spec.id : '(no id)';
  const problems: string[] = [];
  if (!SNAKE_CASE.test(spec.id ?? '')) problems.push(`the id '${String(spec.id)}' is not snake_case`);
  const known = ASSET_CATEGORIES.includes(spec.category);
  if (!known) problems.push(`'${String(spec.category)}' is not a category (${ASSET_CATEGORIES.join(', ')})`);
  if (!finite3(spec.size) || spec.size.some((n) => n <= 0))
    problems.push('its size is not three positive numbers in world units: [width, height, depth]');

  const slots = Array.isArray(spec.slots) ? (spec.slots as readonly MaterialSlot[]) : [];
  if (slots.length === 0) problems.push('it declares no material slots');
  for (const slot of slots)
    if (!MATERIAL_SLOTS.includes(slot))
      problems.push(`'${String(slot)}' is not a material slot of the library`);
  const slotTwice = firstRepeated(slots);
  if (slotTwice !== undefined) problems.push(`it declares the slot '${slotTwice}' twice`);

  const nodes = spec.nodes ?? {};
  const sockets = spec.sockets ?? {};
  problems.push(...nodeProblems(nodes));
  if (known) problems.push(...socketProblems(spec.category, sockets));

  const clips = spec.clips ?? {};
  const everyNode: Record<string, Vec3> = { [ROOT_NODE]: [0, 0, 0], ...nodes };
  for (const name of Object.keys(clips))
    if (!SNAKE_CASE.test(name)) problems.push(`the clip '${name}' is not a snake_case name`);
  const clipProblems = checkClips(everyNode, clips);
  problems.push(...clipProblems);
  // Broken keys say nothing of the channels they move: the motions are held against sound clips only.
  const moving = motionsOf(everyNode, clipProblems.length ? {} : clips, spec.motion ?? {});
  problems.push(...moving.problems);

  const variants = spec.variants ?? [];
  for (const variant of variants)
    if (!SNAKE_CASE.test(variant)) problems.push(`the variant '${variant}' is not a snake_case name`);
  const variantTwice = firstRepeated(variants);
  if (variantTwice !== undefined) problems.push(`it declares the variant '${variantTwice}' twice`);
  if (typeof spec.build !== 'function') problems.push('the spec has no build()');

  if (problems.length) throw new AssetSpecError(id, problems);
  return {
    id: spec.id,
    category: spec.category,
    size: copy3(spec.size),
    slots: MATERIAL_SLOTS.filter((slot) => slots.includes(slot)),
    nodes: Object.fromEntries(Object.entries(nodes).map(([name, at]) => [name, copy3(at)])),
    // In the library's order, so the bytes do not hang on how the spec was typed.
    sockets: Object.fromEntries(
      BODY_SOCKETS.flatMap((name) => {
        const at = sockets[name];
        return at ? [[name, copy3(at)]] : [];
      }),
    ),
    clips,
    motion: moving.motion,
    variants: [...variants],
    detailed: spec.detailed === true,
    build: spec.build,
  };
}
