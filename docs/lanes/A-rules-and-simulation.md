# Lane A · Rules and simulation

The game without a picture: `packages/game-core` (the world, the step, the creature, mutations, organisms, events, the
objective, scripted players), `packages/worldgen` (modules → a map, fairness checks), the rules in
`packages/shared/src/rules`, and the data of what it builds (schemas first).

**Owns:** `packages/game-core/**`, `packages/worldgen/**`, `packages/shared/src/rules/**` (except `assets.ts`),
`packages/game-data/data/{bodies,mutations,organisms,resources,events,biomes,modules,objectives,synergies,research,lessons}`.
**Shared hubs** (additive edits, fresh read first): `packages/game-core/src/step.ts` (one line per system),
`packages/shared/src/schemas/content.ts`, `tools/validation/src/kinds.ts` (one entry per kind), `references.ts`.

**Golden rules that bite here:** headless; determinism (no `Math.random`, `Math.sin`, dates; loops in stable order, never
over an object's keys or a `Set` filled in changing order); whole steps for every duration; content as data (no tuning
number in code, no content id in code: match kinds, tags, roles and families, ADR 0013); events out, never a call into the
interface. Content reaches `game-core` and `worldgen` as an argument, not by importing `@eb/game-data`. Fair by
construction: every attack warns ≥ 30 steps, every event ≥ 180 (docs/game/07-fairness.md).

**When a golden hash changes:** on purpose → raise `RULES_VERSION`, re-pin, say why in the commit. Not on purpose → it is
a bug, even when all other tests pass.

**Models to look at** (beside this repository; read, never edit): `underkeep/packages/game-core` for the 60 Hz step, the log,
circles on a grid and scripted players; `verdant_crown` for rules as pure functions. Ours adds many small organisms: plain
typed arrays and a spatial hash, no ECS library.

**Verify:** `pnpm -F @eb/game-core exec vitest run <file>` while working, `pnpm quick` after each step, slow tests at the end
of a mechanic. Prefer properties ("never inside rock", "every attack warned") and golden runs to examples.

**Docs you keep:** `docs/systems/simulation.md`, `worldgen.md`, `creature.md`, `ecosystem.md`; the tables of GDD 03–09 when a
number changes.

**Talks to:** B through state names, sockets and radii (a clip is as long as the data says) · C through events and the HUD
projection · D through `run`, the run summary and the profile's rules (Insight).
