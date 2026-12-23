# 0002 · A deterministic 60 Hz simulation from a seed

- Status: accepted (2026-12-23) · Supersedes: — · Superseded by: —

## Context

The concept wants seeded runs for bug reports and daily challenges, replays, and an ecosystem that is surprising but fair.
Fairness rules ("every attack warns") need a simulation that tests can run thousands of times without a browser.

## Decision

The game runs in `packages/game-core` as a fixed 60 Hz step over plain state, with no clock: a run is (rules version,
content, seed, input log). Floats only with `+ − × ÷ sqrt` and our own trigonometry; randomness only from named `Rng`
forks of the seed; the client interpolates for drawing and never writes the world.

## Consequences

- A bug is a file: seed and log reproduce it exactly, in the browser and in Node.
- Scripted players and slow tests can play thousands of runs (balance, fairness).
- A daily ecosystem and a server that checks results later need no new design.
- Every change that alters a run bumps `RULES_VERSION` and its golden hashes, on purpose.
