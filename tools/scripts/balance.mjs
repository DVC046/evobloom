// `pnpm balance [--player x] [--seeds n]` (docs/systems/balance.md): scripted players play whole runs on the real data
// in worker threads. Prints each player's bands and what its mutations led to; a row for every run goes to
// `.logs/balance.csv`. A broken band is marked, not an error: the slow test is what fails on it.
import { mkdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { availableParallelism } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { isMainThread, parentPort, Worker } from 'node:worker_threads';

const root = resolve(fileURLToPath(new URL('.', import.meta.url)), '..', '..');
/** Runs a worker is given at a time: few, so all of them end together. */
const BATCH = 5;

// The packages are TypeScript without a build: tsx, which the tools have, loads them;
// a worker registers it for itself.
const tsx = createRequire(join(root, 'tools', 'validation', 'package.json')).resolve('tsx/esm/api');
// `require` names the CommonJS file, whose `register` does not find its hooks; the module lies beside it.
(await import(new URL('index.mjs', pathToFileURL(tsx)).href)).register();
const load = (path) => import(pathToFileURL(join(root, 'packages/game-core/src', path)).href);

async function work() {
  const [{ createWorld, createPlayer, playRun, PROFILES }, { CONTENT, FULL, poolOf }, { MOST_STEPS }] =
    await Promise.all([load('index.ts'), load('players/real.ts'), load('players/bands.ts')]);
  parentPort.on('message', ({ player, deepRanks, seeds }) => {
    const start = { ...FULL, deepRanks };
    const runs = seeds.map((seed) =>
      playRun(createWorld({ map: poolOf(seed), content: CONTENT, seed, start }), {
        player: createPlayer(PROFILES[player], seed),
        most: MOST_STEPS,
      }),
    );
    parentPort.postMessage({ player, deepRanks, runs });
  });
  parentPort.postMessage(null);
}

/** Every batch played, by as many workers as there are cores but one; the runs by player, in the order of their seeds: with Deep Ranks and without. */
function playAll(batches, players) {
  const byPlayer = () => Object.fromEntries(players.map((name) => [name, []]));
  const runs = { deep: byPlayer(), shallow: byPlayer() };
  const waiting = [...batches];
  const one = () =>
    new Promise((done, failed) => {
      const worker = new Worker(new URL(import.meta.url));
      worker.on('error', failed);
      worker.on('message', (result) => {
        if (result) runs[result.deepRanks ? 'deep' : 'shallow'][result.player].push(...result.runs);
        const next = waiting.shift();
        if (next) worker.postMessage(next);
        else worker.terminate().then(done, failed);
      });
    });
  const workers = Math.min(batches.length, Math.max(1, availableParallelism() - 1));
  return Promise.all(Array.from({ length: workers }, one)).then(() => {
    for (const list of Object.values(runs).flatMap(Object.values))
      list.sort((a, b) => a.summary.seed - b.summary.seed);
    return runs;
  });
}

function usage(message) {
  console.error(`✖ ${message}\nusage: pnpm balance [--player <name>] [--seeds <n>]`);
  process.exit(2);
}

function options(names) {
  let values;
  try {
    ({ values } = parseArgs({ options: { player: { type: 'string' }, seeds: { type: 'string' } } }));
  } catch (error) {
    usage(error.message);
  }
  const { player, seeds = '200' } = values;
  if (player !== undefined && !names.includes(player)) usage(`no player "${player}": ${names.join(', ')}`);
  if (!/^[1-9]\d{0,5}$/.test(seeds)) usage(`--seeds is a number from 1, not "${seeds}"`);
  return { players: player === undefined ? names : [player], seeds: Number(seeds) };
}

/** Columns as wide as their widest cell, the first to the left. */
function table(rows) {
  const widths = rows[0].map((_, i) => Math.max(...rows.map((row) => String(row[i]).length)));
  const line = (row) =>
    row
      .map((cell, i) => (i === 0 ? String(cell).padEnd(widths[i]) : String(cell).padStart(widths[i])))
      .join('  ');
  return rows.map((row) => `  ${line(row)}`.trimEnd()).join('\n');
}

const percent = (part, of = 1) => (of > 0 ? `${((part / of) * 100).toFixed(1)} %` : '–');
const counts = (of) =>
  Object.entries(of)
    .map(([id, n]) => `${id} ${n}`)
    .join(', ') || 'none';

/** `shallow` is the same without Deep Ranks: it has no bands, they are the full game's. */
function report(name, m, shallow, bands, broken, mutations) {
  const mark = (band) => (broken.includes(band) ? '✖' : '✔');
  const range = ([least, most]) => `${least}–${most}`;
  console.log(`\n${name} · ${m.runs} runs`);
  console.log(
    table([
      ['', 'measured', 'band', '', 'no Deep Ranks'],
      [
        'seconds, median',
        m.length[1].toFixed(0),
        range(bands.length),
        mark('length'),
        shallow.length[1].toFixed(0),
      ],
      ['mutations, median', m.mutations, range(bands.mutations), mark('mutations'), shallow.mutations],
      ['size, median', m.size, range(bands.size), mark('size'), shallow.size],
      ['won', percent(m.won), `≥ ${percent(bands.won)}`, mark('won'), percent(shallow.won)],
      ['died', percent(m.died), `≤ ${percent(bands.died)}`, mark('died'), percent(shallow.died)],
      ['unhurt for 20 s', percent(m.calm), `≥ ${percent(bands.calm)}`, mark('calm'), percent(shallow.calm)],
      [
        'Insight of a won run, median',
        m.insight[1],
        range(bands.insight),
        mark('insight'),
        shallow.insight[1],
      ],
      [
        'the same as a first run',
        m.firstInsight[1],
        range(bands.firstInsight),
        mark('firstInsight'),
        shallow.firstInsight[1],
      ],
    ]),
  );
  console.log(
    `  seconds at 5 / 50 / 95 %: ${m.length.map((s) => s.toFixed(0)).join(' / ')} · killed by: ${counts(m.killedBy)}` +
      ` · Insight at 5 / 50 / 95 %: ${m.insight.join(' / ')}, a first run's ${m.firstInsight.join(' / ')}` +
      ` · synergies: ${counts(m.synergies)}\n`,
  );
  const of = (what, id) => what[id] ?? 0;
  console.log(
    table([
      ['mutation', 'shown', 'taken', 'pick rate', 'runs with it', 'won with it'],
      ...mutations.map((id) => [
        ...[id, of(m.shown, id), of(m.taken, id), percent(of(m.taken, id), of(m.shown, id))],
        ...[of(m.had, id), percent(of(m.wonWith, id), of(m.had, id))],
      ]),
    ]),
  );
}

/** A row for every run; lists are joined by spaces, so no cell needs quotes. */
function csv(runs, insightOf) {
  const rows = [
    [
      'player',
      'deep_ranks',
      'seed',
      'outcome',
      'steps',
      'size',
      'energy',
      'biomass',
      'first_hurt',
      'killed_by',
    ].concat(['offered', 'taken', 'synergies', 'insight']),
  ];
  const lists = Object.entries(runs).flatMap(([ranks, players]) =>
    Object.entries(players).map(([player, list]) => ({ player, deep: ranks === 'deep', list })),
  );
  for (const { player, deep, list } of lists)
    for (const run of list) {
      const { summary: s, firstHurt, offered, taken, synergies } = run;
      rows.push([
        ...[player, deep, s.seed, s.outcome ?? 'unended', s.steps, s.sizeClass, s.energy, s.biomass],
        ...[firstHurt ?? '', s.killedBy ?? '', offered.join(' '), taken.join(' '), synergies.join(' ')],
        insightOf(run),
      ]);
    }
  return `${rows.map((row) => row.join(',')).join('\n')}\n`;
}

async function main() {
  const [{ PROFILES }, { CONTENT }, { BANDS, insightOf, measure, outside }] = await Promise.all([
    load('index.ts'),
    load('players/real.ts'),
    load('players/bands.ts'),
  ]);
  const { players, seeds } = options(Object.keys(PROFILES));
  const started = performance.now();
  const batches = [true, false].flatMap((deepRanks) =>
    players.flatMap((player) =>
      Array.from({ length: Math.ceil(seeds / BATCH) }, (_, i) => ({
        player,
        deepRanks,
        seeds: Array.from({ length: Math.min(BATCH, seeds - i * BATCH) }, (_, k) => i * BATCH + k + 1),
      })),
    ),
  );
  const runs = await playAll(batches, players);
  const took = (performance.now() - started) / 1000;
  const mutations = CONTENT.mutations.map((m) => m.id);
  let off = 0;
  for (const name of players) {
    const measured = measure(runs.deep[name]);
    const broken = outside(measured, BANDS[name]);
    off += broken.length;
    report(name, measured, measure(runs.shallow[name]), BANDS[name], broken, mutations);
  }
  mkdirSync(join(root, '.logs'), { recursive: true });
  writeFileSync(join(root, '.logs', 'balance.csv'), csv(runs, insightOf));
  console.log(
    `\n${off === 0 ? '✔ every band holds' : `✖ ${off} outside its band`} · ${players.length * seeds * 2} runs in ` +
      `${took.toFixed(1)} s · .logs/balance.csv`,
  );
}

if (isMainThread) await main();
else await work();
