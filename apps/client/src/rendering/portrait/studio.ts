// The portraits' shop front, without three.js: it holds the pictures already drawn (the least lately asked go
// first), asks for each only once, and opens the drawer (drawer.ts, the lazy three chunk) when one is needed.
// The drawer closes after some idle seconds: a phone keeps few WebGL contexts, and the run wants its own.
import { keyOf, type PortraitSpec } from './spec';

/** Draws portraits; the url it gives is a data url, so nothing has to be freed by whoever shows it. */
export interface Drawer {
  draw(spec: PortraitSpec): Promise<string>;
  dispose(): void;
}

/** Pictures kept: about 15 kB each. */
export const CAPACITY = 128;
export const IDLE_MS = 20_000;

export interface Studio {
  /** The picture if it is already drawn. */
  peek(spec: PortraitSpec): string | undefined;
  /** The picture, drawn if need be; rejects where nothing can draw it (no 3D, no such model). */
  portrait(spec: PortraitSpec): Promise<string>;
  readonly size: number;
}

export function createStudio(
  open: () => Promise<Drawer>,
  { capacity = CAPACITY, idleMs = IDLE_MS } = {},
): Studio {
  const drawn = new Map<string, string>();
  const asked = new Map<string, Promise<string>>();
  let drawer: Promise<Drawer> | null = null;
  let idle: ReturnType<typeof setTimeout> | undefined;

  const close = () => {
    const closing = drawer;
    drawer = null;
    closing?.then(
      (d) => d.dispose(),
      () => {},
    );
  };

  async function draw(key: string, spec: PortraitSpec): Promise<string> {
    clearTimeout(idle);
    try {
      drawer ??= open();
      const url = await (await drawer).draw(spec);
      drawn.set(key, url);
      for (const oldest of drawn.keys()) {
        if (drawn.size <= capacity) break;
        drawn.delete(oldest);
      }
      return url;
    } finally {
      asked.delete(key);
      // Also after a failure: the next one asked for later gets a new drawer.
      if (asked.size === 0) idle = setTimeout(close, idleMs);
    }
  }

  const peek = (key: string) => {
    const url = drawn.get(key);
    if (url === undefined) return undefined;
    drawn.delete(key);
    drawn.set(key, url);
    return url;
  };

  return {
    peek: (spec) => peek(keyOf(spec)),
    portrait(spec) {
      const key = keyOf(spec);
      const url = peek(key);
      if (url !== undefined) return Promise.resolve(url);
      let coming = asked.get(key);
      if (!coming) {
        coming = draw(key, spec);
        asked.set(key, coming);
      }
      return coming;
    },
    get size() {
      return drawn.size;
    },
  };
}

/** The client's one studio. */
export const studio = createStudio(async () => (await import('./drawer')).openDrawer());
