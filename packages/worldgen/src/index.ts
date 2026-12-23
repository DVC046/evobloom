// The map (docs/systems/worldgen.md): hand-made modules of a biome joined into a pool of cells, with its
// spots, its start and its goal (ADR 0012). Headless and deterministic. The seeded generator arrives with
// card M3.A4, its fairness rules with M3.A5.
export * from './assemble';
export * from './map';
export * from './orient';
export * from './reach';
export * from './samples';
