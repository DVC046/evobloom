import { defineConfig } from 'vitest/config';

// The specs live in their folders (<category>/<id>/asset.ts), not under src/; one test checks them all,
// and an asset may keep its own tests beside its spec.
export default defineConfig(({ mode }) => ({
  test: {
    include: mode === 'slow' ? ['**/*.slow.test.ts'] : ['*.test.ts', '*/*/*.test.ts'],
    exclude: mode === 'slow' ? ['**/node_modules/**'] : ['**/*.slow.test.ts', '**/node_modules/**'],
    reporters: process.stdout.isTTY ? ['default'] : ['dot'],
    passWithNoTests: true,
    testTimeout: 30_000,
  },
}));
