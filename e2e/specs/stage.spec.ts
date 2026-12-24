// The result's stage (docs/systems/pool-scene.md#the-result-stage): a won run shows its creature with the Genesis Node
// awake behind it, a lost one the creature dissolving into motes. A sample result is handed to the flow store, so
// no run has to be won or lost first; the screenshots are the card's proof (M4.B1).
import { expect, test } from '../fixtures/test';

const MUTATIONS = [
  { id: 'propulsion_tail', family: 'mobility', name: 'mutation.propulsion_tail.name', rank: 2 },
  { id: 'electric_membrane', family: 'energy', name: 'mutation.electric_membrane.name', rank: 1 },
];

for (const outcome of ['goal', 'died'] as const)
  test(`the result stage on a ${outcome === 'goal' ? 'won' : 'lost'} run`, async ({ page, game, shot }) => {
    test.setTimeout(60_000);
    await game.open();
    await page.evaluate(
      ({ outcome, mutations }) => {
        const handle = (
          window as unknown as { __game: { flow: { getState(): { finish(r: unknown): void } } } }
        ).__game;
        handle.flow.getState().finish({
          outcome,
          steps: 3725,
          sizeClass: 2,
          mutations,
          killedBy: outcome === 'died' ? 'organism.basic_predator.name' : null,
          energy: 104,
          objective: { done: outcome === 'goal' ? 3 : 1, of: 3 },
          discoveries: [],
          insight: { gained: 12, total: 12, next: { name: 'research.field_notes.name', cost: 15 } },
          species: null,
        });
      },
      { outcome, mutations: MUTATIONS },
    );
    const stage = page.getByTestId('result-stage');
    // The stage's chunk (three.js, the content) may come slowly on a busy machine.
    await expect(stage).toHaveAttribute('data-outcome', outcome, { timeout: 30_000 });
    await expect(stage).toHaveAttribute('data-ready', 'true', { timeout: 30_000 });
    await game.renderer();
    await page.waitForTimeout(800);
    await shot(`stage-${outcome}`);
  });
