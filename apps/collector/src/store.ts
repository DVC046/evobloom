// What the collector keeps (docs/systems/metrics.md#the-collector): each batch that passes the schema, as one line of
// `<dir>/<day>.ndjson`, with the day it came and nothing of who sent it (no address, no browser).
import { appendFileSync, existsSync, mkdirSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { MetricsBatch } from '@eb/shared/schemas/metrics';

/** The repository's `.data/metrics` (gitignored). */
export const DEFAULT_DIR = fileURLToPath(new URL('../../../.data/metrics', import.meta.url));

/** A batch as it is kept. */
export interface KeptBatch extends MetricsBatch {
  /** `YYYY-MM-DD` (UTC), the day it came. */
  received: string;
}

/** Checks a body and keeps it: false when it is not a batch. */
export function keepBatch(dir: string, body: string, now: Date): boolean {
  let parsed: unknown;
  try {
    parsed = JSON.parse(body);
  } catch {
    return false;
  }
  const batch = MetricsBatch.safeParse(parsed);
  if (!batch.success) return false;
  const received = now.toISOString().slice(0, 10);
  mkdirSync(dir, { recursive: true });
  appendFileSync(join(dir, `${received}.ndjson`), `${JSON.stringify({ received, ...batch.data })}\n`);
  return true;
}

/** Every batch kept in `dir`, the oldest day first; a line that does not read is passed by. */
export function readBatches(dir: string): KeptBatch[] {
  if (!existsSync(dir)) return [];
  const files = readdirSync(dir)
    .filter((f) => /^\d{4}-\d{2}-\d{2}\.ndjson$/.test(f))
    .sort();
  const batches: KeptBatch[] = [];
  for (const file of files) {
    for (const line of readFileSync(join(dir, file), 'utf8').split('\n')) {
      if (!line.trim()) continue;
      try {
        const { received, ...rest } = JSON.parse(line) as KeptBatch;
        const batch = MetricsBatch.safeParse(rest);
        if (batch.success) batches.push({ received, ...batch.data });
      } catch {
        // A line cut short as the collector stopped.
      }
    }
  }
  return batches;
}
