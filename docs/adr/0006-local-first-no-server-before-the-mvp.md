# 0006 · Local-first: no server before the MVP

- Status: accepted (2026-12-23) · Supersedes: — · Superseded by: —

## Context

The concept advises keeping the MVP offline and adding accounts, cloud saves and daily challenges later. A server costs
running money, security work and a whole lane before the fun is proven.

## Decision

No server and no account before the MVP. The profile (archive, research, Insight, species, settings) lives on the device
behind the host seam (`packages/host`, ADR 0023). Online modes (daily ecosystem, cloud saves, showcases) come in M9 with a
remote host and a Node + PostgreSQL server.

## Consequences

- The MVP is a static site; release is copying files (M5.D4).
- Nothing is trusted or judged yet; a run's result is computed locally. Leaderboards wait for M9, when a server replays
  logs (ADR 0002).
- Export and import of the profile replace cloud saves until then (M4.D1).
