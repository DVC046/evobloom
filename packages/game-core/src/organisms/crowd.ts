// Who is near whom (docs/systems/simulation.md#what-is-near): the living organisms in a `NearGrid`, filled anew by
// whoever is about to ask. Derived from `world.organisms`, so it is not hashed.
import type { GridSize } from '@eb/shared';
import { NearGrid } from '../food/grid';
import type { Dweller } from './organism';

export class Crowd {
  /** The largest radius among the living: how much farther than its reach an eater looks. */
  largest = 0;
  private count = 0;
  private readonly grid: NearGrid;
  private x = new Float64Array(0);
  private y = new Float64Array(0);
  private who = new Int32Array(0);

  constructor(size: GridSize) {
    this.grid = new NearGrid(size);
  }

  /** Takes the living where they are now. */
  fill(organisms: readonly Dweller[]): void {
    if (this.who.length < organisms.length) {
      const room = organisms.length * 2;
      this.x = new Float64Array(room);
      this.y = new Float64Array(room);
      this.who = new Int32Array(room);
    }
    let count = 0;
    this.largest = 0;
    for (const o of organisms) {
      if (o.health <= 0) continue;
      this.x[count] = o.x;
      this.y[count] = o.y;
      this.who[count] = o.who;
      this.largest = Math.max(this.largest, o.radius);
      count++;
    }
    this.count = count;
    if (count > 0) this.grid.fill(this.x, this.y, count);
  }

  /** The `who` of each whose centre was within `reach` at the last `fill`, in the grid's order; written into `out`. */
  near(x: number, y: number, reach: number, out: number[]): number[] {
    if (this.count === 0) {
      out.length = 0;
      return out;
    }
    this.grid.near(x, y, reach, out);
    for (let i = 0; i < out.length; i++) out[i] = this.who[out[i] as number] as number;
    return out;
  }
}
