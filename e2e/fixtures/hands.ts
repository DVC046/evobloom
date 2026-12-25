// What the GameDriver plays with: a thumb on the floating stick or the swimming keys, as real events.
import type { Page } from '@playwright/test';

export interface Hands {
  /** Swims this way, x east and y south, at full speed; (0, 0) lets the creature come to rest. */
  steer(x: number, y: number): Promise<void>;
  /** `cancelled`: the touch is taken back, so that what lies under it now (a card just risen) is not pressed. */
  letGo(cancelled?: boolean): Promise<void>;
}

/** How far the thumb goes from where it landed, in CSS pixels: beyond the stick's full reach. */
const REACH = 60;

/** Only Chromium can be sent a finger that moves; the other engines' fingers only tap. */
export const canDrag = (page: Page) => page.context().browser()?.browserType().name() === 'chromium';

/** A thumb that lands on the lower half of the screen and stays down until it lets go. */
export async function thumbHands(page: Page): Promise<Hands> {
  const size = page.viewportSize();
  if (!size) throw new Error('thumbHands: the page has no viewport');
  const from = { x: Math.round(size.width / 2), y: Math.round(size.height * 0.7) };
  // Playwright's own touchscreen only taps.
  const cdp = await page.context().newCDPSession(page);
  const touch = (
    type: 'touchStart' | 'touchMove' | 'touchEnd' | 'touchCancel',
    ...points: { x: number; y: number }[]
  ) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points.map((p, id) => ({ ...p, id })) });
  await touch('touchStart', from);
  return {
    async steer(x, y) {
      const scale = REACH / (Math.hypot(x, y) || 1);
      await touch('touchMove', { x: from.x + x * scale, y: from.y + y * scale });
    },
    async letGo(cancelled = false) {
      await touch(cancelled ? 'touchCancel' : 'touchEnd');
      await cdp.detach();
    },
  };
}

/** The keys of eight directions. */
export function keyHands(page: Page): Hands {
  const held = new Set<string>();
  const hold = async (key: string, down: boolean) => {
    if (held.has(key) === down) return;
    if (down) {
      held.add(key);
      await page.keyboard.down(key);
    } else {
      held.delete(key);
      await page.keyboard.up(key);
    }
  };
  const steer = async (x: number, y: number) => {
    await hold('KeyA', x < 0);
    await hold('KeyD', x > 0);
    await hold('KeyW', y < 0);
    await hold('KeyS', y > 0);
  };
  return { steer, letGo: () => steer(0, 0) };
}
