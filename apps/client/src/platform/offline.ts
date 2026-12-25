// Offline play and updates (docs/systems/offline.md): a build registers its service worker
// (sw.js, written by `vite build`), which keeps every file of its version. A new version waits until the
// player restarts from the quiet notice (ui/UpdateNotice.tsx), which never shows during a run; then the
// page reloads on it. A page whose worker changed under it (another tab restarted) reloads as soon as it
// is out of a run, so it never asks the new version's cache for the old version's files.
import { create } from 'zustand';

interface UpdateState {
  /** A new version is installed and waits. */
  ready: boolean;
  /** The worker changed under this page: it reloads at the next calm moment. */
  stale: boolean;
}

export const useUpdate = create<UpdateState>(() => ({ ready: false, stale: false }));

let waiting: ServiceWorker | null = null;
let applying = false;

/** Registers the worker where the browser has them; quiet where it fails (a private window, a file:// page). */
export function keepOffline(url = `${import.meta.env.BASE_URL}sw.js`): void {
  const container = globalThis.navigator?.serviceWorker;
  if (!container) return;
  const controlled = container.controller !== null;
  container.addEventListener('controllerchange', () => {
    if (applying) location.reload();
    // The first visit's worker taking over changes nothing; a new version does.
    else if (controlled) useUpdate.setState({ stale: true });
  });
  container.register(url).then(
    (registration?: ServiceWorkerRegistration) => {
      // A browser that refuses workers may resolve with none (Playwright's `serviceWorkers: 'block'`).
      if (!registration) return;
      const offer = (worker: ServiceWorker | null) => {
        if (!worker || !container.controller) return;
        waiting = worker;
        useUpdate.setState({ ready: true });
      };
      offer(registration.waiting);
      registration.addEventListener('updatefound', () => {
        const worker = registration.installing;
        worker?.addEventListener('statechange', () => {
          if (worker.state === 'installed') offer(worker);
        });
      });
      // A page left open for days looks for a new version whenever it comes back.
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') registration.update().catch(() => undefined);
      });
    },
    () => undefined,
  );
}

/** Restarts on the waiting version: it takes over, and the page reloads on it. */
export function applyUpdate(): void {
  if (!waiting) return;
  applying = true;
  waiting.postMessage('skip-waiting');
}

/** A page whose worker changed under it reloads (only out of a run: the caller asks). */
export function reloadIfStale(): void {
  if (useUpdate.getState().stale) location.reload();
}
