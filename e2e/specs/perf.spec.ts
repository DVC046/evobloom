// What a full pool costs (M3.D1, docs/systems/performance.md): a generated pool filled to 300 things
// (`?crowd`), its three events started in turn, played by the driver's feeding; every frame recorded
// (`window.__game.perf`). It fails when a frame passes the draw budget; the times are noted, the machine's own.
// Measures time: run it alone, `pnpm e2e perf -j 1`.
import type { Page } from '@playwright/test';
import type { RunState } from '../fixtures/driver';
import { expect, test } from '../fixtures/test';

/** A generated pool, and the things it is filled to: the full pool of the step's cost test. */
const SEED = 7;
const THINGS = 300;
/** Steps played: each event gets about a third of them. */
const STEPS = 1800;

interface Report {
  frames: number;
  medianMs: number;
  p95Ms: number;
  p99Ms: number;
  longestMs: number;
  mostCalls: number;
  meanCalls: number;
  ratio: number;
}
type Perf = {
  __game: {
    perf: { record(): void; stop(): Report; opening(): Promise<number> };
    renderer(): { budget: number };
    creature(): unknown;
    world(): RunState | null;
  };
};

/**
 * Makes the event of `kind` the next, now (`end`: ends the event of now at the next step), and keeps the creature alive in a pool that is all teeth: through the
 * modules the page itself runs, as hud-events.spec.ts does. When an event comes by play is the director's tests.
 * Whoever died lives again, as in the step's cost test: a full pool stays full. Returns the things in the pool, the
 * organisms alive and the food that lies.
 */
const nudge = (page: Page, kind: string | null): Promise<number> =>
  page.evaluate(async (kind) => {
    const [current, crowd] = ['/src/game/current.ts', '/src/perf/crowd.ts'];
    const { currentSession } = await import(/* @vite-ignore */ current);
    const { thingsIn } = await import(/* @vite-ignore */ crowd);
    const { world } = currentSession();
    world.creature.health = 1e9;
    for (const o of world.organisms) if (o.health <= 0) o.health = o.kind.health;
    if (!kind) return thingsIn(world);
    const d = world.director;
    if (kind === 'end') {
      if (d.now) d.now.ends = world.step;
      return thingsIn(world);
    }
    d.events.forEach((e: { effect: { kind: string } }, i: number) => {
      d.readyAt[i] = e.effect.kind === kind ? 0 : 1e9;
    });
    d.nextAt = world.step;
    return thingsIn(world);
  }, kind);

const alive = (s: RunState) => s.organisms.filter((o) => o.health > 0).length;

for (const slowed of [1, 4]) {
  test(`a full pool with its events stays within the draw budget${slowed > 1 ? `, the processor ${slowed} times slower` : ''}`, async ({
    game,
    page,
  }) => {
    test.setTimeout(600_000);
    if (slowed > 1) {
      const cdp = await page.context().newCDPSession(page);
      await cdp.send('Emulation.setCPUThrottlingRate', { rate: slowed });
    }
    const start = await game.play('seeded', SEED, `crowd=${THINGS}&unlock=all`);
    let most = await nudge(page, null);
    // Some is eaten in the first steps, the more so on a slow processor.
    expect(most).toBeGreaterThanOrEqual(THINGS * 0.9);
    await page.evaluate(() => (window as unknown as Perf).__game.perf.record());
    let state = start;
    for (const kind of ['bloom', 'migration', 'surge']) {
      const ended = state.events.event_ended ?? 0;
      if ((state.events.event_warned ?? 0) > ended) {
        // The event of now ends first: its end sets when the next may come.
        await nudge(page, 'end');
        state = await game.feedUntil((s) => (s.events.event_ended ?? 0) > ended);
      }
      most = Math.max(most, await nudge(page, kind));
      const until = state.step + STEPS / 3;
      // In pieces: a piece's end keeps the creature alive again (growing heals it to its own most).
      while (state.step < until) {
        const to = Math.min(until, state.step + 300);
        state = await game.feedUntil((s) => s.step >= to);
        most = Math.max(most, await nudge(page, null));
      }
    }
    const report = await page.evaluate(() => (window as unknown as Perf).__game.perf.stop());
    // Then the step on its own, in the full pool as the events left it: 600 steps more, in batches of 100.
    const steps = await page.evaluate(async () => {
      const [current, timing] = ['/src/game/current.ts', '/src/perf/steps.ts'];
      const { currentSession } = await import(/* @vite-ignore */ current);
      const { timeSteps } = await import(/* @vite-ignore */ timing);
      const { world } = currentSession();
      world.creature.health = 1e9;
      return timeSteps(world);
    });
    const { budget } = await game.renderer();
    const note = (type: string, description: string) => {
      test.info().annotations.push({ type, description });
      console.log(`${type}: ${description}`);
    };
    note('things', `${most} at most, ${alive(state)} organisms alive at the end`);
    note('events', JSON.stringify(state.events));
    note('frames', JSON.stringify(report));
    note('step', `${steps.meanUs} µs, the dearest 100 steps ${steps.dearestUs} µs a step`);
    expect(state.ended).toBeNull();
    expect(state.events.event_started).toBe(3);
    expect(report.mostCalls).toBeLessThanOrEqual(budget);
  });
}

test('a run opens from the title, and from a link', async ({ game, page }) => {
  await game.open({ query: `seed=${SEED}` });
  const opening = page.evaluate(() => (window as unknown as Perf).__game.perf.opening());
  await page.getByTestId('play').click();
  const fromTitle = await opening;
  // A link to a run: from the navigation's start to the first frame drawn with the creature.
  await page.goto(`/?play=seeded&seed=${SEED + 1}`);
  await page.waitForFunction(() => (window as unknown as Perf).__game?.creature() != null, null, {
    polling: 'raf',
    timeout: 30_000,
  });
  const fromLink = await page.evaluate(() => performance.now());
  const description = `from the title ${Math.round(fromTitle)} ms, from a link ${Math.round(fromLink)} ms`;
  test.info().annotations.push({ type: 'opening', description });
  console.log(`opening: ${description}`);
  // The development server compiles what it serves on first asking: the build's numbers are in client.md.
  // The time is one only with the machine to itself (`-j 1`); beside other specs it tells of them (13 s once).
  if (test.info().config.workers === 1) expect(fromTitle).toBeLessThan(10_000);
});
