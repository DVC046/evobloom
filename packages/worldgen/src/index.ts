// The map (docs/systems/worldgen.md): hand-made modules of a biome joined into a pool of cells, with its
// spots, its start and its goal (ADR 0012). Headless and deterministic. `generateMap` makes one from a
// seed; `poolProblems` says why a map would be unfair.
export * from './assemble';
export * from './fair';
export * from './generate';
export * from './map';
export * from './orient';
export * from './reach';
export * from './samples';
