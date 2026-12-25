// Playtest metrics, opt-in (docs/systems/metrics.md): the events of schemas/metrics.ts, queued while the Settings
// switch is on and sent in batches to `VITE_METRICS_URL`. Nothing is made, kept or sent before the switch; turning it
// off drops what waits. A send that fails is tried again later and, past the queue's room, forgotten: play never
// waits for it and never sees it fail.

import type { RunSummary } from '@eb/shared/schemas';
import {
  BATCH_MAX,
  METRICS_VERSION,
  type MetricEvent,
  type MetricsBatch,
  runEndedOf,
} from '@eb/shared/schemas/metrics';

/** The most events kept while sends fail; the oldest go first. */
export const QUEUE_MAX = 200;
/** How often what waits is sent, in ms. */
export const FLUSH_MS = 60_000;
/** Where the install's id and its count of runs are kept (this device only; never in the profile's file). */
export const STORE_KEY = 'eb.metrics';

export interface MetricsDeps {
  /** Where batches go; null sends nothing and shows no switch. */
  readonly url: string | null;
  readonly build: string;
  now(): number;
  /** Sends one batch; `closing` when the page is going away. Throws or rejects when it did not go. */
  send(url: string, body: string, closing: boolean): Promise<void> | void;
  read(key: string): string | null;
  write(key: string, text: string): void;
  /** 16 random hex digits. */
  newId(): string;
}

interface Kept {
  install: string;
  runs: number;
}

export class Metrics {
  private on = false;
  private queue: MetricEvent[] = [];
  private sending = false;
  private kept: Kept | null = null;
  private lastRun: object | null = null;

  private readonly deps: MetricsDeps;

  constructor(deps: MetricsDeps) {
    this.deps = deps;
  }

  /** Whether this build has somewhere to send to: Settings shows the switch only then. */
  get available(): boolean {
    return this.deps.url !== null;
  }

  get active(): boolean {
    return this.on && this.available;
  }

  /** What waits to be sent. */
  get waiting(): readonly MetricEvent[] {
    return this.queue;
  }

  /** The switch: on says the game is open; off forgets what waits. */
  setOn(on: boolean): void {
    if (on === this.on) return;
    this.on = on;
    if (!on) {
      this.queue = [];
      return;
    }
    this.track({ type: 'opened', at: this.at() });
  }

  /** A run begins; `run` is any object that stands for it, so a second call for the same run is none. */
  runStarted(run: object, first: boolean): void {
    if (!this.active || this.lastRun === run) return;
    this.lastRun = run;
    const kept = this.ensureKept();
    kept.runs += 1;
    this.save(kept);
    this.track({ type: 'run_started', at: this.at(), run: kept.runs, first });
  }

  /** A run ended: what it was and what it added to the archive; sent at once. */
  runEnded(summary: RunSummary, found: readonly string[]): void {
    if (!this.active || summary.outcome === null) return;
    this.track(runEndedOf(summary, found, this.ensureKept().runs, this.at()));
    void this.flush();
  }

  /** Sends what waits, a batch at a time; never throws. */
  async flush(closing = false): Promise<void> {
    const { url } = this.deps;
    if (!this.active || url === null || this.sending) return;
    this.sending = true;
    try {
      while (this.queue.length > 0) {
        const events = this.queue.splice(0, BATCH_MAX);
        const batch: MetricsBatch = {
          v: METRICS_VERSION,
          install: this.ensureKept().install,
          build: this.deps.build,
          events,
        };
        try {
          await this.deps.send(url, JSON.stringify(batch), closing);
        } catch {
          // Kept for the next time, unless the switch went off meanwhile.
          if (this.on) this.queue = [...events, ...this.queue].slice(-QUEUE_MAX);
          return;
        }
      }
    } finally {
      this.sending = false;
    }
  }

  private track(event: MetricEvent): void {
    if (!this.active) return;
    this.ensureKept();
    this.queue.push(event);
    if (this.queue.length > QUEUE_MAX) this.queue.splice(0, this.queue.length - QUEUE_MAX);
    if (this.queue.length >= BATCH_MAX) void this.flush();
  }

  private at(): number {
    return Math.max(0, Math.round(this.deps.now()));
  }

  private ensureKept(): Kept {
    if (this.kept) return this.kept;
    let kept: Kept | null = null;
    try {
      const text = this.deps.read(STORE_KEY);
      const parsed = text ? (JSON.parse(text) as Partial<Kept>) : null;
      if (parsed && typeof parsed.install === 'string' && /^[0-9a-f]{16}$/.test(parsed.install)) {
        kept = {
          install: parsed.install,
          runs: Number.isInteger(parsed.runs) ? Math.max(0, parsed.runs ?? 0) : 0,
        };
      }
    } catch {
      // A store that cannot be read: a new id.
    }
    kept ??= { install: this.deps.newId(), runs: 0 };
    this.kept = kept;
    this.save(kept);
    return kept;
  }

  private save(kept: Kept): void {
    try {
      this.deps.write(STORE_KEY, JSON.stringify(kept));
    } catch {
      // Not kept: the next visit counts as a new install.
    }
  }
}

/** The collector's address: the build's, or in development `?metrics=<url>` (the e2e spec's). */
export function metricsUrl(search: string, built: string | undefined, dev: boolean): string | null {
  if (built) return built;
  if (!dev) return null;
  return new URLSearchParams(search).get('metrics') || null;
}

async function post(url: string, body: string, closing: boolean): Promise<void> {
  // Plain text: no preflight, and no cookies go with it.
  if (closing && navigator.sendBeacon?.(url, new Blob([body], { type: 'text/plain' }))) return;
  const answer = await fetch(url, {
    method: 'POST',
    body,
    headers: { 'content-type': 'text/plain' },
    credentials: 'omit',
    keepalive: true,
  });
  if (!answer.ok) throw new Error(`metrics: ${answer.status}`);
}

function newId(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(8));
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

/** The game's one instance. */
export const metrics = new Metrics({
  url: metricsUrl(globalThis.location?.search ?? '', import.meta.env.VITE_METRICS_URL, import.meta.env.DEV),
  build: typeof __APP_VERSION__ === 'string' ? __APP_VERSION__ : '0.0.0',
  now: () => Date.now(),
  send: post,
  read: (key) => localStorage.getItem(key),
  write: (key, text) => localStorage.setItem(key, text),
  newId,
});

/** Follows the switch (`watch` calls back on each change), sends what waits each minute and as the page hides. */
export function startMetrics(on: boolean, watch: (changed: (on: boolean) => void) => void): void {
  if (!metrics.available) return;
  metrics.setOn(on);
  watch((now) => metrics.setOn(now));
  setInterval(() => void metrics.flush(), FLUSH_MS);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) void metrics.flush(true);
  });
}
