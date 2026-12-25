// A simulated week of playtesters (the card's proof that every metric comes out): installs that come back some days,
// play runs that end every way, and send their events in batches as the client would, built with the same helper.
import { Rng } from '@eb/shared';
import type { RunSummary } from '@eb/shared/schemas';
import {
  BATCH_MAX,
  METRICS_VERSION,
  type MetricEvent,
  type MetricsBatch,
  runEndedOf,
} from '@eb/shared/schemas/metrics';
import { DAY_MS } from './report';

export interface WeekContent {
  readonly mutations: readonly string[];
  /** What can hurt, and kill. */
  readonly hunters: readonly string[];
  /** What can be discovered; the rare ones among them too. */
  readonly found: readonly string[];
}

const START = Date.UTC(2027, 0, 4, 8);

export function simulateWeek(seed: string, installs: number, content: WeekContent): MetricsBatch[] {
  const rng = new Rng(seed);
  const batches: MetricsBatch[] = [];
  for (let n = 0; n < installs; n++) {
    const player = rng.fork(`install/${n}`);
    const install = Array.from({ length: 16 }, () => player.int(0, 15).toString(16)).join('');
    const keen = player.range(0.1, 0.8);
    let runs = 0;
    for (let day = 0; day <= 7; day++) {
      if (day > 0 && !player.chance(keen / day ** 0.5)) continue;
      let at = START + day * DAY_MS + player.int(0, 12) * 3_600_000 + n * 1000;
      const events: MetricEvent[] = [{ type: 'opened', at }];
      const sessionRuns = player.int(1, 4);
      for (let r = 0; r < sessionRuns; r++) {
        runs += 1;
        at += 2000;
        events.push({ type: 'run_started', at, run: runs, first: runs === 1 });
        const outcome = player.weighted(['goal', 'died', 'quit', 'closed'] as const, [4, 3.5, 1.5, 1]);
        const steps = player.int(40, 200) * 60;
        at += steps * (1000 / 60);
        if (outcome === 'closed') break;
        const choices = player.chance(0.9) ? player.int(1, 4) : 0;
        const mutations = Array.from({ length: Math.min(choices, 3) }, () => ({
          id: player.pick(content.mutations),
          rank: 1,
        }));
        const hunter = player.pick(content.hunters);
        const summary: RunSummary = {
          seed: player.int(0, 1000),
          rules: 1,
          body: 'body',
          outcome,
          steps,
          sizeClass: player.int(1, 3),
          energy: player.int(0, 100),
          biomass: player.int(0, 30),
          choices,
          mutations,
          objective: { done: outcome === 'goal' ? 3 : player.int(0, 2), of: 3 },
          eaten: [],
          hurtBy: player.chance(0.8) ? [{ id: hunter, hits: 2, damage: player.range(5, 60) }] : [],
          killedBy: outcome === 'died' ? hunter : null,
          discoveries: [],
        };
        const found = content.found.filter(() => player.chance(0.15));
        events.push(runEndedOf(summary, found, runs, at));
      }
      for (let i = 0; i < events.length; i += BATCH_MAX) {
        batches.push({ v: METRICS_VERSION, install, build: '0.1.0', events: events.slice(i, i + BATCH_MAX) });
      }
    }
  }
  return batches;
}
