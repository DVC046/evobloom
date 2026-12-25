import type { RunSummary } from '@eb/shared/schemas';
import { MetricsBatch } from '@eb/shared/schemas/metrics';
import { describe, expect, it } from 'vitest';
import { Metrics, type MetricsDeps, metricsUrl, QUEUE_MAX, STORE_KEY } from './metrics';

const summary: RunSummary = {
  seed: 7,
  rules: 1,
  body: 'primitive_blob',
  outcome: 'died',
  steps: 5400,
  sizeClass: 2,
  energy: 40,
  biomass: 12,
  choices: 2,
  mutations: [{ id: 'propulsion_tail', rank: 2 }],
  objective: { done: 1, of: 3 },
  eaten: [{ id: 'nutrient_cell', count: 4, biomass: 3 }],
  hurtBy: [{ id: 'basic_predator', hits: 3, damage: 31.25 }],
  killedBy: 'basic_predator',
  discoveries: ['nutrient_cell', 'basic_predator'],
};

function setup(over: Partial<MetricsDeps> = {}) {
  const store = new Map<string, string>();
  const sent: string[] = [];
  let fail = false;
  let clock = 1_000;
  const metrics = new Metrics({
    url: 'https://collector.test/m',
    build: '0.1.0',
    now: () => (clock += 1000),
    send: (_url, body) => {
      if (fail) throw new Error('offline');
      sent.push(body);
    },
    read: (key) => store.get(key) ?? null,
    write: (key, text) => void store.set(key, text),
    newId: () => '0123456789abcdef',
    ...over,
  });
  const batches = () => sent.map((s) => MetricsBatch.parse(JSON.parse(s)));
  return { metrics, store, sent, batches, failing: (f: boolean) => (fail = f) };
}

describe('playtest metrics', () => {
  it('makes, keeps and sends nothing before the switch', async () => {
    const { metrics, store, sent } = setup();
    const run = {};
    metrics.runStarted(run, true);
    metrics.runEnded(summary, ['nutrient_cell']);
    await metrics.flush(true);
    expect(sent).toEqual([]);
    expect(store.size).toBe(0);
    expect(metrics.waiting).toEqual([]);
  });

  it('sends a run in one batch the collector accepts, counting each run once', async () => {
    const { metrics, store, batches } = setup();
    metrics.setOn(true);
    const run = {};
    metrics.runStarted(run, true);
    metrics.runStarted(run, true);
    metrics.runEnded(summary, ['basic_predator']);
    await metrics.flush();
    const [batch] = batches();
    expect(batch?.install).toBe('0123456789abcdef');
    expect(batch?.events.map((e) => e.type)).toEqual(['opened', 'run_started', 'run_ended']);
    expect(batch?.events[2]).toMatchObject({
      run: 1,
      outcome: 'died',
      seconds: 90,
      found: ['basic_predator'],
    });
    expect(JSON.parse(store.get(STORE_KEY) ?? '')).toEqual({ install: '0123456789abcdef', runs: 1 });
  });

  it('keeps what failed for later, within its room, and never throws', async () => {
    const { metrics, failing, batches } = setup();
    failing(true);
    metrics.setOn(true);
    for (let i = 0; i < QUEUE_MAX + 20; i++) metrics.runStarted({}, false);
    await expect(metrics.flush()).resolves.toBeUndefined();
    expect(metrics.waiting.length).toBe(QUEUE_MAX);
    failing(false);
    await metrics.flush();
    expect(metrics.waiting).toEqual([]);
    expect(batches().flatMap((b) => b.events).length).toBe(QUEUE_MAX);
  });

  it('forgets what waits when the switch goes off', () => {
    const { metrics, failing } = setup();
    failing(true);
    metrics.setOn(true);
    metrics.runStarted({}, false);
    metrics.setOn(false);
    expect(metrics.waiting).toEqual([]);
  });

  it('keeps the install across visits, and a store that throws only costs the id', async () => {
    const first = setup();
    first.metrics.setOn(true);
    first.metrics.runStarted({}, true);
    const again = setup({ read: (k) => first.store.get(k) ?? null, newId: () => 'ffffffffffffffff' });
    again.metrics.setOn(true);
    again.metrics.runStarted({}, false);
    await again.metrics.flush();
    expect(again.batches()[0]).toMatchObject({ install: '0123456789abcdef', events: [{}, { run: 2 }] });

    const broken = setup({
      read: () => {
        throw new Error('blocked');
      },
      write: () => {
        throw new Error('blocked');
      },
    });
    broken.metrics.setOn(true);
    await broken.metrics.flush();
    expect(broken.batches()).toHaveLength(1);
  });

  it('has nowhere to send without an address: no switch', () => {
    const { metrics } = setup({ url: null });
    metrics.setOn(true);
    expect(metrics.available).toBe(false);
    expect(metrics.waiting).toEqual([]);
    expect(metricsUrl('?metrics=http://x.test/m', undefined, false)).toBeNull();
    expect(metricsUrl('?metrics=http://x.test/m', undefined, true)).toBe('http://x.test/m');
    expect(metricsUrl('', 'https://c.test', false)).toBe('https://c.test');
  });
});
