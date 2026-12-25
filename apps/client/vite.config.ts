import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv } from 'vite';
import { assetsPlugin } from '../../tools/pipeline/src/vite.ts';

/**
 * The service worker of a build (src/platform/sw.js, docs/systems/offline.md): once every file is
 * written, the models too, it lists them (not the source maps) and names the version by their hash.
 */
function offlinePlugin() {
  let outDir = '';
  return {
    name: 'evobloom-offline',
    apply: 'build' as const,
    configResolved(config: { root: string; build: { outDir: string } }) {
      outDir = resolve(config.root, config.build.outDir);
    },
    closeBundle() {
      const files = readdirSync(outDir, { recursive: true, withFileTypes: true })
        .filter((d) => d.isFile())
        .map((d) => relative(outDir, join(d.parentPath, d.name)).replaceAll('\\', '/'))
        .filter((f) => !f.endsWith('.map') && f !== 'sw.js')
        .sort();
      const hash = createHash('sha256');
      for (const f of files) hash.update(f).update(readFileSync(join(outDir, f)));
      const worker = readFileSync(resolve(import.meta.dirname, 'src', 'platform', 'sw.js'), 'utf8')
        .replace('__EB_VERSION__', hash.digest('hex').slice(0, 12))
        .replace("['__EB_FILES__']", JSON.stringify(files));
      writeFileSync(join(outDir, 'sw.js'), worker);
    },
  };
}

// Ports follow DEV_SLOT so parallel clones on one machine never collide (docs/project/collaboration.md).
export default defineConfig(({ command, mode }) => {
  const root = resolve(import.meta.dirname, '..', '..');
  const env = loadEnv(mode, root, '');
  // A .env that says NODE_ENV=development would make `vite build`
  // a development client from it (`import.meta.env.DEV`: the dev screens and the dev handle). A
  // build is a production build unless the shell asks: Vite applies .env's NODE_ENV only while this
  // marker is unset, and an empty one asks for nothing.
  if (command === 'build') process.env.VITE_USER_NODE_ENV = '';
  const slot = Number(env.DEV_SLOT ?? 0) || 0;
  const clientPort = Number(env.CLIENT_PORT) || 5490 + 10 * slot;
  const version = JSON.parse(readFileSync(resolve(import.meta.dirname, 'package.json'), 'utf8'))
    .version as string;

  return {
    envDir: root,
    plugins: [react(), assetsPlugin({ root }), offlinePlugin()],
    define: { __APP_VERSION__: JSON.stringify(version) },
    server: {
      port: clientPort,
      strictPort: true,
    },
    preview: { port: clientPort + 1, strictPort: true },
    cacheDir: resolve(root, 'node_modules', '.vite', `client-s${slot}`),
    build: {
      target: 'es2023',
      sourcemap: true,
      // three.js is lazy, behind the title (docs/adr/0007-webgpu-renderer-and-tsl.md), in two chunks fetched side by
      // side: its core (maths, objects, loaders) and the rest (the renderer and its nodes, R3F). Each under the warning.
      chunkSizeWarningLimit: 1500,
      rolldownOptions: {
        output: {
          codeSplitting: {
            groups: [{ name: 'three-core', test: /[\\/]three[\\/]build[\\/]three\.core\.js$/ }],
          },
        },
      },
    },
  };
});
