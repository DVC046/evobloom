// The in-house asset kit (docs/systems/assets.md, ADR 0005). It is isomorphic: no `fs`, no `path`; I/O
// belongs to tools/pipeline. The kernel makes simple low-poly shapes, `defineAsset` writes the contract
// as data, `buildAsset` builds and checks it, `toGlb` writes deterministic bytes. Clips and motion come
// with card M0.B2.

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
export { type ReadAsset, type ReadNode, readGlb, toGlb } from './glb';
export * from './kernel';
export {
  type Asset,
  type AssetSpec,
  AssetSpecError,
  type BodySocket,
  type BuildContext,
  defineAsset,
  type PartOptions,
  type Parts,
  ROOT_NODE,
  SOCKET_PREFIX,
  type Sockets,
} from './spec';
