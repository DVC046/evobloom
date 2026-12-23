# 0013 · Effects and behaviours by primitive

- Status: accepted (2026-12-23) · Supersedes: — · Superseded by: —

## Context

Mutations, organisms and events will grow for years; code that names ids turns each one into a special case.

## Decision

Mutations carry effects as primitives (`stat`, `burst_on_turn`, `magnet`, `regen`, `pulse`, `camouflage`, `diet`),
organisms carry behaviours as primitives (`wander`, `flee`, `hunt`, `territory`, …), events carry effects. The rules match
kinds, tags, roles and families, never ids (a test refuses an id in `game-core` and `worldgen`). Synergies are a content
kind matching tags.

## Consequences

- A new mutation is data unless it needs a new primitive; a new primitive is a small card with tests.
- The Archive, the offer and balance tools read the same primitives.
