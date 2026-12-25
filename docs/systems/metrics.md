# Playtest metrics

Opt-in, anonymous, for the playtest only (technical-design.md#privacy, ADR 0006: no server the game needs). What is
measured and why: docs/game/10-design-guidance.md#what-we-measure.

## The events

`packages/shared/src/schemas/metrics.ts`, version 1. Three events, no free text, nothing personal:

| Event | Carries |
| ----- | ------- |
| `opened` | when (ms, UTC): the game opened with the switch on, or the switch was turned on |
| `run_started` | when, the install's run count, whether it is the profile's very first run (`counted` is empty) |
| `run_ended` | when, run count, outcome, seconds, size class, cards taken, mutations and ranks, damage by what dealt it, what killed it, what the run added to the archive (`runEndedOf(summary, found, …)`) |

A batch (`MetricsBatch`) adds a random id per install (16 hex digits, made when the switch is first turned on, kept in
`localStorage['eb.metrics']` with the run count, never in the profile's file) and the game's version. Up to 50 events.

## The client

`apps/client/src/platform/metrics.ts`: `Metrics`, one instance, wired in `main.tsx` (`startMetrics` follows
`settings.metrics`), `RunScreen` (`runStarted`, once a session) and `platform/host.ts`'s `recordRun` (`runEnded`; a run counted
before is not sent again).

- **Nothing before the switch:** off, no id is made, nothing is queued, kept or sent. Turning it off drops what waits.
- **Where:** `VITE_METRICS_URL` at build time; in development also `?metrics=<url>`. Without one, Settings shows no switch.
- **When:** at a run's end, every minute, at 50 waiting, and as the page hides (`sendBeacon`). A POST of plain text, no cookies,
  no preflight.
- **Losing is fine:** a failed send keeps up to 200 events for the next try, the oldest dropped first; nothing throws, play never waits.
- Dev handle: `window.__game.metrics()` → `{ active, waiting }`.

Settings' **Playtest** group (from the title, not in a run): the switch and one line per event type
(`ui.settings.metrics_sends.<type>`). A new event type needs its line there.

## The collector

`apps/collector` (`@eb/collector`), a tool for the playtest: `pnpm collector [--port 5480] [--dir <dir>]` takes POSTs from any
origin, checks each body against `MetricsBatch` (a field more is refused: 400; over 64 kB: 413) and appends it to
`<dir>/<YYYY-MM-DD>.ndjson` (UTC) with the day it came: no address, no header, nothing logged. Default dir: `.data/metrics/`
(gitignored). Build the game for the playtest with `VITE_METRICS_URL=http://<host>:5480/`.

`pnpm metrics [dir]` prints the table of targets: first run played to its end (75 %), a mutation chosen in the first run (85 %),
a rare discovery in the first five runs, runs of 1–3 minutes (and the median), another run tried (60 %+), D1 (35 %) and D7 (12 %),
two families or more, the same first mutation every run, discoveries a run, each mutation's pick rate and those never chosen, what
takes health and what dissolves. Each row has its `n`. Day *d* counts 24-hour windows from an install's first event; an install
counts for D*d* once the data reaches its day *d*. "Rare": mutations and organisms of rarity rare or ancient.

`collector.test.ts` sends a simulated week (`simulate.ts`, 80 installs, events built with the client's own `runEndedOf`) through
the server and checks every row has a value and the files hold no address. `e2e/specs/metrics.spec.ts`: nothing kept or sent before
the switch, a run's batch after it. The wording and the data are reviewed before strangers are asked (M5.G1).
