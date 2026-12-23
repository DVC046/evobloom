// Finding and loading the specs: `assets/<category>/<id>/asset.ts`, one asset each, its id the
// folder's name and its category the parent's. `assets/lib/` may hold helpers several specs share;
// `assets/scenes/<id>.ts` places several assets together for a sheet (never built, never served).
import { existsSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import type { Asset } from '@eb/assetkit';
import { ASSET_CATEGORIES, type AssetCategory } from '@eb/shared/rules/assets';

export interface AssetSource {
  id: string;
  category: AssetCategory;
  /** The asset's folder: every file in it counts toward its source hash. */
  dir: string;
  /** Its `asset.ts`. */
  file: string;
}

/** Folders under `assets/` that are not categories. */
const NOT_CATEGORIES = new Set(['lib', 'scenes', 'node_modules']);

const dirs = (at: string): string[] =>
  existsSync(at)
    ? readdirSync(at)
        .filter((name) => !name.startsWith('.') && statSync(join(at, name)).isDirectory())
        .sort()
    : [];

/** Every spec under `root`, sorted by id, and a sentence for each folder that breaks the layout. */
export function discoverAssets(root: string): { sources: AssetSource[]; problems: string[] } {
  const sources: AssetSource[] = [];
  const problems: string[] = [];
  for (const category of dirs(root)) {
    if (NOT_CATEGORIES.has(category)) continue;
    if (!(ASSET_CATEGORIES as readonly string[]).includes(category)) {
      problems.push(`assets/${category} is not a category (${ASSET_CATEGORIES.join(', ')})`);
      continue;
    }
    for (const id of dirs(join(root, category))) {
      const dir = join(root, category, id);
      const file = join(dir, 'asset.ts');
      if (!existsSync(file)) problems.push(`assets/${category}/${id} has no asset.ts`);
      else sources.push({ id, category: category as AssetCategory, dir, file });
    }
  }
  sources.sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  for (let i = 1; i < sources.length; i++)
    if (sources[i]?.id === sources[i - 1]?.id)
      problems.push(`the id '${sources[i]?.id}' is in two categories: ids are unique`);
  return { sources, problems };
}

const isAsset = (value: unknown): value is Asset =>
  typeof value === 'object' &&
  value !== null &&
  typeof (value as Asset).id === 'string' &&
  typeof (value as Asset).build === 'function';

/** A scene's file, `assets/scenes/<id>.ts`, or null when there is none. */
export function findScene(root: string, id: string): string | null {
  const file = join(root, 'scenes', `${id}.ts`);
  return existsSync(file) ? file : null;
}

/** Imports a scene: like a spec, one `defineAsset(...)` named by its file, built only for its sheet. */
export async function loadScene(file: string, id: string): Promise<Asset> {
  const module = (await import(pathToFileURL(file).href)) as Record<string, unknown>;
  const found = Object.values(module).filter(isAsset);
  if (found.length !== 1 || found[0]?.id !== id)
    throw new Error(`assets/scenes/${id}.ts exports exactly one defineAsset(...) with the id '${id}'`);
  return found[0] as Asset;
}

/** Imports the spec (the pipeline runs under tsx) and checks it is the one its folder names. */
export async function loadAsset(source: AssetSource): Promise<Asset> {
  const module = (await import(pathToFileURL(source.file).href)) as Record<string, unknown>;
  const found = Object.values(module).filter(isAsset);
  const where = `assets/${source.category}/${source.id}/asset.ts`;
  if (found.length !== 1)
    throw new Error(`${where} exports ${found.length} assets; it exports exactly one defineAsset(...)`);
  const asset = found[0] as Asset;
  if (asset.id !== source.id) throw new Error(`${where} defines '${asset.id}': the id is the folder's name`);
  if (asset.category !== source.category)
    throw new Error(`${where} says category '${asset.category}' but sits in assets/${source.category}`);
  return asset;
}
