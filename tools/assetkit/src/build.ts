// Building an asset from its spec (docs/systems/assets.md#the-checks): `build` adds parts, each on a
// slot and, when it moves, on a declared node; the parts get flat normals and merge to one mesh per slot
// per node. The result is checked against the spec's contract and the category's budget, and refused
// with one sentence per problem. Clips and motion are baked into the animations the glb carries.
import { Rng } from '@eb/shared';
import {
  ASSET_BUDGET,
  type AssetBudget,
  type AssetCategory,
  MATERIAL_SLOTS,
  type MaterialSlot,
  REWORK_BUDGET,
} from '@eb/shared/rules/assets';
import { type BakedAnimation, bakeClips } from './clips';
import { type Mesh, toMesh } from './kernel/mesh';
import type { PolyMesh } from './kernel/poly';
import type { Vec3 } from './kernel/vec';
import { bakeMotion, type Motion } from './motion';
import { type BodySocket, outwardProblems, type Sockets } from './sockets';
import { type Asset, type PartOptions, type Parts, ROOT_NODE } from './spec';

interface Part {
  mesh: Mesh;
  slot: MaterialSlot;
  /** null: the root. */
  node: string | null;
}

/** Collects the parts; a slot outside the library is refused at once, the rest is checked after. */
class Builder implements Parts {
  readonly parts: Part[] = [];

  part(poly: PolyMesh, options: PartOptions): this {
    if (!MATERIAL_SLOTS.includes(options.slot))
      throw new Error(`'${String(options.slot)}' is not a material slot of the library`);
    if (poly.faces.length === 0) throw new Error(`a part on '${options.slot}' has no faces`);
    this.parts.push({ mesh: toMesh(poly), slot: options.slot, node: options.node ?? null });
    return this;
  }
}

export interface AssetStats {
  triangles: number;
  vertices: number;
  /** Slots used. */
  materials: number;
  /** Primitives: one per slot per node. */
  draws: number;
  /** At rest, in world units, to four decimals. */
  bounds: { min: Vec3; max: Vec3 };
}

/** What the glb says of itself (its root's extras, under `eb`). */
export interface AssetInfo {
  id: string;
  category: AssetCategory;
  /** Which variant this is; absent when the asset has none. */
  variant?: string;
  size: Vec3;
  slots: MaterialSlot[];
  nodes: Record<string, Vec3>;
  sockets: Sockets;
  /** Only on a part: the socket it grows on. */
  socket?: BodySocket;
  /** The clips' names, in the spec's order. */
  clips: string[];
  /** Node (or `root`) → its motion. */
  motion: Record<string, Motion>;
  /** Only on the detailed version (a rework): it is held to `REWORK_BUDGET`. */
  detailed?: true;
  stats: AssetStats;
}

export interface BuiltNode {
  /** null: the root. */
  name: string | null;
  /** Where a moving node turns from; its meshes are relative to it. The root's is the origin. */
  pivot: Vec3;
  /** One merged mesh per slot, in the library's order. */
  meshes: { slot: MaterialSlot; mesh: Mesh }[];
}

export interface BuiltAsset {
  info: AssetInfo;
  /** The root first (when parts sit on it), then the declared nodes in the spec's order. */
  nodes: BuiltNode[];
  /** The clips (0 to 1 s, stretched by the client), then each motion (`motion/<node>`, one period). */
  animations: BakedAnimation[];
  /** Empty unless the build was asked not to be strict. */
  problems: string[];
}

/** A build the contract or the budget refuses. */
export class AssetBuildError extends Error {
  readonly problems: string[];

  constructor(id: string, problems: string[]) {
    super(`${id}: ${problems.join('; ')}`);
    this.name = 'AssetBuildError';
    this.problems = problems;
  }
}

/** A category's budget: the simple stage's, or the detailed version's triangles (its slots stay). */
export function budgetOf(category: AssetCategory, detailed = false): AssetBudget {
  const simple = ASSET_BUDGET[category];
  return detailed ? { triangles: REWORK_BUDGET[category].triangles, materials: simple.materials } : simple;
}

function mergeMeshes(meshes: Mesh[], pivot: Vec3): Mesh {
  const positions = new Float32Array(meshes.reduce((n, m) => n + m.positions.length, 0));
  const normals = new Float32Array(positions.length);
  const indices = new Uint32Array(meshes.reduce((n, m) => n + m.indices.length, 0));
  let v = 0;
  let k = 0;
  for (const m of meshes) {
    for (let i = 0; i < m.positions.length; i++)
      positions[v + i] = (m.positions[i] as number) - (pivot[i % 3] as number);
    normals.set(m.normals, v);
    for (let i = 0; i < m.indices.length; i++) indices[k + i] = (m.indices[i] as number) + v / 3;
    v += m.positions.length;
    k += m.indices.length;
  }
  return { positions, normals, indices };
}

/** Float32 positions read back as doubles carry noise past the seventh digit: keep four decimals. */
const fourDecimals = (v: Vec3): Vec3 => v.map((n) => Math.round(n * 1e4) / 1e4 || 0) as Vec3;
const u = (units: number): string => `${Math.round(units * 1000) / 1000 || 0} u`;
const TOLERANCE = 1e-3;
/** A model fills at least this much of its declared size on every axis, or the size is wrong. */
export const MIN_FILL = 0.5;
const AXES = ['wide', 'tall', 'deep'] as const;
const an = (word: string): string => (/^[aeiou]/.test(word) ? `an ${word}` : `a ${word}`);

function budgetProblems(asset: Asset, stats: AssetStats): string[] {
  const problems: string[] = [];
  const budget = budgetOf(asset.category, asset.detailed);
  const whose = `${an(`${asset.detailed ? 'detailed ' : ''}${asset.category}`)}'s budget`;
  if (stats.triangles > budget.triangles)
    problems.push(`${stats.triangles} triangles > ${budget.triangles}, ${whose}`);
  if (stats.materials > budget.materials)
    problems.push(`${stats.materials} material slots > ${budget.materials}, ${whose}`);
  return problems;
}

function nameProblems(asset: Asset, used: readonly Part[]): string[] {
  const problems: string[] = [];
  const slots = new Set(used.map((part) => part.slot));
  for (const slot of slots)
    if (!asset.slots.includes(slot))
      problems.push(
        `a part is on the slot '${slot}', which the spec does not declare (${asset.slots.join(', ')})`,
      );
  for (const slot of asset.slots)
    if (!slots.has(slot)) problems.push(`it declares the slot '${slot}' but no part is on it`);

  const nodes = new Set(used.flatMap((part) => (part.node === null ? [] : [part.node])));
  for (const node of nodes)
    if (!Object.hasOwn(asset.nodes, node))
      problems.push(`a part names the node '${node}', which the spec does not declare`);
  for (const node of Object.keys(asset.nodes))
    if (!nodes.has(node)) problems.push(`the node '${node}' has no parts`);
  return problems;
}

/** The declared box: centred on the origin, standing on the floor; a part's is only an extent. */
function sizeProblems(asset: Asset, { min, max }: AssetStats['bounds']): string[] {
  const problems: string[] = [];
  const { size } = asset;
  const declaredSize = size.map(u).join(' × ');
  const onSocket = asset.category === 'part';
  const hi: Vec3 = [size[0] / 2, size[1], size[2] / 2];
  const lo: Vec3 = [-hi[0], 0, -hi[2]];
  const extent = max.map((v, k) => v - (min[k] as number)) as Vec3;
  for (const k of [0, 1, 2] as const) {
    const outside = onSocket
      ? extent[k] > size[k] + TOLERANCE
      : min[k] < lo[k] - TOLERANCE || max[k] > hi[k] + TOLERANCE;
    if (outside)
      problems.push(
        `it reaches from ${u(min[k])} to ${u(max[k])} on ${'xyz'[k]}: outside its declared size ${declaredSize}`,
      );
    else if (extent[k] < size[k] * MIN_FILL)
      problems.push(
        `it is ${u(extent[k])} ${AXES[k]}, less than half its declared ${u(size[k])}: the declared size is wrong`,
      );
    if (onSocket && (min[k] > TOLERANCE || max[k] < -TOLERANCE))
      problems.push(
        `it reaches from ${u(min[k])} to ${u(max[k])} on ${'xyz'[k]}: away from its origin, which sits on the socket`,
      );
  }
  // A model made facing +X fits once turned: say so, the front is +Z.
  const fits = (length: number, k: 0 | 2) => length <= size[k] + TOLERANCE;
  if (!(fits(extent[0], 0) && fits(extent[2], 2)) && fits(extent[0], 2) && fits(extent[2], 0))
    problems.push('it would fit turned a quarter: its front is +Z');
  if (!onSocket && min[1] > TOLERANCE)
    problems.push(`its lowest point is at y = ${u(min[1])}: it floats; the origin is on the floor`);

  if (asset.socket) problems.push(...outwardProblems(asset.socket, { min, max }));
  for (const [name, { at }] of Object.entries(asset.sockets))
    if (at.some((v, k) => v < (lo[k] as number) - TOLERANCE || v > (hi[k] as number) + TOLERANCE))
      problems.push(`the socket '${name}' at [${at.join(', ')}] is outside the declared size`);
  return problems;
}

export interface BuildOptions {
  /** Which of the spec's variants (default: the first). */
  variant?: string;
  /** false: return the problems with the build instead of throwing (to draw a sheet of what is wrong). */
  strict?: boolean;
}

function variantOf(asset: Asset, wanted: string | undefined): string | null {
  if (wanted === undefined) return asset.variants[0] ?? null;
  if (!asset.variants.includes(wanted))
    throw new AssetBuildError(asset.id, [
      `it has no variant '${wanted}' (${asset.variants.join(', ') || 'it declares none'})`,
    ]);
  return wanted;
}

function measure(parts: readonly Part[], nodes: readonly BuiltNode[]): AssetStats {
  const min: Vec3 = [Infinity, Infinity, Infinity];
  const max: Vec3 = [-Infinity, -Infinity, -Infinity];
  let triangles = 0;
  let vertices = 0;
  for (const { mesh } of parts) {
    triangles += mesh.indices.length / 3;
    vertices += mesh.positions.length / 3;
    for (let i = 0; i < mesh.positions.length; i++) {
      const v = mesh.positions[i] as number;
      min[i % 3] = Math.min(min[i % 3] as number, v);
      max[i % 3] = Math.max(max[i % 3] as number, v);
    }
  }
  return {
    triangles,
    vertices,
    materials: new Set(parts.map((part) => part.slot)).size,
    draws: nodes.reduce((n, node) => n + node.meshes.length, 0),
    bounds: { min: fourDecimals(min), max: fourDecimals(max) },
  };
}

/** Builds the asset. Throws an `AssetBuildError` when it breaks its contract or budget, unless `strict` is false. */
export function buildAsset(asset: Asset, options: BuildOptions = {}): BuiltAsset {
  const variant = variantOf(asset, options.variant);
  const m = new Builder();
  asset.build({ m, rng: new Rng(`asset/${asset.id}${variant === null ? '' : `/${variant}`}`), variant });
  const { parts } = m;
  if (parts.length === 0) throw new AssetBuildError(asset.id, ['build() added no parts']);

  const places: { name: string | null; pivot: Vec3 }[] = [
    { name: null, pivot: [0, 0, 0] },
    ...Object.entries(asset.nodes).map(([name, pivot]) => ({ name, pivot })),
  ];
  const nodes: BuiltNode[] = places
    .map(({ name, pivot }) => ({
      name,
      pivot,
      meshes: MATERIAL_SLOTS.flatMap((slot) => {
        const list = parts.filter((part) => part.node === name && part.slot === slot);
        return list.length
          ? [
              {
                slot,
                mesh: mergeMeshes(
                  list.map((part) => part.mesh),
                  pivot,
                ),
              },
            ]
          : [];
      }),
    }))
    .filter((node) => node.meshes.length > 0);

  const used = new Set(parts.map((part) => part.slot));
  const info: AssetInfo = {
    id: asset.id,
    category: asset.category,
    ...(variant !== null && { variant }),
    size: asset.size,
    slots: MATERIAL_SLOTS.filter((slot) => used.has(slot)),
    nodes: asset.nodes,
    sockets: asset.sockets,
    ...(asset.socket && { socket: asset.socket }),
    clips: Object.keys(asset.clips),
    motion: asset.motion,
    ...(asset.detailed && { detailed: true as const }),
    stats: measure(parts, nodes),
  };
  const problems = [
    ...budgetProblems(asset, info.stats),
    ...nameProblems(asset, parts),
    ...sizeProblems(asset, info.stats.bounds),
  ];
  if (problems.length > 0 && options.strict !== false) throw new AssetBuildError(asset.id, problems);
  const pivots: Record<string, Vec3> = { [ROOT_NODE]: [0, 0, 0], ...asset.nodes };
  const animations = [
    ...bakeClips(pivots, asset.clips),
    ...Object.entries(asset.motion).map(([node, motion]) => bakeMotion(node, pivots[node] as Vec3, motion)),
  ];
  return { info, nodes, animations, problems };
}
