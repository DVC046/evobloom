// The in-house asset kit (docs/systems/assets.md, ADR 0005). It is isomorphic: no `fs`, no `path`; I/O
// belongs to tools/pipeline. The kernel makes simple low-poly shapes, `defineAsset` writes the contract
// as data (its clips and motion too), `buildAsset` builds and checks it, `toGlb` writes deterministic bytes.

export {
  ASSET_BUDGET,
  ASSET_CATEGORIES,
  ASSET_CONTRACT,
  type AssetBudget,
  type AssetCategory,
  BODY_SOCKETS,
  MATERIAL_SLOTS,
  type MaterialSlot,
  MOTION_KINDS,
  type MotionKind,
  REWORK_BUDGET,
} from '@eb/shared/rules/assets';
export {
  AssetBuildError,
  type AssetInfo,
  type AssetStats,
  type BuildOptions,
  type BuiltAsset,
  type BuiltNode,
  budgetOf,
  buildAsset,
  MIN_FILL,
} from './build';
export {
  type BakedAnimation,
  type Channel,
  type ChannelPath,
  type ClipSpec,
  EASINGS,
  type Easing,
  type Key,
  type Quat,
} from './clips';
export { type ReadAsset, type ReadNode, readGlb, toGlb } from './glb';
export * from './kernel';
export type { Motion, MotionSpec } from './motion';
export {
  type BodySocket,
  fitProblems,
  MIN_OUTWARD,
  PART_ROOM,
  SOCKET_DIRECTION,
  SOCKET_PREFIX,
  type SocketPoint,
  type Sockets,
  type SocketsSpec,
} from './sockets';
export {
  type Asset,
  type AssetSpec,
  AssetSpecError,
  type BuildContext,
  defineAsset,
  type PartOptions,
  type Parts,
  ROOT_NODE,
} from './spec';
