// The pipeline's commands (docs/systems/assets.md#the-pipeline):
//   pnpm assets [--force]                    every asset to .build/assets and manifest.json
//   pnpm asset <id> [--variant <name>] [--view <name>] [--baseline] [--diff]   one sheet in .build/sheets
//   pnpm asset <scene> [the same]            a scene of assets/scenes: several assets placed together
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { type Asset, buildAsset, toGlb } from '@eb/assetkit';
import { buildAssets, shortHash } from './build';
import { discoverAssets, findScene, loadAsset, loadScene } from './discover';
import { decodePng, diffImages, encodePng, type Image } from './image';
import { loadSheetLooks } from './looks';
import { pipelinePaths, REPO } from './paths';
import { VIEWS, type ViewName } from './raster';
import { drawSceneSheet, drawSheet } from './sheet';
import { renderView } from './view';

const paths = pipelinePaths();
const show = (file: string) => relative(REPO, file).replaceAll('\\', '/');
const VIEW_NAMES = [...Object.keys(VIEWS), 'wire'];
const USAGE = `pnpm assets [--force] · pnpm asset <id> [--variant <name>] [--view ${VIEW_NAMES.join('|')}] [--baseline] [--diff]`;

function fail(message: string): never {
  console.error(`✖ ${message}`);
  process.exit(1);
}

async function assets(force: boolean) {
  const started = performance.now();
  const report = await buildAssets(paths, { force });
  const ms = Math.round(performance.now() - started);
  for (const { id, error } of report.failed) console.error(`✖ ${id}: ${error}`);
  const counts = `${report.built.length} built, ${report.skipped.length} unchanged, ${report.removed.length} removed`;
  const line = `assets: ${counts} → ${show(paths.out)} (${ms} ms)`;
  if (report.failed.length) fail(`${line}; ${report.failed.length} failed`);
  console.log(`✔ ${line}`);
}

/** A spec by id, or a scene; the kit's own sample answers to `kit_sample`, so the pipeline can be tried on it. */
async function findAsset(id: string): Promise<{ asset: Asset; scene: boolean }> {
  const source = discoverAssets(paths.assets).sources.find((s) => s.id === id);
  if (source) return { asset: await loadAsset(source), scene: false };
  const scene = findScene(paths.assets, id);
  if (scene) return { asset: await loadScene(scene, id), scene: true };
  if (id === 'kit_sample') {
    const file = pathToFileURL(join(REPO, 'tools', 'assetkit', 'src', 'sample.ts')).href;
    return { asset: ((await import(file)) as { sample: Asset }).sample, scene: false };
  }
  return fail(`no asset '${id}': assets/<category>/${id}/asset.ts is not there, nor assets/scenes/${id}.ts`);
}

interface SheetArgs {
  variant?: string | undefined;
  view?: string | undefined;
  baseline?: boolean | undefined;
  diff?: boolean | undefined;
}

async function sheet(id: string, { variant, view, baseline: keep, diff }: SheetArgs) {
  if (view !== undefined && !VIEW_NAMES.includes(view)) fail(`--view takes one of ${VIEW_NAMES.join(', ')}`);
  const { asset, scene } = await findAsset(id);
  const built = buildAsset(asset, { strict: false, ...(variant !== undefined && { variant }) });
  const looks = await loadSheetLooks();
  let img: Image;
  if (view) {
    const spec = view === 'wire' ? VIEWS.game : VIEWS[view as ViewName];
    img = renderView(built, spec, 960, looks, view === 'wire' ? 'wire' : 'solid');
  } else if (scene) img = drawSceneSheet(built, looks);
  else {
    // A broken build is drawn with its problems; it has no glb to speak of.
    const bytes = built.problems.length ? null : await toGlb(built);
    img = drawSheet({ built, ...(bytes && { glb: { bytes: bytes.length, hash: shortHash(bytes) } }) }, looks);
  }

  const name = [id, variant, view].filter((s) => s !== undefined).join('.');
  mkdirSync(paths.sheets, { recursive: true });
  const file = join(paths.sheets, `${name}.png`);
  writeFileSync(file, encodePng(img));
  console.log(`✔ sheet → ${show(file)}`);
  // A scene is held to no budget.
  if (!scene) for (const problem of built.problems) console.log(`  ! ${problem}`);

  const baseline = join(paths.baselines, `${name}.png`);
  if (diff) {
    if (!existsSync(baseline)) fail('no baseline yet: run the same command with --baseline first');
    const { changed, image } = diffImages(img, decodePng(readFileSync(baseline)), looks.ui.problem);
    const out = join(paths.sheets, `${name}.diff.png`);
    writeFileSync(out, encodePng(image));
    const share = ((100 * changed) / (img.width * img.height)).toFixed(2);
    console.log(
      `${changed ? '≠' : '='} ${changed} pixels differ from the baseline (${share}%) → ${show(out)}`,
    );
  }
  if (keep) {
    mkdirSync(paths.baselines, { recursive: true });
    copyFileSync(file, baseline);
    console.log(`✔ baseline → ${show(baseline)}`);
  }
}

function readArgs() {
  try {
    return parseArgs({
      allowPositionals: true,
      options: {
        force: { type: 'boolean' },
        variant: { type: 'string' },
        view: { type: 'string' },
        baseline: { type: 'boolean' },
        diff: { type: 'boolean' },
      },
    });
  } catch (error) {
    return fail(`${(error as Error).message}\n  ${USAGE}`);
  }
}

const { values, positionals } = readArgs();
const [command, id] = positionals;
if (command === 'assets') await assets(values.force === true);
else if (command === 'asset' && id) await sheet(id, values).catch((error: Error) => fail(error.message));
else fail(USAGE);
