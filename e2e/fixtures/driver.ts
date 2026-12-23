// The GameDriver (docs/systems/testing.md#the-gamedriver): drives the game for a spec through the
// page and reads it through the dev handle `window.__game`. It grows with the game. It plays through real
// touch and key events, never by calling the engine, and waits on steps, never on time.
import { sampleMap } from '@eb/client/samples';
import type { Cell } from '@eb/shared';
import type { Page } from '@playwright/test';
import { expect } from '@playwright/test';
import { type Hands, keyHands, thumbHands } from './hands';
import type { Recording } from './replay';
import { wayTo } from './way';

export interface RendererInfo {
  /** `webgpu`, `webgl2`, or `none` when no context could be made. */
  backend: string;
  frames: number;
  /** The last frame's draw calls (the shadow pass included), and the most a frame may cost. */
  calls: number;
  budget: number;
  /** Mean time from frame to frame, in ms; 0 until half a second was drawn. */
  frameMs: number;
}

export interface OpenOptions {
  /** Development screens and switches: `gallery`, `field`, `lang=qps`, `gl=webgl2`. */
  query?: string;
}

/** What `window.__game.world()` tells of the run on screen (`Session.projection`). */
export interface RunState {
  seed: number;
  step: number;
  hash: string;
  paused: boolean;
  ended: string | null;
  device: 'touch' | 'mouse' | 'keys';
  /** Places in u, speeds in u per second. */
  creature: {
    x: number;
    y: number;
    vx: number;
    vy: number;
    radius: number;
    mutations: { id: string; rank: number }[];
  };
  map: { start: Cell; goal: Cell };
  /** The open offer's cards: the run waits until one is chosen. */
  offer: { id: string; rank: number }[] | null;
}

/** How a card of the mutation choice is taken: tapped twice, clicked twice, or its number and Enter. */
export type ChooseBy = 'tap' | 'click' | 'keys';

/** What `window.__game.effects()` tells: how often each effect started, how many play, the most at once. */
export interface EffectStats {
  shown: Record<string, number>;
  live: number;
  most: number;
}

/** What `window.__game.creature()` tells: the creature's draw calls, its body's and each grown part's. */
export interface CreatureStats {
  calls: number;
  body: number;
  parts: { asset: string; calls: number; placeholder: boolean }[];
}

interface Handle {
  effects(): EffectStats;
  creature(): CreatureStats | null;
  world(): RunState | null;
  log(): string | null;
}

/** How `swimTo` steers. */
const SWIM = {
  /** Steps between two looks at the creature. */
  look: 3,
  /** It steers for where the creature will be in this many seconds: letting go does not stop it at once. */
  lead: 0.15,
  /** Closer than this to a line, in u, it does not steer across it. */
  dead: 0.25,
  /** A turn of the way counts as reached from here, in u on each axis. */
  turn: 0.4,
  /** There: this close to the cell's middle in u, and this slow in u per second. */
  there: 0.5,
  rest: 0.3,
  /** Steps it may take: so many for each cell of the way, and some to settle. */
  perCell: 60,
  settle: 300,
} as const;

export class GameDriver {
  private readonly page: Page;
  private readonly gl: 'auto' | 'webgl2';
  private readonly touch: boolean;
  private sample = '';

  /** `touch`: the project has a touch screen, so a thumb plays; else the keys do. */
  constructor(page: Page, gl: 'auto' | 'webgl2' = 'auto', touch = false) {
    this.page = page;
    this.gl = gl;
    this.touch = touch;
  }

  /** Opens a run on a sample map and waits until it steps. */
  async play(sample = 'first_pool', seed = 1): Promise<RunState> {
    this.sample = sample;
    await this.open({ query: `play=${sample}&seed=${seed}` });
    return this.past(5);
  }

  /** The run on screen as plain data; throws when there is none. */
  async state(): Promise<RunState> {
    const state = await this.page.evaluate(() => (window as unknown as { __game: Handle }).__game.world());
    if (!state) throw new Error('GameDriver: no run on screen');
    return state;
  }

  /** What the creature on screen costs; throws when there is none. */
  async creature(): Promise<CreatureStats> {
    const stats = await this.page.evaluate(() => (window as unknown as { __game: Handle }).__game.creature());
    if (!stats) throw new Error('GameDriver: no creature on screen');
    return stats;
  }

  effects(): Promise<EffectStats> {
    return this.page.evaluate(() => (window as unknown as { __game: Handle }).__game.effects());
  }

  /** The input log so far with the step and hash it led to, all of one moment: what `replay` takes. */
  async log(): Promise<Recording> {
    const now = await this.page.evaluate(() => {
      const { __game: game } = window as unknown as { __game: Handle };
      const [state, log] = [game.world(), game.log()];
      return state && log !== null ? { seed: state.seed, step: state.step, hash: state.hash, log } : null;
    });
    if (!now) throw new Error('GameDriver: no run on screen');
    return { sample: this.sample, ...now };
  }

  /** The state once the run has passed `step`, has ended, or waits on an offer. */
  private async past(step: number): Promise<RunState> {
    // Loading and the first frames' shaders take seconds; a run that stands still for longer is stuck.
    const handle = await this.page.waitForFunction(
      (step) => {
        const state = (window as unknown as { __game?: Handle }).__game?.world();
        return state && (state.step > step || state.ended !== null || state.offer !== null) ? state : null;
      },
      step,
      { timeout: 30_000 },
    );
    return (await handle.jsonValue()) as RunState;
  }

  /**
   * Swims to a cell of the sample and comes to rest there, by thumb or keys as the project has them. It
   * finds the way on the map and steers by looking at the creature every few steps. An offer on the way
   * takes its first card, the project's way, or with `stopAtOffer` ends the swim there. Needs `play` first.
   */
  async swimTo(cell: Cell, { stopAtOffer = false } = {}): Promise<RunState> {
    let state = await this.state();
    const way = wayTo(sampleMap(this.sample), state.creature, cell);
    const { length } = way;
    const last = state.step + length * SWIM.perCell + SWIM.settle;
    const grab = async (): Promise<Hands> => (this.touch ? await thumbHands(this.page) : keyHands(this.page));
    let hands = await grab();
    try {
      for (;;) {
        if (state.offer !== null) {
          if (stopAtOffer) return state;
          await hands.letGo();
          state = await this.choose(0);
          hands = await grab();
          continue;
        }
        const { x, y, vx, vy } = state.creature;
        if (state.ended !== null) throw new Error(`swimTo: the run ended (${state.ended})`);
        if (state.step > last)
          throw new Error(`swimTo: not at (${cell.x}, ${cell.y}) in time, but at (${x}, ${y})`);
        const ahead = { x: x + vx * SWIM.lead, y: y + vy * SWIM.lead };
        while (way.turns.length > 1) {
          const [next] = way.turns as [Cell];
          if (Math.abs(next.x - ahead.x) > SWIM.turn || Math.abs(next.y - ahead.y) > SWIM.turn) break;
          way.turns.shift();
        }
        const [to] = way.turns as [Cell];
        if (
          way.turns.length === 1 &&
          Math.hypot(to.x - x, to.y - y) <= SWIM.there &&
          Math.hypot(vx, vy) <= SWIM.rest
        )
          return state;
        const steer = (off: number) => (Math.abs(off) > SWIM.dead ? off : 0);
        await hands.steer(steer(to.x - ahead.x), steer(to.y - ahead.y));
        state = await this.past(state.step + SWIM.look - 1);
      }
    } finally {
      await hands.letGo();
    }
  }

  /**
   * Takes a card of the open offer through the choice on screen, by default the project's way, and waits
   * until the run steps on with it.
   */
  async choose(card: number, by: ChooseBy = this.touch ? 'tap' : 'keys'): Promise<RunState> {
    const { step } = await this.state();
    const target = this.page.getByTestId(`card-${card}`).getByRole('button');
    await expect(target).toBeVisible();
    if (by === 'keys') {
      await this.page.keyboard.press(`Digit${card + 1}`);
      await expect(target).toHaveAttribute('aria-pressed', 'true');
      await this.page.keyboard.press('Enter');
    } else {
      for (let i = 0; i < 2; i++) await (by === 'tap' ? target.tap() : target.click());
    }
    await expect(this.page.getByTestId('choice')).toHaveCount(0);
    return this.past(step);
  }

  /** Opens the client and waits for the shell to be on screen. */
  async open(options: OpenOptions = {}): Promise<void> {
    const query = [options.query, this.gl === 'webgl2' ? 'gl=webgl2' : ''].filter(Boolean).join('&');
    await this.page.goto(query ? `/?${query}` : '/');
    await expect(this.page.locator('[data-screen]')).toBeVisible();
  }

  /** The screen the flow store shows (`title`, `settings`, `gallery` …). */
  async screen(): Promise<string> {
    return (await this.page.locator('[data-screen]').getAttribute('data-screen')) ?? '';
  }

  /**
   * The renderer's probe, once it has drawn a few frames (so a screenshot taken next shows the
   * scene), or once it has found no 3D context at all. With reduced motion the scene renders on
   * demand and draws once: one frame is all there will be.
   */
  async renderer(): Promise<RendererInfo> {
    await this.page.waitForFunction(
      () => {
        const handle = (window as unknown as { __game?: { renderer(): { frames: number; backend: string } } })
          .__game;
        const probe = handle?.renderer();
        const enough = matchMedia('(prefers-reduced-motion: reduce)').matches ? 1 : 3;
        return (
          probe !== undefined &&
          (probe.backend === 'none' || (probe.backend !== 'pending' && probe.frames >= enough))
        );
      },
      undefined,
      { timeout: 30_000 },
    );
    return this.page.evaluate(() =>
      (window as unknown as { __game: { renderer(): RendererInfo } }).__game.renderer(),
    );
  }
}
