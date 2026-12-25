// The service worker (docs/systems/client.md#offline): it keeps one version of the build, every file of
// it, in one cache named after that version, and serves the pages from there, so a run plays without a
// network after one visit. A new version installs beside the old one and waits; the page asks it to take
// over (`skip-waiting`) only when the player restarts from the quiet notice, never during a run. The old
// version's cache goes as the new one takes over: a page never gets files of two versions.
// `vite build` writes the real worker from this file (vite.config.ts): the two names below become the
// build's hash and its file list. The development server has no worker.

const VERSION = '__EB_VERSION__';
const FILES = ['__EB_FILES__'];
const CACHE = `evobloom-${VERSION}`;
const scope = self.registration.scope;

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(FILES.map((f) => new Request(new URL(f, scope), { cache: 'reload' })))),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys.filter((k) => k.startsWith('evobloom-') && k !== CACHE).map((k) => caches.delete(k)),
        ),
      ),
  );
});

self.addEventListener('message', (event) => {
  if (event.data === 'skip-waiting') self.skipWaiting();
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET' || !request.url.startsWith(scope)) return;
  event.respondWith(
    caches.open(CACHE).then(async (cache) => {
      // Every page of the game is the one page: its version's index.html, whatever the query. A server's
      // `Vary` (Origin, for module scripts) never splits one file in two.
      const kept =
        request.mode === 'navigate'
          ? await cache.match(new URL('index.html', scope), { ignoreVary: true })
          : await cache.match(request, { ignoreSearch: true, ignoreVary: true });
      return kept ?? fetch(request);
    }),
  );
});
