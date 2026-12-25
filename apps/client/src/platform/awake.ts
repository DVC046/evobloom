// The screen stays on during a run (docs/systems/client.md#offline): a wake lock where the browser has
// one, taken again when the page comes back (the browser lets it go when the page is hidden). Quiet where
// there is none or it is refused (low battery).

interface Sentinel {
  release(): Promise<void>;
}

interface WakeNavigator {
  wakeLock?: { request(type: 'screen'): Promise<Sentinel> };
}

interface Page {
  visibilityState: string;
  addEventListener(type: 'visibilitychange', fn: () => void): void;
  removeEventListener(type: 'visibilitychange', fn: () => void): void;
}

/** Keeps the screen on until the returned function is called. */
export function holdAwake(
  nav: WakeNavigator | undefined = globalThis.navigator as WakeNavigator | undefined,
  page: Page | undefined = globalThis.document,
): () => void {
  let held = true;
  let sentinel: Sentinel | null = null;
  const take = () => {
    if (!held || !nav?.wakeLock || page?.visibilityState !== 'visible') return;
    nav.wakeLock.request('screen').then(
      (s) => {
        if (held) sentinel = s;
        else s.release().catch(() => undefined);
      },
      () => undefined,
    );
  };
  page?.addEventListener('visibilitychange', take);
  take();
  return () => {
    held = false;
    page?.removeEventListener('visibilitychange', take);
    sentinel?.release().catch(() => undefined);
    sentinel = null;
  };
}

/** Holds the screen awake while `on` says so: `watch` calls back with each change. */
export function awakeWhile(on: boolean, watch: (changed: (on: boolean) => void) => void): void {
  let release: (() => void) | null = on ? holdAwake() : null;
  watch((now) => {
    if (now && !release) release = holdAwake();
    else if (!now && release) {
      release();
      release = null;
    }
  });
}
