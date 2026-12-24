// The kit's pictures stay what the assets build now (pictures.ts); `pnpm -F @eb/assets stills` (this file and
// stills.test.ts in the mode `stills`) writes them anew after a module, a pool piece or an organism changes.
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { encodePng } from '@eb/pipeline';
import { expect, it } from 'vitest';
import { BIOMES_DIR, ORGANISMS_DIR, type Picture, renderBiomePicture, renderSilhouettes } from './pictures';

/** `vitest --mode stills` writes them; `assets` has no vite types, hence the cast. */
const WRITE = (import.meta as ImportMeta & { env: { MODE: string } }).env.MODE === 'stills';

function hold(dir: string, pictures: readonly Picture[]) {
  if (WRITE) mkdirSync(dir, { recursive: true });
  const stale: string[] = [];
  for (const { id, image } of pictures) {
    const file = join(dir, `${id}.png`);
    const bytes = encodePng(image);
    if (WRITE) writeFileSync(file, bytes);
    else if (!existsSync(file) || !bytes.equals(readFileSync(file))) stale.push(id);
  }
  expect(stale, 'stale pictures: run `pnpm -F @eb/assets stills`').toEqual([]);
  const files = readdirSync(dir).filter((f) => f.endsWith('.png'));
  expect(files.sort()).toEqual(pictures.map((p) => `${p.id}.png`).sort());
}

it('the pool has its picture, as its modules build now', async () => {
  hold(BIOMES_DIR, [await renderBiomePicture()]);
});

it('every organism has its silhouette, as it builds now', async () => {
  const silhouettes = await renderSilhouettes();
  expect(silhouettes.length).toBeGreaterThan(0);
  hold(ORGANISMS_DIR, silhouettes);
});
