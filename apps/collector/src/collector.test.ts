import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { MUTATIONS, ORGANISMS } from '@eb/game-data';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { reportContent } from './content';
import { report, table } from './report';
import { createCollector } from './server';
import { simulateWeek } from './simulate';
import { readBatches } from './store';

const dir = mkdtempSync(join(tmpdir(), 'eb-collector-'));
const server = createCollector(dir, () => new Date(Date.UTC(2027, 0, 5)));
let url = '';

beforeAll(async () => {
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
  url = `http://127.0.0.1:${(server.address() as AddressInfo).port}/`;
});
afterAll(() => {
  server.close();
  rmSync(dir, { recursive: true, force: true });
});

const post = (body: string) =>
  fetch(url, { method: 'POST', body, headers: { 'content-type': 'text/plain' } }).then((r) => r.status);

describe('the collector', () => {
  it('gives every metric a value from a simulated week, kept without addresses', async () => {
    const content = reportContent();
    const week = simulateWeek('week', 80, {
      mutations: MUTATIONS.map((m) => m.id),
      hunters: ORGANISMS.filter((o) => o.role === 'hunter' || o.role === 'predator').map((o) => o.id),
      found: ORGANISMS.map((o) => o.id),
    });
    for (const batch of week) expect(await post(JSON.stringify(batch))).toBe(204);

    const kept = readFileSync(join(dir, readdirSync(dir)[0] ?? ''), 'utf8');
    expect(kept).not.toMatch(/127\.0\.0\.1|::1|user-agent|node/i);
    const rows = report(readBatches(dir), content);
    const empty = rows.filter((r) => r.n === 0 || r.value === '—');
    expect(empty, table(empty)).toEqual([]);
    expect(rows.find((r) => r.metric.includes('D7'))?.n).toBeGreaterThan(0);
  });

  it('refuses what is not a batch, and anything personal a batch could carry', async () => {
    const batch = { v: 1, install: '0123456789abcdef', build: '0.1.0', events: [{ type: 'opened', at: 1 }] };
    expect(await post('not json')).toBe(400);
    expect(await post(JSON.stringify({ ...batch, name: 'Ana' }))).toBe(400);
    expect(await post(JSON.stringify({ ...batch, events: [{ type: 'opened', at: 1, note: 'hi' }] }))).toBe(
      400,
    );
    expect(await post(JSON.stringify({ ...batch, install: 'ana@example.com' }))).toBe(400);
    expect(await post('x'.repeat(70_000))).toBe(413);
    const preflight = await fetch(url, { method: 'OPTIONS' });
    expect(preflight.status).toBe(204);
    expect(preflight.headers.get('access-control-allow-origin')).toBe('*');
  });
});
