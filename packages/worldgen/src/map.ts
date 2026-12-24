// The map document (docs/systems/worldgen.md#the-map): what `assembleMap` makes, the simulation collides
// against and the client draws. Plain data; nothing changes it after it is made.
import { type Cell, cellIndex, type GridSize, inBounds } from '@eb/shared';
import { type Door, MODULE_SIZE, type ModuleRole } from '@eb/shared/schemas';
import type { Orientation } from './orient';

/** The codes in `PoolMap.cells`. They are part of a run's hash: never renumber one. */
export const CELL = { open: 0, rock: 1, shallow: 2 } as const;
export type CellCode = (typeof CELL)[keyof typeof CELL];

export const SPOT_KINDS = ['nutrient', 'algae', 'crystal', 'rare'] as const;
export type SpotKind = (typeof SPOT_KINDS)[number];
export const HOME_KINDS = ['organism', 'hunter', 'predator'] as const;
export type HomeKind = (typeof HOME_KINDS)[number];

/** A cell where food or matter grows; the biome says which resource. */
export interface Spot extends Cell {
  readonly kind: SpotKind;
}

/** A cell where organisms live; the biome's populations say which. */
export interface Home extends Cell {
  readonly kind: HomeKind;
}

/** A module where it lies on the map. */
export interface PlacedModule extends Orientation {
  readonly id: string;
  readonly role: ModuleRole;
  readonly col: number;
  readonly row: number;
  /** The doors that met another door, as they lie on the map. */
  readonly open: readonly Door[];
}

export interface PoolMap extends GridSize {
  /** The size in modules. */
  readonly cols: number;
  readonly rows: number;
  /** Row-major cell codes (`CELL`), `width × height` of them. */
  readonly cells: Uint8Array;
  readonly start: Cell;
  readonly goal: Cell;
  /** In row-major order of their cells. */
  readonly spots: readonly Spot[];
  /** In row-major order of their cells. */
  readonly homes: readonly Home[];
  /** Row-major, `cols × rows` of them; null is a place filled with rock. */
  readonly modules: readonly (PlacedModule | null)[];
}

/** The part of a map that says where rock is. */
export interface RockMap extends GridSize {
  readonly cells: ArrayLike<number>;
}

/** Rock, and everything off the map. */
export function isRock(map: RockMap, x: number, y: number): boolean {
  return !inBounds(map, x, y) || map.cells[cellIndex(map, x, y)] === CELL.rock;
}

/** The module a cell belongs to; null off the map and in a place filled with rock. */
export function moduleAt(map: PoolMap, x: number, y: number): PlacedModule | null {
  if (!inBounds(map, x, y)) return null;
  return map.modules[Math.floor(y / MODULE_SIZE) * map.cols + Math.floor(x / MODULE_SIZE)] ?? null;
}

const MARKS = {
  nutrient: 'n',
  algae: 'a',
  crystal: 'c',
  rare: 'r',
  organism: 'o',
  hunter: 'h',
  predator: 'p',
} as const satisfies Record<SpotKind | HomeKind, string>;

/** The map as text in the modules' own legend (`CELL_LEGEND`), a line per row of cells. */
export function printMap(map: PoolMap): string {
  const out = Array.from(
    map.cells,
    (c) => (c === CELL.rock ? '#' : c === CELL.shallow ? '~' : '.') as string,
  );
  for (const s of [...map.spots, ...map.homes]) out[cellIndex(map, s.x, s.y)] = MARKS[s.kind];
  out[cellIndex(map, map.start.x, map.start.y)] = 's';
  out[cellIndex(map, map.goal.x, map.goal.y)] = 'g';
  const lines: string[] = [];
  for (let y = 0; y < map.height; y++) lines.push(out.slice(y * map.width, (y + 1) * map.width).join(''));
  return lines.join('\n');
}
