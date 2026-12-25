import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, expect, it } from 'vitest';

const script = fileURLToPath(new URL('../../scripts/play.mjs', import.meta.url));
const world = readFileSync(new URL('../../../packages/game-core/src/world.ts', import.meta.url), 'utf8');
const rules = Number(/RULES_VERSION = (\d+)/.exec(world)?.[1]);
const dir = mkdtempSync(join(tmpdir(), 'eb-play-'));
afterAll(() => rmSync(dir, { recursive: true, force: true }));

function play(text: string) {
  const file = join(dir, 'run.json');
  writeFileSync(file, text);
  const { status, stdout, stderr } = spawnSync(process.execPath, [script, file], { encoding: 'utf8' });
  return { status, stdout, stderr };
}

// Ten steps east: the word of { x: 127, y: 0 } as `packFrame` makes it.
const word = (0x7ffe).toString(36);
const start = {
  body: 'primitive_blob',
  unlocked: ['electric_membrane'],
  rerolls: 0,
  deepRanks: false,
  gentle: false,
};
const file = { version: 4, sample: 'first_pool', seed: 1, start, log: `eb1.${rules}.${word}*a`, step: 10 };

it('replays a file to its hash, and says when it leads elsewhere', { timeout: 60_000 }, () => {
  const other = play(JSON.stringify({ ...file, hash: '0'.repeat(16) }));
  expect(other.status).toBe(1);
  const hash = /hash ([0-9a-f]{16}):/.exec(other.stderr)?.[1];
  const same = play(JSON.stringify({ ...file, hash }));
  expect(same.stderr).toBe('');
  expect(same.status).toBe(0);
  expect(same.stdout).toContain('"steps": 10');
  // The start is part of the run.
  const bare = play(JSON.stringify({ ...file, start: { ...start, unlocked: [] }, hash }));
  expect(bare.status).toBe(1);
  // So is the pool, which a run on `seeded` has from its seed.
  const seeded = play(JSON.stringify({ ...file, sample: 'seeded', hash }));
  expect(seeded.status).toBe(1);
  expect(seeded.stderr).toMatch(/^✖ seeded, step 10, hash [0-9a-f]{16}: it was recorded/);
});

it('refuses what it cannot play in one line', { timeout: 60_000 }, () => {
  const hash = '0'.repeat(16);
  expect(play('{').stderr).toMatch(/^✖ .*JSON/);
  expect(play('{"version":1}').stderr).toMatch(/no recorded run: version/);
  expect(play(JSON.stringify({ ...file, hash, sample: 'gone' })).stderr).toMatch(/^✖ no sample "gone"/);
  const old = play(JSON.stringify({ ...file, hash, log: `eb1.${rules + 1}.` }));
  expect(old.stderr).toMatch(/^✖ run: the log was played by rules/);
  expect(old.status).toBe(1);
});
