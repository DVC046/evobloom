// What is near a place (docs/systems/simulation.md#what-is-near): round things sorted into cells of 4 u, so a
// look around reads a few cells, not the whole pool. The order is fixed: cells row by row, then by index.
import { clamp, type GridSize } from '@eb/shared';

/** The side of a cell (u). */
export const NEAR_CELL = 4;

export class NearGrid {
  private readonly cols: number;
  private readonly rows: number;
  /** Where each cell begins in `items`; one more at the end. */
  private readonly starts: Int32Array;
  private items = new Int32Array(0);
  private xs: ArrayLike<number> = [];
  private ys: ArrayLike<number> = [];

  constructor({ width, height }: GridSize) {
    this.cols = Math.ceil(width / NEAR_CELL);
    this.rows = Math.ceil(height / NEAR_CELL);
    this.starts = new Int32Array(this.cols * this.rows + 1);
  }

  private col(x: number): number {
    return clamp(Math.floor(x / NEAR_CELL), 0, this.cols - 1);
  }

  private row(y: number): number {
    return clamp(Math.floor(y / NEAR_CELL), 0, this.rows - 1);
  }

  /** Sorts the first `count` places in. The arrays are kept, not copied: fill again after anything moved. */
  fill(xs: ArrayLike<number>, ys: ArrayLike<number>, count = xs.length): void {
    const { starts, cols } = this;
    this.xs = xs;
    this.ys = ys;
    if (this.items.length < count) this.items = new Int32Array(count);
    const cellOf = (i: number) => this.row(ys[i] as number) * cols + this.col(xs[i] as number);
    // A counting sort: sizes, then ends, then each item from the last into its cell's end.
    starts.fill(0);
    for (let i = 0; i < count; i++) (starts[cellOf(i)] as number)++;
    for (let c = 1; c < starts.length; c++) (starts[c] as number) += starts[c - 1] as number;
    for (let i = count - 1; i >= 0; i--) {
      const cell = cellOf(i);
      const at = (starts[cell] as number) - 1;
      starts[cell] = at;
      this.items[at] = i;
    }
  }

  /** The indices whose centres lie within `reach` of a place, its edge included; written into `out`. */
  near(x: number, y: number, reach: number, out: number[] = []): number[] {
    out.length = 0;
    const lastCol = this.col(x + reach);
    const lastRow = this.row(y + reach);
    for (let row = this.row(y - reach); row <= lastRow; row++) {
      for (let col = this.col(x - reach); col <= lastCol; col++) {
        const cell = row * this.cols + col;
        const end = this.starts[cell + 1] as number;
        for (let k = this.starts[cell] as number; k < end; k++) {
          const i = this.items[k] as number;
          const dx = (this.xs[i] as number) - x;
          const dy = (this.ys[i] as number) - y;
          if (dx * dx + dy * dy <= reach * reach) out.push(i);
        }
      }
    }
    return out;
  }
}
