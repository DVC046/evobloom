import { isSolid } from '../move/circle';
import type { WorldMap } from '../world';

/** How far apart the looks along a line are (u). */
const LOOK = 0.25;

/** Is there open water all along the straight line between two places? */
export function sees(map: WorldMap, x: number, y: number, toX: number, toY: number): boolean {
  const dx = toX - x;
  const dy = toY - y;
  const looks = Math.ceil(Math.sqrt(dx * dx + dy * dy) / LOOK);
  for (let i = 0; i <= looks; i++) {
    const part = looks === 0 ? 0 : i / looks;
    if (isSolid(map, Math.floor(x + dx * part), Math.floor(y + dy * part))) return false;
  }
  return true;
}
