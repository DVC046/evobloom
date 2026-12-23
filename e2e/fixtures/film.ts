// A film strip of the canvas: what moves is judged from one picture of many moments, not from one still.
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import type { Page } from '@playwright/test';

const COLUMNS = 8;
const CELL = 200;

export interface Film {
  /** Moments that show more than one flat colour. */
  drawn: number;
  /** For `shot`: writes the strip, read from left to right, then down. */
  screenshot(options: { path: string }): Promise<void>;
}

/** Records the middle of the canvas while `act` runs: `count` moments, one in every `every` frames. */
export async function film(
  page: Page,
  count: number,
  every: number,
  act: () => Promise<void>,
): Promise<Film> {
  await page.evaluate(
    ({ count, every, columns, cell }) => {
      const canvas = document.querySelector('canvas') as HTMLCanvasElement;
      const strip = document.createElement('canvas');
      strip.width = cell * columns;
      strip.height = cell * Math.ceil(count / columns);
      const to = strip.getContext('2d', { willReadFrequently: true }) as CanvasRenderingContext2D;
      // Round the creature, which stands a little above an upright window's middle.
      const side = Math.min(canvas.width, canvas.height) * 0.3;
      const left = (canvas.width - side) / 2;
      const top = canvas.height * (canvas.height > canvas.width ? 0.41 : 0.5) - side / 2;
      let frame = 0;
      let taken = 0;
      let drawn = 0;
      const filmed = new Promise((resolve) => {
        const take = () => {
          if (frame++ % every === 0) {
            const x = (taken % columns) * cell;
            const y = Math.floor(taken / columns) * cell;
            to.drawImage(canvas, left, top, side, side, x, y, cell, cell);
            const { data } = to.getImageData(x, y, cell, cell);
            if (data.some((v, i) => v !== data[i % 4])) drawn++;
            taken++;
          }
          if (taken < count) requestAnimationFrame(take);
          else resolve({ drawn, url: strip.toDataURL('image/png') });
        };
        requestAnimationFrame(take);
      });
      Object.assign(window, { __film: filmed });
    },
    { count, every, columns: COLUMNS, cell: CELL },
  );
  await act();
  const { drawn, url } = await page.evaluate(
    () => (window as unknown as { __film: Promise<{ drawn: number; url: string }> }).__film,
  );
  return {
    drawn,
    async screenshot({ path }) {
      await mkdir(dirname(path), { recursive: true });
      await writeFile(path, Buffer.from(url.slice(url.indexOf(',') + 1), 'base64'));
    },
  };
}
