// `pnpm play <file>` (docs/systems/testing.md#a-recorded-run): replays a run the dev panel saved, without a screen, and
// prints its summary and hash. Exit 1 when it cannot be played, or leads elsewhere than where it was recorded.
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = resolve(fileURLToPath(new URL('.', import.meta.url)), '..', '..');

function fail(message) {
  console.error(`✖ ${message}`);
  process.exit(1);
}

const [file] = process.argv.slice(2);
if (!file) {
  console.error('usage: pnpm play <file>   a run saved from the dev panel (`/?play&dev`)');
  process.exit(2);
}

// The packages are TypeScript without a build: tsx, which the tools have, loads them.
const tsx = createRequire(join(root, 'tools', 'validation', 'package.json')).resolve('tsx');
await import(pathToFileURL(tsx).href);
const load = (path) => import(pathToFileURL(join(root, path)).href);
const [{ RunFile }, { hashWorld, RunTally, run }, { sampleContent, sampleMap }] = await Promise.all([
  load('packages/shared/src/schemas/index.ts'),
  load('packages/game-core/src/index.ts'),
  load('apps/client/src/game/samples.ts'),
]);

let json;
try {
  json = JSON.parse(readFileSync(resolve(file), 'utf8'));
} catch (error) {
  fail(`${file}: ${error.message}`);
}
const read = RunFile.safeParse(json);
if (!read.success) {
  const [issue] = read.error.issues;
  fail(`${file} is no recorded run: ${issue.path.join('.') || 'the file'}: ${issue.message}`);
}

const { sample, seed, start, log, step, hash } = read.data;
const tally = new RunTally();
let world;
try {
  world = run({
    map: sampleMap(sample, seed),
    content: sampleContent(),
    seed,
    start,
    log,
    onStep: (w) => tally.take(w),
  });
} catch (error) {
  fail(error.message);
}
console.log(JSON.stringify(tally.summary(world), null, 2));
const now = hashWorld(world);
if (now !== hash || world.step !== step) {
  fail(
    `${sample}, step ${world.step}, hash ${now}: it was recorded at step ${step}, hash ${hash}.\n` +
      '  The content or the map changed since, or the engines disagree (docs/adr/0002).',
  );
}
console.log(`✔ ${sample} · step ${world.step} · hash ${now}, as it was recorded`);
