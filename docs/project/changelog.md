# Changelog

One line per card or piece of work, newest last: `- YYYY-MM-DD <card or area> (<name>): what, numbers`.
Append only (git merges it by union); read by grep; rotated to archive/ at each milestone gate.

- 2026-12-23 M0.D0a (dvc046): The repository and the tooling, from underkeep: pnpm workspace, Turborepo, TypeScript 7, Biome, Vitest, the board (`pnpm work`), sync, quick, quiet, the pre-push hook, generation and validation, CI by hand, the skills.
- 2026-12-23 M0.D0b (dvc046): The GDD (16 chapters), the Compendium (creature, organisms, pool, effects, UI and audio: now, redesign, image and 3D prompts), the technical design, 23 ADRs, four lane briefs, the cards of M0–M5 and the outline beyond.
- 2026-12-23 M0.D0c (dvc046): Schemas and the MVP's content as data (98 text keys), worldgen, game-core and host as empty packages, the client shell (kit, four layouts, the title pool, settings, gallery), e2e on five screens and WebGL 2.
- 2026-12-23 milestones (dvc046): Nothing waits on the director before the MVP: each planning card (M2.G0 to M5.G0) needs the previous milestone's work cards, not its gate; M5.D4 releases to a local static host behind an adapter, the real deploy is on M5.G1, which needs every gate. The remote is github.com/DVC046/evobloom.
- 2026-12-23 M0.A1 (dvc046-2): game-core has createWorld, step with its ordered empty systems, InputFrame with quantizing and packing, the event buffer, hashWorld and RULES_VERSION 1. Equal seeds and frames give equal hashes over 10,000 steps, one changed frame changes it, the golden hash is pinned (17 tests, in Node). A source rule refuses the clock and engine-rounded math. docs/systems/simulation.md written.
- 2026-12-23 M0.A2 (dvc046-2): The map (worldgen): PoolMap, assembleMap for a fixed layout of turned and mirrored modules, sealed doors reported, problems instead of throws, reachability by radius, the first pool (start, basin, garden, goal; two ways round). The Blob reaches its goal at every size. Found: the largest Blob cannot pass between some doors of four modules; M3.B1 mends them.
