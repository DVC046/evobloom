// The mutation cards' pictures stay what the parts build now (stills.ts); `pnpm -F @eb/assets stills`
// (this file in the mode `stills`) writes them anew after a part changes.
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { encodePng } from '@eb/pipeline';
import { expect, it } from 'vitest';
import { renderStills, STILLS_DIR } from './stills';

/** `vitest --mode stills` writes them; `assets` has no vite types, hence the cast. */
const WRITE = (import.meta as ImportMeta & { env: { MODE: string } }).env.MODE === 'stills';

it('every mutation has its still, as the parts build now', async () => {
  const stills = await renderStills();
  expect(stills.length).toBeGreaterThan(0);
  if (WRITE) mkdirSync(STILLS_DIR, { recursive: true });
  const stale: string[] = [];
  for (const { mutation, image } of stills) {
    const file = join(STILLS_DIR, `${mutation}.png`);
    const bytes = encodePng(image);
    if (WRITE) writeFileSync(file, bytes);
    else if (!existsSync(file) || !bytes.equals(readFileSync(file))) stale.push(mutation);
  }
  expect(stale, 'stale card stills: run `pnpm -F @eb/assets stills`').toEqual([]);
  const files = readdirSync(STILLS_DIR).filter((f) => f.endsWith('.png'));
  expect(files.sort()).toEqual(stills.map((s) => `${s.mutation}.png`).sort());
});
