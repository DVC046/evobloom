# 0003 · Schemas are the truth, content is data

- Status: accepted (2026-12-23) · Supersedes: — · Superseded by: —

## Context

Several people and AI sessions add organisms, mutations, modules and events at once. Hand-registered content and duplicated
types drift; balance needs numbers in one place.

## Decision

Every kind of content is JSON in `packages/game-data/data/<kind>/`, validated by Zod schemas in
`packages/shared/src/schemas`; the registry and JSON Schemas are generated (`pnpm gen`). Cross-references are checked by
`pnpm content:validate`. Published ids are never renamed or deleted.

## Consequences

- A new organism or mutation is a data change with a validator, not a code change (with ADR 0013).
- Change the schema first, then the data; floors like the warning minimum live in the schema.
- Content reaches the simulation as an argument, so tests use their own small content.
