import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

// A plain script without types: imported by address so the type check does not look for them.
const script = new URL('../../scripts/release.mjs', import.meta.url).href;
const { deploy, filesOf, headersFor, pack, releaseIn, serve } = await import(script);

let dir: string;
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'eb-release-'));
});
afterEach(() => rmSync(dir, { recursive: true, force: true }));

/** A build of a few files, packed as a release. */
function release(id: string, { profile = 3, kept = [`assets/${id}-12345678.js`] } = {}) {
  const extra = `assets/${id}-12345678.js`;
  const build = join(dir, `build-${id}`);
  const put = (file: string, text: string) => {
    mkdirSync(dirname(join(build, file)), { recursive: true });
    writeFileSync(join(build, file), text);
  };
  for (const f of ['index.html', 'manifest.webmanifest', extra, `${extra}.map`]) put(f, id);
  put('sw.js', `const FILES = ${JSON.stringify(['index.html', 'manifest.webmanifest', ...kept])};\n`);
  return pack(build, { id, profile, built: `2026-01-0${id.length}` }, join(dir, 'releases'));
}
const releases = () => join(dir, 'releases');
const live = () => releaseIn(join(releases(), 'live'))?.id;

describe('pnpm release', () => {
  it('packs the site apart from its source maps', () => {
    const packed = release('a');
    expect(filesOf(packed)).toEqual([
      'maps/assets/a-12345678.js.map',
      'site/assets/a-12345678.js',
      'site/index.html',
      'site/manifest.webmanifest',
      'site/release.json',
      'site/sw.js',
    ]);
  });

  it('refuses a build whose service worker keeps other files than there are', () => {
    expect(() => release('a', { kept: [] })).toThrow('sw.js does not keep assets/a-12345678.js');
    expect(() => release('a', { kept: ['assets/a-12345678.js', 'gone.js'] })).toThrow('gone.js');
  });
});

describe('pnpm release:deploy', () => {
  it('puts the newest live, whole, and rolls back to the one before', () => {
    release('a');
    deploy({ releases: releases() });
    release('bb');
    deploy({ releases: releases() });
    expect(live()).toBe('bb');
    expect(filesOf(join(releases(), 'live'))).toEqual(filesOf(join(releases(), 'bb', 'site')));
    deploy({ previous: true, releases: releases() });
    expect(live()).toBe('a');
    expect(readFileSync(join(releases(), 'live', 'index.html'), 'utf8')).toBe('a');
    expect(filesOf(join(releases(), 'live'))).toEqual(filesOf(join(releases(), 'a', 'site')));
  });

  it('does not roll back past a profile version unless forced', () => {
    release('a', { profile: 3 });
    deploy({ releases: releases() });
    expect(() => deploy({ previous: true, releases: releases() })).toThrow('no other release');
    release('bb', { profile: 4 });
    deploy({ releases: releases() });
    expect(() => deploy({ previous: true, releases: releases() })).toThrow('play unsaved');
    expect(live()).toBe('bb');
    deploy({ previous: true, force: true, releases: releases() });
    expect(live()).toBe('a');
  });

  it('never writes over a folder that is not a release', () => {
    release('a');
    const to = join(dir, 'mine');
    mkdirSync(to);
    writeFileSync(join(to, 'photo.txt'), 'keep');
    expect(() => deploy({ to, releases: releases() })).toThrow('something else');
    expect(filesOf(to)).toEqual(['photo.txt']);
  });
});

describe('pnpm release:serve', () => {
  it('keeps names with a hash for good and asks again for the others', () => {
    const cache = (file: string) => headersFor(file)['cache-control'];
    for (const f of ['assets/Main-Drd_RQ0C.js', 'models/rock_block.a.7c6a588f30.glb'])
      expect(cache(f)).toContain('immutable');
    for (const f of ['index.html', 'sw.js', 'models/manifest.json', 'icons/icon-32.png', 'release.json'])
      expect(cache(f)).toBe('no-cache');
  });

  it('serves the files of the site and nothing outside it', async () => {
    const server = await serve(join(release('a'), 'site'), 0);
    try {
      const get = (path: string) => fetch(`http://localhost:${server.address().port}${path}`);
      const page = await get('/?play');
      expect([page.status, await page.text()]).toEqual([200, 'a']);
      for (const path of ['/nothing', '/assets', '/..%2fmaps%2fassets%2fa-12345678.js.map'])
        expect((await get(path)).status, path).toBe(404);
    } finally {
      server.close();
    }
  });
});
