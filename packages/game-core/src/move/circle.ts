// A circle against the map's rock (ADR 0014, docs/systems/creature.md#rock). Creatures and organisms move
// through `moveCircle` only. Off the map is rock.
import { STEPS_PER_SECOND } from '@eb/shared/schemas';
import { CELL } from '@eb/worldgen';
import type { WorldMap } from '../world';

/** Something round that moves: its centre (u), its velocity (u per second), its radius (u). */
export interface Mover {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
}

/** The longest move in one step (u), whatever the speed: 15 u per second. */
export const MAX_MOVE = 0.25;
/** An overlap this small (u) counts as touching, so a body fits a passage exactly as wide as itself. */
export const TOUCH = 1e-6;
/** Pushes tried in one step before the move is given up. */
const MAX_PUSHES = 8;

/** Its velocity goes toward the wanted one, by at most `most` (u per second) in this step. */
export function steer(m: Mover, wantX: number, wantY: number, most: number): void {
  const dx = wantX - m.vx;
  const dy = wantY - m.vy;
  const length = Math.sqrt(dx * dx + dy * dy);
  const part = length > most ? most / length : 1;
  m.vx += dx * part;
  m.vy += dy * part;
}

/** The direction out of the rock and how deep the circle is in it. */
interface Contact {
  nx: number;
  ny: number;
  depth: number;
}

export function isSolid(map: WorldMap, cx: number, cy: number): boolean {
  return (
    cx < 0 || cy < 0 || cx >= map.width || cy >= map.height || map.cells[cy * map.width + cx] === CELL.rock
  );
}

/**
 * The deepest overlap with rock, or null. Deepest first, so along a flat wall the cell beside the centre
 * decides and the seams between cells never catch.
 */
function deepest(map: WorldMap, x: number, y: number, radius: number): Contact | null {
  const reach = radius - TOUCH;
  let best = reach * reach;
  let found = false;
  let bx = 0;
  let by = 0;
  for (let cy = Math.floor(y - radius); cy < y + radius; cy++) {
    for (let cx = Math.floor(x - radius); cx < x + radius; cx++) {
      if (!isSolid(map, cx, cy)) continue;
      // From the nearest point of the cell to the centre.
      const dx = x - Math.min(Math.max(x, cx), cx + 1);
      const dy = y - Math.min(Math.max(y, cy), cy + 1);
      const d2 = dx * dx + dy * dy;
      if (d2 >= best) continue;
      best = d2;
      found = true;
      bx = dx;
      by = dy;
    }
  }
  if (!found) return null;
  const distance = Math.sqrt(best);
  // The centre itself is in rock: there is no way out to name.
  if (distance === 0) return { nx: 0, ny: 0, depth: radius };
  return { nx: bx / distance, ny: by / distance, depth: radius - distance };
}

/** Does a circle lie clear of all rock here? */
export function fitsAt(map: WorldMap, x: number, y: number, radius: number): boolean {
  return deepest(map, x, y, radius) === null;
}

/**
 * Moves by one step of its velocity, slides along rock and loses the speed that went into it. A circle that
 * was clear of rock stays clear: a move that finds no clear place is not made.
 */
export function moveCircle(map: WorldMap, m: Mover): void {
  let dx = m.vx / STEPS_PER_SECOND;
  let dy = m.vy / STEPS_PER_SECOND;
  // Under half a radius the centre never enters rock, so nothing is tunnelled through.
  const longest = Math.min(MAX_MOVE, m.radius / 2);
  const length = Math.sqrt(dx * dx + dy * dy);
  if (length > longest) {
    dx *= longest / length;
    dy *= longest / length;
  }
  let x = m.x + dx;
  let y = m.y + dy;
  for (let i = 0; i <= MAX_PUSHES; i++) {
    const contact = deepest(map, x, y, m.radius);
    if (!contact) {
      m.x = x;
      m.y = y;
      return;
    }
    const { nx, ny, depth } = contact;
    x += nx * depth;
    y += ny * depth;
    const into = m.vx * nx + m.vy * ny;
    if (into < 0) {
      m.vx -= into * nx;
      m.vy -= into * ny;
    }
  }
  m.vx = 0;
  m.vy = 0;
}
