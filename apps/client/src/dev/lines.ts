// The reaches and homes of a pool's organisms as coloured lines on the floor plane. No three here: DevLines draws them.
import type { World } from '@eb/game-core';
import { FAMILY, SCENE } from '../rendering/palette';

/** Straight pieces of a circle. */
export const PIECES = 40;
/** Circles one organism may have: a reach per kind of behaviour, its bite, its territory, its den. */
const CIRCLES = 10;
/** How large a den is marked (u). */
const DEN = 0.3;

/** What each behaviour's radius is drawn in; the rest have none, and a territory is a home. */
const REACH: Readonly<Record<string, number>> = {
  hunt: SCENE.energy,
  flee: FAMILY.mobility,
  seek_food: SCENE.algae,
  school: SCENE.surface,
};

const unit = Array.from({ length: PIECES + 1 }, (_, i) => {
  const angle = (i / PIECES) * 2 * Math.PI;
  return [Math.cos(angle), Math.sin(angle)] as const;
});

/** Lines in the pool's plane: two ends each, x and y in u, and a colour. */
export class Lines {
  /** Two numbers per end. */
  readonly places: Float32Array;
  /** One per end. */
  readonly colors: Uint32Array;
  /** Ends in use. */
  count = 0;

  constructor(organisms: number) {
    const ends = organisms * (CIRCLES * PIECES + 1) * 2;
    this.places = new Float32Array(ends * 2);
    this.colors = new Uint32Array(ends);
  }

  private end(x: number, y: number, color: number): void {
    if (this.count >= this.colors.length) return;
    this.places[this.count * 2] = x;
    this.places[this.count * 2 + 1] = y;
    this.colors[this.count] = color;
    this.count += 1;
  }

  line(x: number, y: number, toX: number, toY: number, color: number): void {
    this.end(x, y, color);
    this.end(toX, toY, color);
  }

  circle(x: number, y: number, radius: number, color: number): void {
    for (let i = 0; i < PIECES; i++) {
      const [ax, ay] = unit[i] as readonly [number, number];
      const [bx, by] = unit[i + 1] as readonly [number, number];
      this.line(x + ax * radius, y + ay * radius, x + bx * radius, y + by * radius, color);
    }
  }
}

export type PlaceOf = (who: number, out: { x: number; y: number; facing: number }) => void;
const at = { x: 0, y: 0, facing: 0 };

/** Writes the lines of all that lives. A hunter's reach is the one it notices the player's creature from. */
export function drawLife(
  lines: Lines,
  world: World,
  placeOf: PlaceOf,
  show: { reaches: boolean; homes: boolean },
): void {
  lines.count = 0;
  for (const d of world.organisms) {
    if (d.health <= 0) continue;
    placeOf(d.who, at);
    if (show.reaches) {
      for (const b of d.kind.behaviours) {
        const color = REACH[b.kind];
        if (color === undefined || !('radius' in b)) continue;
        const radius = b.kind === 'hunt' ? Math.min(b.radius, world.creature.detection) : b.radius;
        lines.circle(at.x, at.y, radius, color);
      }
      if (d.bite) lines.circle(at.x, at.y, d.radius + d.bite.reach, SCENE.danger);
    }
    if (show.homes) {
      lines.circle(d.denX, d.denY, DEN, SCENE.rare);
      lines.line(d.denX, d.denY, at.x, at.y, SCENE.rare);
      if (Number.isFinite(d.range)) lines.circle(d.denX, d.denY, d.range, SCENE.rare);
    }
  }
}
