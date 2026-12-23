// A module turned and mirrored (docs/systems/worldgen.md#orientations): the same cells in one of eight
// orientations, its doors turned with them.
import { Door, type MapModule, MODULE_SIZE } from '@eb/shared/schemas';

/** Quarter turns clockwise. */
export type Turn = 0 | 1 | 2 | 3;

export interface Orientation {
  readonly turn: Turn;
  /** Flipped east to west, before the turn. */
  readonly mirror: boolean;
}

/** All eight, in a fixed order; the first leaves a module as it was drawn. */
export const ORIENTATIONS: readonly Orientation[] = [false, true].flatMap((mirror) =>
  ([0, 1, 2, 3] as const).map((turn) => ({ turn, mirror })),
);

const CLOCKWISE: Record<Door, Door> = { n: 'e', e: 's', s: 'w', w: 'n' };
const MIRRORED: Record<Door, Door> = { n: 'n', e: 'w', s: 's', w: 'e' };

function turnRows(rows: readonly string[]): string[] {
  const last = MODULE_SIZE - 1;
  return rows.map((_, y) => rows.map((_, x) => rows[last - x]?.[y] ?? '#').join(''));
}

/** The module as it lies on the map. Expects a module without `moduleProblems`; the input is not changed. */
export function orientModule(module: MapModule, { turn, mirror }: Orientation): MapModule {
  let cells = mirror ? module.cells.map((row) => [...row].reverse().join('')) : [...module.cells];
  let doors = mirror ? module.doors.map((d) => MIRRORED[d]) : [...module.doors];
  for (let i = 0; i < turn; i++) {
    cells = turnRows(cells);
    doors = doors.map((d) => CLOCKWISE[d]);
  }
  return { ...module, cells, doors: Door.options.filter((d) => doors.includes(d)) };
}
