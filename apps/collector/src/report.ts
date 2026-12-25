// `pnpm metrics`: the table of targets (docs/game/10-design-guidance.md#what-we-measure) with the values the kept
// batches give. Each row says what it counts and of how many (`n`); a row with nothing to count shows a dash.
import type { MetricEvent } from '@eb/shared/schemas/metrics';
import type { KeptBatch } from './store';

type Started = Extract<MetricEvent, { type: 'run_started' }>;
type Ended = Extract<MetricEvent, { type: 'run_ended' }>;

export const DAY_MS = 86_400_000;

/** What the report needs of the content: each mutation's family, and which ids are rare. */
export interface ReportContent {
  readonly mutations: readonly { readonly id: string; readonly family: string }[];
  readonly rare: ReadonlySet<string>;
}

export interface Row {
  readonly metric: string;
  readonly target: string;
  readonly value: string;
  /** How many it was counted over. */
  readonly n: number;
}

interface Install {
  first: number;
  /** Days since the first event on which it sent anything. */
  days: Set<number>;
  started: Started[];
  ended: Ended[];
}

function installsOf(batches: readonly KeptBatch[]): Install[] {
  const byId = new Map<string, MetricEvent[]>();
  for (const batch of batches) {
    const events = byId.get(batch.install) ?? [];
    events.push(...batch.events);
    byId.set(batch.install, events);
  }
  return [...byId.values()].map((events) => {
    events.sort((a, b) => a.at - b.at);
    const first = events[0]?.at ?? 0;
    return {
      first,
      days: new Set(events.map((e) => Math.floor((e.at - first) / DAY_MS))),
      started: events.filter((e): e is Started => e.type === 'run_started'),
      ended: events.filter((e): e is Ended => e.type === 'run_ended'),
    };
  });
}

const percent = (part: number, whole: number) =>
  whole === 0 ? '—' : `${Math.round((100 * part) / whole)} %`;
const played = (e: Ended) => e.outcome !== 'quit';

function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? (sorted[mid] ?? 0) : ((sorted[mid - 1] ?? 0) + (sorted[mid] ?? 0)) / 2;
}

/** The most frequent keys, each with its share of the total. */
function top(weights: Map<string, number>, count: number): string {
  const total = [...weights.values()].reduce((a, b) => a + b, 0);
  if (total === 0) return '—';
  return [...weights]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, count)
    .map(([id, w]) => `${id} ${percent(w, total)}`)
    .join(' · ');
}

function share(metric: string, target: string, part: number, whole: number): Row {
  return { metric, target, value: percent(part, whole), n: whole };
}

export function report(batches: readonly KeptBatch[], content: ReportContent): Row[] {
  const installs = installsOf(batches);
  const newest = Math.max(0, ...batches.flatMap((b) => b.events.map((e) => e.at)));
  const ended = installs.flatMap((i) => i.ended);
  const familyOf = new Map(content.mutations.map((m) => [m.id, m.family]));

  const firsts = installs.flatMap((i) => {
    const start = i.started.find((s) => s.first);
    return start ? [i.ended.find((e) => e.run === start.run) ?? null] : [];
  });
  const firstEnded = firsts.filter((e): e is Ended => e !== null);
  const withRuns = installs.filter((i) => i.ended.length > 0);
  const lengths = ended.filter(played).map((e) => e.seconds);
  const retained = (day: number) => {
    const eligible = installs.filter((i) => newest >= i.first + day * DAY_MS);
    return [eligible.filter((i) => i.days.has(day)).length, eligible.length] as const;
  };
  const many = installs.filter((i) => i.ended.filter((e) => e.choices > 0).length >= 3);
  const builds = (i: Install) => i.ended.filter((e) => e.choices > 0).map((e) => e.mutations[0]?.id ?? '');

  const chosen = new Map<string, number>();
  const runsWithChoice = ended.filter((e) => e.choices > 0);
  for (const e of runsWithChoice)
    for (const id of new Set(e.mutations.map((m) => m.id))) chosen.set(id, (chosen.get(id) ?? 0) + 1);
  const harm = new Map<string, number>();
  for (const e of ended) for (const h of e.hurtBy) harm.set(h.id, (harm.get(h.id) ?? 0) + h.damage);
  const killers = new Map<string, number>();
  const died = ended.filter((e) => e.outcome === 'died');
  for (const e of died) if (e.killedBy) killers.set(e.killedBy, (killers.get(e.killedBy) ?? 0) + 1);
  const never = content.mutations.filter((m) => !chosen.has(m.id)).map((m) => m.id);

  return [
    {
      metric: 'Installs that sent anything',
      target: '—',
      value: String(installs.length),
      n: installs.length,
    },
    share(
      'First run played to its end (goal or dissolved)',
      '75 %',
      firstEnded.filter(played).length,
      firsts.length,
    ),
    share(
      'First run with a mutation chosen',
      '85 %',
      firstEnded.filter((e) => e.choices > 0).length,
      firstEnded.length,
    ),
    share(
      'A rare discovery in the first five runs',
      'early',
      withRuns.filter((i) => i.ended.slice(0, 5).some((e) => e.found.some((id) => content.rare.has(id))))
        .length,
      withRuns.length,
    ),
    {
      metric: 'Runs of 1–3 minutes (goal or dissolved)',
      target: '1–3 min',
      value:
        lengths.length === 0
          ? '—'
          : `${percent(lengths.filter((s) => s >= 60 && s <= 180).length, lengths.length)} (median ${Math.round(median(lengths))} s)`,
      n: lengths.length,
    },
    share(
      'Another run tried',
      '60 %+',
      installs.filter((i) => i.started.length >= 2).length,
      installs.filter((i) => i.started.length >= 1).length,
    ),
    share('Back on day 1 (D1)', '35 %', ...retained(1)),
    share('Back on day 7 (D7)', '12 %', ...retained(7)),
    share(
      'Two families or more (3+ runs with a choice)',
      'most',
      many.filter(
        (i) => new Set(i.ended.flatMap((e) => e.mutations.map((m) => familyOf.get(m.id) ?? m.id))).size >= 2,
      ).length,
      many.length,
    ),
    share(
      'The same first mutation every run (3+ runs)',
      'few',
      many.filter((i) => new Set(builds(i)).size === 1).length,
      many.length,
    ),
    {
      metric: 'Discoveries new to the archive, a run',
      target: '—',
      value:
        ended.length === 0 ? '—' : (ended.reduce((a, e) => a + e.found.length, 0) / ended.length).toFixed(1),
      n: ended.length,
    },
    ...content.mutations.map((m) =>
      share(`Chosen: ${m.id} (${m.family})`, '—', chosen.get(m.id) ?? 0, runsWithChoice.length),
    ),
    {
      metric: 'Never chosen',
      target: 'none',
      value: runsWithChoice.length === 0 ? '—' : never.join(', ') || 'none',
      n: runsWithChoice.length,
    },
    {
      metric: 'Health lost to',
      target: '—',
      value: top(harm, 3),
      n: ended.filter((e) => e.hurtBy.length > 0).length,
    },
    { metric: 'Dissolved by', target: '—', value: top(killers, 3), n: died.length },
  ];
}

/** The rows as a table for the terminal. */
export function table(rows: readonly Row[]): string {
  const head = { metric: 'Metric', target: 'Target', value: 'Value', n: 'n' };
  const all = [head, ...rows.map((r) => ({ ...r, n: String(r.n) }))];
  const width = (key: keyof typeof head) => Math.max(...all.map((r) => r[key].length));
  const [m, t, v] = [width('metric'), width('target'), width('value')];
  const line = (r: (typeof all)[number]) =>
    `${r.metric.padEnd(m)}  ${r.target.padEnd(t)}  ${r.value.padEnd(v)}  ${r.n}`.trimEnd();
  return [
    line(head),
    `${'─'.repeat(m)}  ${'─'.repeat(t)}  ${'─'.repeat(v)}  ${'─'.repeat(3)}`,
    ...rows.map((r) => line({ ...r, n: String(r.n) })),
  ].join('\n');
}
