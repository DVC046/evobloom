import { describe, expect, it, vi } from 'vitest';
import { awakeWhile, holdAwake } from './awake';

function fakes() {
  const listeners = new Set<() => void>();
  const sentinels: { release: ReturnType<typeof vi.fn> }[] = [];
  const page = {
    visibilityState: 'visible',
    addEventListener: (_: string, fn: () => void) => listeners.add(fn),
    removeEventListener: (_: string, fn: () => void) => listeners.delete(fn),
  };
  const nav = {
    wakeLock: {
      request: vi.fn(async () => {
        const s = { release: vi.fn(async () => undefined) };
        sentinels.push(s);
        return s;
      }),
    },
  };
  const show = (state: string) => {
    page.visibilityState = state;
    for (const fn of listeners) fn();
  };
  return { page, nav, sentinels, listeners, show };
}

const settle = () => new Promise((r) => setTimeout(r, 0));

describe('holdAwake', () => {
  it('holds the screen, takes it again when the page comes back, and lets it go', async () => {
    const f = fakes();
    const release = holdAwake(f.nav, f.page);
    await settle();
    expect(f.nav.wakeLock.request).toHaveBeenCalledTimes(1);
    f.show('hidden');
    f.show('visible');
    await settle();
    expect(f.nav.wakeLock.request).toHaveBeenCalledTimes(2);
    release();
    expect(f.sentinels[1]?.release).toHaveBeenCalled();
    expect(f.listeners.size).toBe(0);
  });

  it('releases a lock granted after it was let go', async () => {
    const f = fakes();
    holdAwake(f.nav, f.page)();
    await settle();
    expect(f.sentinels[0]?.release).toHaveBeenCalled();
  });

  it('is quiet without a wake lock', () => {
    const f = fakes();
    expect(() => holdAwake({}, f.page)()).not.toThrow();
    expect(() => holdAwake(undefined, undefined)()).not.toThrow();
  });
});

describe('awakeWhile', () => {
  it('follows the changes it is told', () => {
    let changed: (on: boolean) => void = () => undefined;
    expect(() =>
      awakeWhile(false, (fn) => {
        changed = fn;
      }),
    ).not.toThrow();
    expect(() => {
      changed(true);
      changed(true);
      changed(false);
    }).not.toThrow();
  });
});
