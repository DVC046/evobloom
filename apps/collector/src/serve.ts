// `pnpm collector [--port 5480] [--dir <dir>]`: the playtest's collector, writing to `.data/metrics/` by default.
import { resolve } from 'node:path';
import { createCollector } from './server';
import { DEFAULT_DIR } from './store';

function option(name: string): string | undefined {
  const at = process.argv.indexOf(`--${name}`);
  return at >= 0 ? process.argv[at + 1] : undefined;
}

const port = Number(option('port') ?? process.env.COLLECTOR_PORT ?? 5480);
const given = option('dir');
const dir = given ? resolve(process.env.INIT_CWD ?? process.cwd(), given) : DEFAULT_DIR;

createCollector(dir).listen(port, () => {
  console.log(
    `collector on :${port}, writing to ${dir}; set VITE_METRICS_URL=http://<this machine>:${port}/`,
  );
});
