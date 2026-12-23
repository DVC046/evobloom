// `pnpm assets` (docs/systems/assets.md#the-pipeline): every spec built, each variant checked and written to
// `.build/assets/<id>[.<variant>].<hash>.glb`, then `manifest.json`. An asset whose sources have not changed
// since its last build (its folder, `assets/lib/`, the kit, the pipeline, the shared rules, gltf-transform)
// is skipped.
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import {
  type Asset,
  type BuiltAsset,
  buildAsset,
  type BuildOptions as KitOptions,
  toGlb,
} from '@eb/assetkit';
import { type AssetSource, discoverAssets, loadAsset } from './discover';
import {
  type AssetManifest,
  MANIFEST_FILE,
  MANIFEST_VERSION,
  type ManifestEntry,
  type ModelFile,
} from './manifest';
import { type PipelinePaths, REPO } from './paths';

/** Bump when the cache's shape changes, so that every asset rebuilds once. */
const CACHE_VERSION = 1;

interface Cache {
  version: number;
  assets: Record<string, { source: string; entry: ManifestEntry }>;
}

export interface BuildReport {
  built: string[];
  skipped: string[];
  /** Ids whose specs are gone: their entries and files were removed. */
  removed: string[];
  /** One sentence each; a failed asset keeps its last good build in the manifest. */
  failed: { id: string; error: string }[];
  manifest: AssetManifest;
}

export interface BuildOptions {
  /** Rebuild even the unchanged. */
  force?: boolean;
}

const sha = (...parts: (string | Uint8Array)[]): string => {
  const h = createHash('sha256');
  for (const part of parts) h.update(part);
  return h.digest('hex');
};
/** A glb's short hash: in its file name, in the manifest and on its sheet. */
export const shortHash = (bytes: Uint8Array): string => sha(bytes).slice(0, 10);

/** Every variant of an asset, in the spec's order; the one model of an asset without variants. */
export function buildVariants(asset: Asset, options: Pick<KitOptions, 'strict'> = {}): BuiltAsset[] {
  return asset.variants.length
    ? asset.variants.map((variant) => buildAsset(asset, { ...options, variant }))
    : [buildAsset(asset, options)];
}

const TEXT = /\.(ts|tsx|js|mjs|json|md|txt)$/;

/** Every file under `dir` (sorted, tests and node_modules aside): its path from `base` and its bytes. */
function hashTree(dir: string, base: string, h = createHash('sha256')) {
  if (!existsSync(dir)) return h;
  for (const name of readdirSync(dir).sort()) {
    if (name === 'node_modules' || name.startsWith('.')) continue;
    const at = join(dir, name);
    if (statSync(at).isDirectory()) hashTree(at, base, h);
    else if (!/\.test\.tsx?$/.test(name)) {
      h.update(relative(base, at).replaceAll('\\', '/'));
      // Line endings follow the checkout, not the asset; a binary counts byte for byte.
      if (TEXT.test(name)) h.update(readFileSync(at, 'utf8').replaceAll('\r\n', '\n'));
      else h.update(readFileSync(at));
    }
  }
  return h;
}

/** What every asset is built with: the kit, the shared rules and Rng, the pipeline, gltf-transform's version. */
function toolHash(): string {
  const h = createHash('sha256').update(`cache ${CACHE_VERSION}`);
  for (const dir of ['tools/assetkit/src', 'packages/shared/src', 'tools/pipeline/src'])
    hashTree(join(REPO, dir), REPO, h);
  const gltf = join(REPO, 'tools', 'assetkit', 'node_modules', '@gltf-transform', 'core', 'package.json');
  if (existsSync(gltf)) h.update((JSON.parse(readFileSync(gltf, 'utf8')) as { version: string }).version);
  return h.digest('hex');
}

const readJson = <T>(file: string): T | null => {
  try {
    return JSON.parse(readFileSync(file, 'utf8')) as T;
  } catch {
    return null;
  }
};

/** Writes only when the text differs, so watchers see no change for an unchanged file. */
function writeIfChanged(file: string, text: string) {
  if (existsSync(file) && readFileSync(file, 'utf8') === text) return;
  writeFileSync(file, text);
}

/** Builds one asset: its glbs by file name and its manifest entry. Throws a sentence when it is refused. */
async function buildOne(
  source: AssetSource,
): Promise<{ files: Map<string, Uint8Array>; entry: ManifestEntry }> {
  const asset = await loadAsset(source);
  const files = new Map<string, Uint8Array>();
  const models: ModelFile[] = [];
  for (const built of buildVariants(asset)) {
    const bytes = await toGlb(built);
    const hash = shortHash(bytes);
    const variant = built.info.variant ?? null;
    const file = `${asset.id}.${variant === null ? '' : `${variant}.`}${hash}.glb`;
    files.set(file, bytes);
    models.push({ variant, file, hash, bytes: bytes.length, triangles: built.info.stats.triangles });
  }
  const { category, size, slots, nodes, sockets, clips, motion } = asset;
  const entry = {
    category,
    size,
    slots: [...slots],
    nodes,
    sockets: sockets as Record<string, [number, number, number]>,
    clips: Object.keys(clips),
    motion,
    models,
  };
  return { files, entry };
}

export async function buildAssets(paths: PipelinePaths, options: BuildOptions = {}): Promise<BuildReport> {
  mkdirSync(paths.out, { recursive: true });
  const { sources, problems } = discoverAssets(paths.assets);
  const old = readJson<Cache>(paths.cache);
  const before = old?.version === CACHE_VERSION ? old.assets : {};
  const cache: Cache = { version: CACHE_VERSION, assets: {} };
  const report: BuildReport = {
    built: [],
    skipped: [],
    removed: [],
    failed: problems.map((error) => ({ id: '(layout)', error })),
    manifest: { version: MANIFEST_VERSION, assets: {} },
  };

  const tools = toolHash();
  const lib = hashTree(join(paths.assets, 'lib'), paths.assets).digest('hex');
  for (const source of sources) {
    const hash = sha(tools, lib, hashTree(source.dir, paths.assets).digest('hex'));
    const last = before[source.id];
    const there = last?.entry.models.every(({ file }) => existsSync(join(paths.out, file)));
    if (!options.force && last?.source === hash && there) {
      cache.assets[source.id] = last;
      report.skipped.push(source.id);
      continue;
    }
    try {
      const { files, entry } = await buildOne(source);
      for (const [name, bytes] of files)
        if (!existsSync(join(paths.out, name))) writeFileSync(join(paths.out, name), bytes);
      cache.assets[source.id] = { source: hash, entry };
      report.built.push(source.id);
    } catch (error) {
      report.failed.push({ id: source.id, error: error instanceof Error ? error.message : String(error) });
      // Its last good build stays, when its files still do; an empty source hash builds it again next time.
      if (last && there) cache.assets[source.id] = { source: '', entry: last.entry };
    }
  }
  for (const id of Object.keys(before)) if (!sources.some((s) => s.id === id)) report.removed.push(id);

  for (const id of Object.keys(cache.assets).sort())
    report.manifest.assets[id] = (cache.assets[id] as Cache['assets'][string]).entry;
  const keep = new Set(Object.values(report.manifest.assets).flatMap((e) => e.models.map((m) => m.file)));
  // The manifest first: whoever reads it never finds a file that is already gone.
  writeIfChanged(join(paths.out, MANIFEST_FILE), `${JSON.stringify(report.manifest, null, 2)}\n`);
  writeIfChanged(paths.cache, `${JSON.stringify(cache)}\n`);
  for (const name of readdirSync(paths.out))
    if (name.endsWith('.glb') && !keep.has(name)) rmSync(join(paths.out, name));
  return report;
}
