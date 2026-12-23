// Modules joined into a map (docs/systems/worldgen.md#assembling). The layout is given: which module lies
// where and how it is turned. What is wrong comes back as problems, never as a throw.
import type { Cell } from '@eb/shared';
import {
  CELL_LEGEND,
  type CellMark,
  DOOR_SPAN,
  type Door,
  type MapModule,
  MODULE_SIZE,
  moduleProblems,
} from '@eb/shared/schemas';
import { CELL, HOME_KINDS, type Home, type PlacedModule, type PoolMap, SPOT_KINDS, type Spot } from './map';
import { type Orientation, orientModule } from './orient';

export interface Place extends Partial<Orientation> {
  readonly module: MapModule;
}

/** Rows of places, all of one length; null is filled with rock. */
export type Layout = readonly (readonly (Place | null)[])[];

/** A door closed with rock because no door met it. */
export interface SealedDoor {
  readonly module: string;
  readonly col: number;
  readonly row: number;
  /** As it lies on the map. */
  readonly door: Door;
  /** What it faced: the map's `edge`, a place filled with rock (`empty`), or a module with no door there (`wall`). */
  readonly faced: 'edge' | 'empty' | 'wall';
}

export interface Assembly {
  /** Null exactly when there are problems. */
  readonly map: PoolMap | null;
  readonly problems: readonly string[];
  /** Expected, not a problem: a map's outer doors are always sealed. */
  readonly sealed: readonly SealedDoor[];
}

/** Where each door leads, and the door that meets it there. */
export const FACING: Record<Door, { dx: number; dy: number; meets: Door }> = {
  n: { dx: 0, dy: -1, meets: 's' },
  e: { dx: 1, dy: 0, meets: 'w' },
  s: { dx: 0, dy: 1, meets: 'n' },
  w: { dx: -1, dy: 0, meets: 'e' },
};

/** The border cells of a door, in module coordinates. */
function doorCells(door: Door): Cell[] {
  const last = MODULE_SIZE - 1;
  return DOOR_SPAN.map((i) => {
    if (door === 'n') return { x: i, y: 0 };
    if (door === 's') return { x: i, y: last };
    return door === 'w' ? { x: 0, y: i } : { x: last, y: i };
  });
}

function layoutProblems(layout: Layout): string[] {
  const problems: string[] = [];
  const cols = layout[0]?.length ?? 0;
  if (cols === 0) return ['the layout is empty'];
  layout.forEach((places, row) => {
    if (places.length !== cols) problems.push(`layout row ${row} has ${places.length} places, not ${cols}`);
    places.forEach((place, col) => {
      if (!place) return;
      for (const p of moduleProblems(place.module))
        problems.push(`module ${place.module.id} at (${col}, ${row}): ${p}`);
    });
  });
  return problems;
}

export function assembleMap(layout: Layout): Assembly {
  const problems = layoutProblems(layout);
  if (problems.length) return { map: null, problems, sealed: [] };

  const rows = layout.length;
  const cols = layout[0]?.length ?? 0;
  const width = cols * MODULE_SIZE;
  const height = rows * MODULE_SIZE;
  const turned = layout.map((places) =>
    places.map((place) => {
      if (!place) return null;
      const orientation: Orientation = { turn: place.turn ?? 0, mirror: place.mirror ?? false };
      return { orientation, module: orientModule(place.module, orientation) };
    }),
  );

  // Doors first: what is sealed is rock before any mark is read.
  const marks: string[] = new Array(width * height).fill('#');
  const modules: (PlacedModule | null)[] = [];
  const sealed: SealedDoor[] = [];
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      const here = turned[row]?.[col];
      if (!here) {
        modules.push(null);
        continue;
      }
      const { module, orientation } = here;
      const index = (x: number, y: number) => (row * MODULE_SIZE + y) * width + col * MODULE_SIZE + x;
      module.cells.forEach((line, y) => {
        [...line].forEach((mark, x) => {
          marks[index(x, y)] = mark;
        });
      });
      const open: Door[] = [];
      for (const door of module.doors) {
        const { dx, dy, meets } = FACING[door];
        const next = turned[row + dy]?.[col + dx];
        if (next?.module.doors.includes(meets)) {
          open.push(door);
          continue;
        }
        const faced = next ? 'wall' : next === null ? 'empty' : 'edge';
        sealed.push({ module: module.id, col, row, door, faced });
        for (const c of doorCells(door)) marks[index(c.x, c.y)] = '#';
      }
      modules.push({ id: module.id, role: module.role, col, row, ...orientation, open });
    }
  }

  const cells = new Uint8Array(width * height);
  const spots: Spot[] = [];
  const homes: Home[] = [];
  const starts: Cell[] = [];
  const goals: Cell[] = [];
  marks.forEach((mark, i) => {
    const at = { x: i % width, y: Math.floor(i / width) };
    const is = CELL_LEGEND[mark as CellMark];
    cells[i] = is === 'rock' ? CELL.rock : is === 'shallow' ? CELL.shallow : CELL.open;
    if (is === 'start') starts.push(at);
    if (is === 'goal') goals.push(at);
    const spot = SPOT_KINDS.find((k) => k === is);
    if (spot) spots.push({ kind: spot, ...at });
    const home = HOME_KINDS.find((k) => k === is);
    if (home) homes.push({ kind: home, ...at });
  });

  const [start] = starts;
  const [goal] = goals;
  if (starts.length !== 1) problems.push(`the map has ${starts.length} starts, not 1`);
  if (goals.length !== 1) problems.push(`the map has ${goals.length} goals, not 1`);
  if (!start || !goal || problems.length) return { map: null, problems, sealed };
  return { map: { width, height, cols, rows, cells, start, goal, spots, homes, modules }, problems, sealed };
}
