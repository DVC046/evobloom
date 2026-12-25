// `pnpm metrics [dir]`: the table of targets with the values kept by the collector (`.data/metrics/` by default).
import { resolve } from 'node:path';
import { reportContent } from './content';
import { report, table } from './report';
import { DEFAULT_DIR, readBatches } from './store';

const given = process.argv[2];
const dir = given ? resolve(process.env.INIT_CWD ?? process.cwd(), given) : DEFAULT_DIR;
const batches = readBatches(dir);
if (batches.length === 0) {
  console.log(
    `no batches in ${dir}: run \`pnpm collector\` and a build with VITE_METRICS_URL (docs/systems/metrics.md)`,
  );
} else {
  console.log(`${batches.length} batches from ${dir}\n`);
  console.log(table(report(batches, reportContent())));
}
