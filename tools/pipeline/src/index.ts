// The asset pipeline (docs/systems/assets.md#the-pipeline): Node only. `pnpm assets` builds every spec to
// `.build/assets` with `manifest.json`; `pnpm asset <id>` draws a review sheet; the Vite plugin serves and
// ships them. The manifest's types and helpers are browser-safe (`@eb/pipeline/manifest`).
export { type BuildOptions, type BuildReport, buildAssets, buildVariants } from './build';
export { type AssetSource, discoverAssets, findScene, loadAsset, loadScene } from './discover';
export { decodePng, diffImages, encodePng, Image, type Rgb } from './image';
export { loadSheetLooks, type SheetLooks } from './looks';
export * from './manifest';
export { type PipelinePaths, pipelinePaths, REPO } from './paths';
export { VIEWS, type ViewName, type ViewSpec } from './raster';
export { drawSceneSheet, drawSheet, type SheetData } from './sheet';
export { renderState, STATE_TIMES } from './states';
export { renderView } from './view';
