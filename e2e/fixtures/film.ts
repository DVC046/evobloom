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

/** Frames after an effect began that `filmEffects` keeps. */
const MOMENTS = [2, 8, 16, 40];

/**
 * Keeps the last showing of each effect as four moments, two effects a row in the order of `ids`, until the
 * returned function is called; that waits until each was filmed to its last moment.
 */
export async function filmEffects(page: Page, ids: readonly string[]): Promise<() => Promise<Film>> {
  await page.evaluate(
    ({ ids, moments, cell }) => {
      const canvas = document.querySelector('canvas') as HTMLCanvasElement;
      const strip = document.createElement('canvas');
      strip.width = cell * moments.length * Math.min(2, ids.length);
      strip.height = cell * Math.ceil(ids.length / 2);
      const to = strip.getContext('2d', { willReadFrequently: true }) as CanvasRenderingContext2D;
      // Read at each frame: under load the renderer lowers its pixel ratio (quality/pixel-ratio.ts).
      const crop = () => {
        const side = Math.min(canvas.width, canvas.height) * 0.6;
        const top = canvas.height * (canvas.height > canvas.width ? 0.41 : 0.5) - side / 2;
        return [(canvas.width - side) / 2, top, side, side] as const;
      };
      const seen = ids.map(() => ({ count: 0, frame: 999, drawn: false }));
      const { effects } = (window as unknown as { __game: { effects(): { shown: Record<string, number> } } })
        .__game;
      const last = moments.at(-1) as number;
      const state = {
        on: true,
        done: () => seen.every((s) => s.count > 0 && s.frame >= last),
        end: () => ({ drawn: 0, url: '' }),
      };
      state.end = () => {
        state.on = false;
        return { drawn: seen.filter((s) => s.drawn).length, url: strip.toDataURL('image/png') };
      };
      const take = () => {
        const { shown } = effects();
        ids.forEach((id, i) => {
          const s = seen[i] as (typeof seen)[number];
          const count = shown[id] ?? 0;
          s.frame++;
          // One showing to its end, then the next.
          if (count > s.count && s.frame > last) s.frame = 0;
          s.count = count;
          const at = moments.indexOf(s.frame);
          if (at < 0) return;
          const x = ((i % 2) * moments.length + at) * cell;
          const y = Math.floor(i / 2) * cell;
          to.drawImage(canvas, ...crop(), x, y, cell, cell);
          const { data } = to.getImageData(x, y, cell, cell);
          if (data.some((v, k) => v !== data[k % 4])) s.drawn = true;
        });
        // Asked for after the frame, so it runs behind the scene's own: before it the canvas is blank.
        if (state.on) setTimeout(() => requestAnimationFrame(take));
      };
      requestAnimationFrame(take);
      Object.assign(window, { __effects: state });
    },
    { ids, moments: MOMENTS, cell: CELL },
  );
  return async () => {
    // The first frames compile shaders and may take seconds each: wait for the film, never for a time.
    await page.waitForFunction(
      () => (window as unknown as { __effects: { done(): boolean } }).__effects.done(),
      undefined,
      { timeout: 30_000 },
    );
    const { drawn, url } = await page.evaluate(() =>
      (window as unknown as { __effects: { end(): { drawn: number; url: string } } }).__effects.end(),
    );
    return { drawn, screenshot: save(url) };
  };
}

const save =
  (url: string): Film['screenshot'] =>
  async ({ path }) => {
    await mkdir(dirname(path), { recursive: true });
    await writeFile(path, Buffer.from(url.slice(url.indexOf(',') + 1), 'base64'));
  };

/** What `film` looks at: a square whose middle and side are shares of the canvas (the side of its short one). */
interface Shot {
  x: number;
  y: number;
  side: number;
  /** The step of the run it starts at. */
  from: number;
}

/**
 * Records the canvas while `act` runs: `count` moments, one in every `every` frames, round the creature from
 * now on unless `shot` says otherwise.
 */
export async function film(
  page: Page,
  count: number,
  every: number,
  act: () => Promise<void>,
  shot: Shot | null = null,
): Promise<Film> {
  await page.evaluate(
    ({ count, every, columns, cell, shot }) => {
      const canvas = document.querySelector('canvas') as HTMLCanvasElement;
      const strip = document.createElement('canvas');
      strip.width = cell * columns;
      strip.height = cell * Math.ceil(count / columns);
      const to = strip.getContext('2d', { willReadFrequently: true }) as CanvasRenderingContext2D;
      // Round the creature, which stands a little above an upright window's middle.
      // Read at each frame: under load the renderer lowers its pixel ratio (quality/pixel-ratio.ts).
      const crop = () => {
        const side = Math.min(canvas.width, canvas.height) * (shot?.side ?? 0.3);
        const left = canvas.width * (shot?.x ?? 0.5) - side / 2;
        const top = canvas.height * (shot?.y ?? (canvas.height > canvas.width ? 0.41 : 0.5)) - side / 2;
        return [left, top, side, side] as const;
      };
      const { world } = (window as unknown as { __game: { world(): { step: number } | null } }).__game;
      let frame = 0;
      let taken = 0;
      let drawn = 0;
      // Under load a frame may be read after the canvas was cleared: it is taken again, up to `count` times in all.
      let blanks = 0;
      const filmed = new Promise((resolve) => {
        const take = () => {
          if (shot && (world()?.step ?? 0) < shot.from) {
            requestAnimationFrame(take);
            return;
          }
          if (frame++ % every === 0) {
            const x = (taken % columns) * cell;
            const y = Math.floor(taken / columns) * cell;
            to.drawImage(canvas, ...crop(), x, y, cell, cell);
            const { data } = to.getImageData(x, y, cell, cell);
            const blank = !data.some((v, i) => v !== data[i % 4]);
            if (blank && blanks < count) blanks++;
            else {
              if (!blank) drawn++;
              taken++;
            }
          }
          if (taken < count) requestAnimationFrame(take);
          else resolve({ drawn, url: strip.toDataURL('image/png') });
        };
        requestAnimationFrame(take);
      });
      Object.assign(window, { __film: filmed });
    },
    { count, every, columns: COLUMNS, cell: CELL, shot },
  );
  await act();
  const { drawn, url } = await page.evaluate(
    () => (window as unknown as { __film: Promise<{ drawn: number; url: string }> }).__film,
  );
  return { drawn, screenshot: save(url) };
}
