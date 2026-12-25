// The accessibility check of a screen (docs/systems/testing.md#accessibility): axe's rules, and what they do not measure:
// touch targets of 44 px, and nothing cut or out of the window.
import { AxeBuilder } from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import { expect } from '@playwright/test';

/**
 * The rules left out, each on purpose: the page does not zoom by pinching, since a run is steered by the same fingers (the text
 * size is a setting); and only the title names the game by a first-level heading.
 */
const LEFT_OUT = ['meta-viewport', 'page-has-heading-one'];

/** Everything that moves in or out has come to rest; what goes on for ever does not count. */
const settled = (page: Page) =>
  page.evaluate(() =>
    Promise.all(
      document
        .getAnimations()
        .filter((a) => a.effect?.getComputedTiming().iterations !== Number.POSITIVE_INFINITY)
        .map((a) => a.finished.catch(() => undefined)),
    ).then(() => undefined),
  );

/** What is too small for a thumb, cut, or out of the window sideways. */
const misfits = (page: Page) =>
  page.evaluate(() => {
    const wrong: string[] = [];
    const name = (e: Element) =>
      `${e.tagName.toLowerCase()}.${e.getAttribute('class') ?? ''} "${(e.textContent ?? '').slice(0, 40)}"`;
    const app = document.querySelector('.eb-app');
    for (const e of app?.querySelectorAll<HTMLElement>('*') ?? []) {
      const style = getComputedStyle(e);
      const box = e.getBoundingClientRect();
      // Not shown, or kept for screen readers alone.
      if (box.width <= 1 || box.height <= 1 || style.visibility === 'hidden') continue;
      if (e.closest('canvas, svg, .eb-hud-edge, .eb-play-area, [aria-hidden="true"]')) continue;
      if (e.matches('button, input, a[href], [role="tab"]') && !e.closest('[inert]')) {
        if (box.width < 43.5 || box.height < 43.5)
          wrong.push(`small ${Math.round(box.width)}×${Math.round(box.height)}: ${name(e)}`);
      }
      // What points at the pool stands where the thing is.
      if (e.closest('.eb-hud-threat, .eb-hud-compass, .eb-hud-find, .eb-hud-mark')) continue;
      if (box.left < -0.5 || box.right > innerWidth + 0.5) wrong.push(`out: ${name(e)}`);
      if (e instanceof HTMLInputElement) continue;
      // Only where words are: a selected card grows over its row, a picture fills its frame.
      const words = [...e.childNodes].some((n) => n.nodeType === Node.TEXT_NODE && n.textContent?.trim());
      // A clue that ends after so many lines is whole in its entry.
      if (!words || style.webkitLineClamp !== 'none') continue;
      if (e.clientWidth > 0 && e.scrollWidth > e.clientWidth + 1) wrong.push(`cut sideways: ${name(e)}`);
      const hides = style.overflowY === 'hidden';
      if (hides && e.scrollHeight > e.clientHeight + 1) wrong.push(`cut below: ${name(e)}`);
    }
    return wrong;
  });

/** The screen as it is now passes: `where` names it in a failure. Soft: one run tells what is wrong on every screen. */
export async function accessible(page: Page, where: string): Promise<void> {
  await settled(page);
  const { violations } = await new AxeBuilder({ page }).disableRules(LEFT_OUT).analyze();
  const found = violations.flatMap((v) =>
    v.nodes.map((n) => `${v.id}: ${n.target.join(' ')} · ${n.failureSummary?.split('\n')[1]?.trim()}`),
  );
  expect.soft(found, `${where}: axe`).toEqual([]);
  expect.soft(await misfits(page), `${where}: sizes`).toEqual([]);
}

/** Tab, as a player without a pointer presses it, until this control has the focus. */
export async function tabTo(page: Page, selector: string, most = 60): Promise<void> {
  // Pressed while a screen still loads, Tab would leave the page.
  await expect(page.locator(selector).first()).toBeVisible({ timeout: 30_000 });
  const there = () => page.evaluate((s) => document.activeElement?.matches(s) ?? false, selector);
  for (let i = 0; i < most; i++) {
    if (await there()) return;
    await page.keyboard.press('Tab');
  }
  expect(await there(), `Tab comes to ${selector}`).toBe(true);
}

/** Tab to it, see that it shows the focus, and press Enter. */
export async function enter(page: Page, id: string): Promise<void> {
  const selector = id.startsWith('[') ? id : `[data-testid="${id}"]`;
  await tabTo(page, selector);
  const ring = await page.evaluate(() => {
    const at = document.activeElement;
    return at ? getComputedStyle(at).outlineStyle !== 'none' : false;
  });
  expect.soft(ring, `${id} shows that it has the focus`).toBe(true);
  await page.keyboard.press('Enter');
}
