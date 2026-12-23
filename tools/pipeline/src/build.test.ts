import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { readGlb } from '@eb/assetkit';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { buildAssets } from './build';
import { discoverAssets } from './discover';
import { MANIFEST_FILE, modelUrl, parseManifest } from './manifest';
import { pipelinePaths, REPO } from './paths';

// A repository of two assets inside .build (gitignored), so that the specs import the kit relatively.
mkdirSync(join(REPO, '.build'), { recursive: true });
const root = mkdtempSync(join(REPO, '.build', 'pipeline-test-'));
const paths = pipelinePaths(root);
const kit = (dir: string) => relative(dir, join(REPO, 'tools', 'assetkit', 'src')).replaceAll('\\', '/');

function spec(category: string, id: string, body: string) {
  const dir = join(paths.assets, category, id);
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, 'asset.ts'), body.replaceAll('KIT', kit(dir)));
}
/**
 * A rock of two looks, the second `low` units high: read when it builds, for Node keeps a module it has
 * loaded (each `pnpm assets` is a process of its own; these tests are one).
 */
function rock(low: number) {
  spec(
    'terrain',
    'test_rock',
    `import { readFileSync } from 'node:fs';
import { bevelBox, defineAsset } from 'KIT/index';
export const rock = defineAsset({
  id: 'test_rock',
  category: 'terrain',
  size: [1, 1.2, 1],
  slots: ['rock'],
  variants: ['a', 'b'],
  build({ m, variant }) {
    const h = variant === 'a' ? 1.2 : Number(readFileSync(new URL('low.txt', import.meta.url), 'utf8'));
    m.part(bevelBox([1, h, 1], 0.1).translate([0, h / 2, 0]), { slot: 'rock' });
  },
});
`,
  );
  writeFileSync(join(paths.assets, 'terrain', 'test_rock', 'low.txt'), String(low));
}
const manifest = () => parseManifest(JSON.parse(readFileSync(join(paths.out, MANIFEST_FILE), 'utf8')));

beforeAll(() => {
  spec('body', 'kit_sample', "export { sample } from 'KIT/sample';\n");
  rock(1);
});
afterAll(() => rmSync(root, { recursive: true, force: true }));

describe('pnpm assets', () => {
  it('builds every asset to hashed glbs and lists its contract in the manifest', async () => {
    const report = await buildAssets(paths);
    expect(report.failed).toEqual([]);
    expect(report.built).toEqual(['kit_sample', 'test_rock']);
    const entry = manifest().assets.kit_sample;
    expect(entry).toMatchObject({
      category: 'body',
      clips: ['idle', 'blink'],
      motion: { core: { kind: 'pulse', period: 1.6 } },
    });
    const model = entry?.models[0];
    expect(model?.file).toBe(`kit_sample.${model?.hash}.glb`);
    const bytes = readFileSync(join(paths.out, model?.file ?? ''));
    expect(bytes.length).toBe(model?.bytes);
    expect((await readGlb(new Uint8Array(bytes))).info.id).toBe('kit_sample');
  });

  it('writes one file per variant, found by the manifest; the first is the default', () => {
    const m = manifest();
    const [a, b] = m.assets.test_rock?.models ?? [];
    expect([a?.variant, b?.variant]).toEqual(['a', 'b']);
    expect(a?.hash).not.toBe(b?.hash);
    expect(modelUrl(m, 'test_rock')).toBe(`/models/test_rock.a.${a?.hash}.glb`);
    expect(modelUrl(m, 'test_rock', 'b')).toBe(`/models/${b?.file}`);
    expect(() => modelUrl(m, 'test_rock', 'c')).toThrow("the asset 'test_rock' has no variant 'c'");
    expect(() => modelUrl(m, 'nothing')).toThrow("no asset 'nothing'");
    expect(() => parseManifest({ version: 1, assets: { x: { models: [] } } })).toThrow("entry 'x'");
    expect(() => parseManifest({ version: 0, assets: {} })).toThrow('not an asset manifest');
  });

  it('skips the unchanged and rebuilds only the spec that changed', async () => {
    expect((await buildAssets(paths)).skipped).toEqual(['kit_sample', 'test_rock']);
    const before = manifest();
    rock(0.9);
    const report = await buildAssets(paths);
    expect(report.built).toEqual(['test_rock']);
    expect(report.skipped).toEqual(['kit_sample']);
    const [a, b] = before.assets.test_rock?.models ?? [];
    const [sameA, newB] = manifest().assets.test_rock?.models ?? [];
    expect(sameA).toEqual(a);
    expect(newB?.file).not.toBe(b?.file);
    expect(existsSync(join(paths.out, b?.file ?? ''))).toBe(false);
    expect((await buildAssets(paths, { force: true })).built).toEqual(['kit_sample', 'test_rock']);
  });

  it('rebuilds a spec when one of its files is gone from the output', async () => {
    rmSync(join(paths.out, manifest().assets.test_rock?.models[1]?.file ?? ''));
    expect((await buildAssets(paths)).built).toEqual(['test_rock']);
  });

  it('reports a spec that is refused and keeps its last good build', async () => {
    const before = manifest().assets.test_rock;
    rock(2);
    spec('prop', 'wrong_name', "export { sample } from 'KIT/sample';\n");
    mkdirSync(join(paths.assets, 'furniture', 'stool'), { recursive: true });
    const { failed } = await buildAssets(paths);
    expect(failed).toContainEqual({
      id: '(layout)',
      error: expect.stringContaining('assets/furniture is not a category'),
    });
    expect(failed).toContainEqual({
      id: 'wrong_name',
      error: expect.stringContaining("defines 'kit_sample': the id is the folder's name"),
    });
    expect(failed).toContainEqual({
      id: 'test_rock',
      error: expect.stringContaining('outside its declared size'),
    });
    expect(manifest().assets.test_rock).toEqual(before);
    expect(existsSync(join(paths.out, before?.models[1]?.file ?? ''))).toBe(true);
    expect(Object.keys(manifest().assets)).not.toContain('wrong_name');
    expect(discoverAssets(paths.assets).sources.map((s) => s.id)).toContain('wrong_name');
  });

  it('removes the entry and the files of a spec that is gone', async () => {
    const files = manifest().assets.test_rock?.models.map((m) => m.file) ?? [];
    expect(files.length).toBe(2);
    rmSync(join(paths.assets, 'terrain', 'test_rock'), { recursive: true });
    expect((await buildAssets(paths)).removed).toEqual(['test_rock']);
    expect(Object.keys(manifest().assets)).toEqual(['kit_sample']);
    expect(files.filter((file) => existsSync(join(paths.out, file)))).toEqual([]);
  });
});
