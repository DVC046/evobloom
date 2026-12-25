// The GameDriver (docs/systems/testing.md#the-gamedriver): drives the game for a spec through the
// page and reads it through the dev handle `window.__game`. It grows with the game. It plays through real
// touch and key events, never by calling the engine, and waits on steps, never on time.
import { sampleMap } from '@eb/client/samples';
import type { Cell } from '@eb/shared';
import type { Page } from '@playwright/test';
import { expect } from '@playwright/test';
import { canDrag, type Hands, keyHands, thumbHands } from './hands';
import type { Recording } from './replay';
import { hasWay, wayTo } from './way';

export interface RendererInfo {
  /** `webgpu`, `webgl2`, or `none` when no context could be made. */
  backend: string;
  frames: number;
  /** The last frame's draw calls (the shadow pass included), and the most a frame may cost. */
  calls: number;
  budget: number;
  /** The pixel ratio it drew at. */
  ratio: number;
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
  /** A profile's first run. */
  gentle: boolean;
  /** The lesson that shows, and those learned in this run. */
  lesson: string | null;
  learned: string[];
  /** Places in u, speeds in u per second. */
  creature: {
    x: number;
    y: number;
    vx: number;
    vy: number;
    radius: number;
    health: number;
    sizeClass: number;
    /** Evolution energy gathered so far. */
    energy: number;
    mutations: { id: string; rank: number }[];
  };
  map: { start: Cell; goal: Cell };
  /** The mutation ids the offer draws from (the profile's start, `?unlock=all`). */
  pool: string[];
  /** The rest of the run's start: offers it may draw again, and rank III. */
  rerolls: number;
  deepRanks: boolean;
  /** The open offer's cards: the run waits until one is chosen. */
  offer: { id: string; rank: number }[] | null;
  /** The objective's current step (its index and kind) and how far it is; null once all are done. */
  objective: { index: number; kind: string; now: number; of: number } | null;
  /** How many events of each type (game-core's `SimEvent['type']`) the run has had. */
  events: Partial<Record<string, number>>;
  /** The food that can be bitten now, in u. */
  food: { x: number; y: number }[];
  /** Every organism, the dead too (health 0), and its attack's phase. */
  organisms: { id: string; x: number; y: number; health: number; phase: string; since: number }[];
}

/** A place in u. */
interface Place {
  x: number;
  y: number;
}

/** How a card of the mutation choice is taken: tapped twice, clicked twice, or its number and Enter. */
export type ChooseBy = 'tap' | 'click' | 'keys';

/** What `window.__game.effects()` tells: how often each effect started, how many play, the most at once. */
export interface EffectStats {
  shown: Record<string, number>;
  live: number;
  most: number;
}

/** What `window.__game.audio()` tells: the context's state (null before the first touch), the loops, each moment heard. */
export interface AudioStats {
  state: 'suspended' | 'running' | 'closed' | 'interrupted' | null;
  paused: boolean;
  loops: string[];
  /** By the moment (`fed`, `ui_tap` …): how often it sounded. */
  started: Record<string, number>;
}

/** What `window.__game.creature()` tells: the creature's draw calls, its body's and each grown part's. */
export interface CreatureStats {
  calls: number;
  body: number;
  /** The most it may cost with all six parts, and one part. */
  budget: number;
  /** The pixel ratio it drew at. */
  ratio: number;
  partBudget: number;
  parts: { asset: string; calls: number; placeholder: boolean }[];
}

/** The page's side of `pace`: the run is held once it has taken `limit` steps. */
interface Pace {
  limit: number;
  held: boolean;
}

/** Steps `waitFor` waits for its event, and how often it looks whether the run still goes on. */
const WAIT = { most: 15_000, look: 300 } as const;

interface Handle {
  effects(): EffectStats;
  audio(): AudioStats;
  creature(): CreatureStats | null;
  world(): RunState | null;
  log(): string | null;
  runs(): readonly (Recording & { version: number })[];
}

export interface SwimOptions {
  /** An offer on the way ends the swim, instead of taking its first card. */
  stopAtOffer?: boolean;
  /** The swim also ends once this holds for the run. */
  until?: (state: RunState) => boolean;
}

/** How `swimTo` steers. */
const SWIM = {
  /** Steps between two looks at the creature. */
  look: 3,
  /**
   * So many steps after a look is due the run is held until it comes (`pace`): on a busy machine the looks came
   * so late that the creature swam past its turns and its food, and runs took three times their steps.
   */
  grace: 3,
  /**
   * It steers for where the creature will be in this many seconds: letting go does not stop it at once. Under
   * load a look comes late, and the run has gone on meanwhile: then it looks as far ahead as the last look took.
   */
  lead: 0.15,
  /** Steps in a second (the simulation's fixed step). */
  second: 60,
  /** Closer than this to a line, in u, it does not steer across it. */
  dead: 0.25,
  /** A turn of the way counts as reached from here, in u on each axis. */
  turn: 0.4,
  /** There: this close to the cell's middle in u, and this slow in u per second. */
  there: 0.5,
  rest: 0.3,
  /**
   * Steps it may take: so many for each cell of the way, and some to settle. Counted in looks of `look` steps:
   * a late look, under load, does not use up the swim.
   */
  perCell: 60,
  settle: 300,
} as const;

export class GameDriver {
  private readonly page: Page;
  private readonly gl: 'auto' | 'webgl2';
  private readonly touch: boolean;
  private sample = '';
  /** The mutation ids an offer met on the way is taken by, the first shown first; else its first card. */
  private wanted: readonly string[] = [];

  /** `touch`: the project has a touch screen, so a thumb plays; else the keys do. */
  constructor(page: Page, gl: 'auto' | 'webgl2' = 'auto', touch = false) {
    this.page = page;
    this.gl = gl;
    this.touch = touch;
  }

  /** Opens a run on a sample map and waits until it steps; `more` adds switches (`lang=qps`). */
  async play(sample = 'first_pool', seed = 1, more = ''): Promise<RunState> {
    this.sample = sample;
    await this.open({ query: `play=${sample}&seed=${seed}${more && `&${more}`}` });
    return this.past(5);
  }

  /** Presses Play on the title, as a player does, and waits until the run steps: the profile and the visit give its seed. */
  async playFromTitle(more = ''): Promise<RunState> {
    this.sample = 'seeded';
    await this.open({ query: more });
    const play = this.page.getByTestId('play');
    if (this.touch) await play.tap();
    else {
      await play.focus();
      await this.page.keyboard.press('Enter');
    }
    return this.past(5);
  }

  /**
   * Which card an offer met on the way (`swimTo`, `feedUntil`, `waitFor`) takes: the first of these mutations it
   * shows as new, else the first of them it shows at a higher rank, else its first card.
   */
  prefer(ids: readonly string[]): void {
    this.wanted = ids;
  }

  /** The card of an offer the driver takes on the way (`prefer`). */
  cardOf(offer: RunState['offer']): number {
    const cards = offer ?? [];
    for (const fresh of [true, false])
      for (const id of this.wanted) {
        const at = cards.findIndex((card) => card.id === id && (!fresh || card.rank === 1));
        if (at >= 0) return at;
      }
    return 0;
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

  /** What has sounded since the page opened. */
  audio(): Promise<AudioStats> {
    return this.page.evaluate(() => (window as unknown as { __game: Handle }).__game.audio());
  }

  /** The input log so far with the step and hash it led to, all of one moment: what `replay` takes. */
  async log(): Promise<Recording> {
    const now = await this.page.evaluate(() => {
      const { __game: game } = window as unknown as { __game: Handle };
      const [state, log] = [game.world(), game.log()];
      if (!state || log === null) return null;
      // The start's own mutations among them do no harm.
      const { pool: unlocked, rerolls, deepRanks, gentle } = state;
      const start = { unlocked, rerolls, deepRanks, gentle };
      return { seed: state.seed, start, step: state.step, hash: state.hash, log };
    });
    if (!now) throw new Error('GameDriver: no run on screen');
    return { sample: this.sample, ...now };
  }

  /** The state once the run has passed `step`, has ended, or waits on an offer. */
  private async past(step: number, grace?: number): Promise<RunState> {
    // Loading and the first frames' shaders take seconds; a run that stands still for longer is stuck.
    const handle = await this.page.waitForFunction(
      ({ step, grace }) => {
        const { __game: game, __pace: pace } = window as unknown as { __game?: Handle; __pace?: Pace };
        if (pace && grace !== undefined) pace.limit = step + grace;
        const state = game?.world();
        return state && (state.step > step || state.ended !== null || state.offer !== null) ? state : null;
      },
      { step, grace },
      { timeout: 60_000 },
    );
    return (await handle.jsonValue()) as RunState;
  }

  /**
   * While a swim steers, the run waits for looks that come late: its time stops (the dev panel's `rate`) `SWIM.grace`
   * steps after the one it waits for, and goes on with the next look. The steps and the log are the same as ever.
   * A spec with a finger of its own holds the run by `window.__pace.limit = 0`, and lets it go with `unpace`.
   */
  async pace(): Promise<void> {
    await this.page.evaluate(async () => {
      const page = window as unknown as { __pace?: Pace };
      if (page.__pace) return;
      const path = '/src/game/current.ts';
      const { currentSession } = await import(/* @vite-ignore */ path);
      const pace: Pace = { limit: Number.POSITIVE_INFINITY, held: false };
      page.__pace = pace;
      const watch = () => {
        const session = currentSession();
        const hold = session !== null && session.world.step >= pace.limit;
        if (session && hold !== pace.held) {
          session.rate = hold ? 0 : 1;
          pace.held = hold;
        }
        requestAnimationFrame(watch);
      };
      watch();
    });
  }

  /** Holds the run where it is, until `runOn` or `unpace`: what is set up next is seen from its first step. */
  async hold(): Promise<void> {
    await this.pace();
    await this.page.evaluate(() => {
      (window as unknown as { __pace: Pace }).__pace.limit = 0;
    });
    await this.page.waitForFunction(() => (window as unknown as { __pace: Pace }).__pace.held, undefined, {
      timeout: 60_000,
    });
  }

  /** Lets the run take so many steps more (a frame's worth over at most) and holds it there, however late the next look. */
  async runOn(steps: number): Promise<void> {
    await this.pace();
    const to = await this.page.evaluate((steps) => {
      const { __game: game, __pace: pace } = window as unknown as { __game: Handle; __pace: Pace };
      pace.limit = (game.world()?.step ?? 0) + steps;
      return pace.limit;
    }, steps);
    await this.page.waitForFunction(
      (to) => {
        const { __game: game, __pace: pace } = window as unknown as { __game: Handle; __pace: Pace };
        return pace.held && (game.world()?.step ?? 0) >= to;
      },
      to,
      { timeout: 60_000 },
    );
  }

  /** The run goes on by itself again. */
  async unpace(): Promise<void> {
    await this.page.evaluate(() => {
      const { __pace: pace } = window as unknown as { __pace?: Pace };
      if (pace) pace.limit = Number.POSITIVE_INFINITY;
    });
  }

  /**
   * Swims to a cell of the sample and comes to rest there, by thumb or keys as the project has them. It
   * finds the way on the map and steers by looking at the creature every few steps. An offer on the way
   * takes its first card (or the one `prefer` names), the project's way, or with `stopAtOffer` ends the swim there; `until` ends it once it holds. Needs `play` first.
   */
  swimTo(cell: Cell, options: SwimOptions = {}): Promise<RunState> {
    return this.swim({ x: cell.x + 0.5, y: cell.y + 0.5 }, true, options);
  }

  /**
   * Feeds until `enough` holds for the run: swims for the nearest food that can be bitten, through it
   * without resting, and on to the next. An offer on the way is taken as in `swimTo`. Food it reached and
   * could not bite, and food with no way that fits the creature, is passed over, so the route always moves on.
   */
  async feedUntil(enough: (state: RunState) => boolean, { stopAtOffer = false } = {}): Promise<RunState> {
    let state = await this.state();
    const passed: Place[] = [];
    // Food passed over by where the creature stood may be reached from elsewhere, and eaten food grows back: the
    // list starts afresh, a few times between two bites, and with none left at all it waits for some to grow.
    const AFRESH = 12;
    let afresh = AFRESH;
    const same = (a: Place, b: Place) => Math.abs(a.x - b.x) < 0.01 && Math.abs(a.y - b.y) < 0.01;
    for (;;) {
      if (enough(state) || (stopAtOffer && state.offer !== null)) return state;
      if (state.ended !== null) throw new Error(`feedUntil: the run ended (${state.ended})`);
      const { creature: c } = state;
      const food = state.food
        .filter((f) => !passed.some((p) => same(p, f)))
        .sort((a, b) => Math.hypot(a.x - c.x, a.y - c.y) - Math.hypot(b.x - c.x, b.y - c.y))[0];
      if (!food && afresh-- > 0) {
        passed.length = 0;
        state = await this.past(state.step + SWIM.second);
        continue;
      }
      if (!food) throw new Error('feedUntil: no food left to swim for');
      // Food by a rock may have no way that fits the creature; it only grows, so it never will.
      if (!hasWay(sampleMap(this.sample, state.seed), c, { x: Math.floor(food.x), y: Math.floor(food.y) })) {
        passed.push(food);
        continue;
      }
      const there = (s: RunState) => !s.food.some((f) => same(f, food));
      // The creature may have grown or drifted since that look, out of the way's reach: then it passes that food.
      const swum = await this.swim(food, false, { stopAtOffer, until: (s) => enough(s) || there(s) }).catch(
        (e: Error) => {
          if (!e.message.startsWith('wayTo:')) throw e;
          return null;
        },
      );
      if (!swum) {
        passed.push(food);
        state = await this.state();
        continue;
      }
      state = swum;
      if (there(state)) afresh = AFRESH;
      else if (!enough(state) && state.offer === null) passed.push(food);
    }
  }

  /**
   * Waits until the run has had `count` events of `type` in all (game-core's `SimEvent['type']`: `fed`,
   * `grew`, `mutated`, `objective_step`, `damaged`, `died`, `run_ended` …). An offer meanwhile takes its
   * first card (or the one `prefer` names), or with `stopAtOffer` ends the wait; a run that ends without them, or goes on for `most` steps, throws.
   */
  async waitFor(
    type: string,
    { count = 1, stopAtOffer = false, most = WAIT.most as number } = {},
  ): Promise<RunState> {
    // Counted in steps: on a busy machine the run goes slower, and only one that stands still is stuck.
    let from = (await this.state()).step;
    const last = from + most;
    for (;;) {
      const handle = await this.page.waitForFunction(
        ({ type, count, step }) => {
          const state = (window as unknown as { __game?: Handle }).__game?.world();
          if (!state) return null;
          return (state.events[type] ?? 0) >= count ||
            state.ended !== null ||
            state.offer !== null ||
            state.step >= step
            ? state
            : null;
        },
        { type, count, step: Math.min(from + WAIT.look, last) },
        { timeout: 60_000 },
      );
      const state = (await handle.jsonValue()) as RunState;
      if ((state.events[type] ?? 0) >= count) return state;
      if (state.ended !== null)
        throw new Error(`waitFor: the run ended (${state.ended}) before ${count} ${type}`);
      if (state.step >= last) throw new Error(`waitFor: no ${count} ${type} in ${most} steps`);
      from = state.step;
      if (state.offer === null) continue;
      if (stopAtOffer) return state;
      await this.choose(this.cardOf(state.offer));
    }
  }

  /** The last run that was left, as the recorder kept it (`window.__game.runs()`): what `replay` takes. */
  async left(): Promise<Recording> {
    const kept = await this.page.evaluate(() => (window as unknown as { __game: Handle }).__game.runs()[0]);
    if (!kept) throw new Error('GameDriver: no run was left');
    const { sample, seed, start, step, hash, log } = kept;
    return { sample, seed, start, step, hash, log };
  }

  /** Swims to a place: to rest there, or through it. */
  private async swim(
    place: Place,
    rest: boolean,
    { stopAtOffer = false, until }: SwimOptions,
  ): Promise<RunState> {
    let state = await this.state();
    const cell = { x: Math.floor(place.x), y: Math.floor(place.y) };
    const way = wayTo(sampleMap(this.sample, state.seed), state.creature, cell);
    way.turns[way.turns.length - 1] = { ...place };
    const { length } = way;
    let looks = Math.ceil((length * SWIM.perCell + SWIM.settle) / SWIM.look);
    let lead: number = SWIM.lead;
    const thumb = this.touch && canDrag(this.page);
    const grab = async (): Promise<Hands> => (thumb ? await thumbHands(this.page) : keyHands(this.page));
    // The thumb goes down only while no offer is open: on an upright phone it would land on the middle card.
    let hands: Hands | null = null;
    await this.pace();
    try {
      for (;;) {
        if (until?.(state)) return state;
        if (state.offer !== null) {
          if (stopAtOffer) return state;
          // One that opened as the thumb came down has a card under it: lifted there, it would press that card.
          await hands?.letGo(true);
          hands = null;
          await this.unpace();
          state = await this.choose(this.cardOf(state.offer));
          continue;
        }
        const { x, y, vx, vy } = state.creature;
        if (state.ended !== null) throw new Error(`swimTo: the run ended (${state.ended})`);
        if (looks-- <= 0)
          throw new Error(`swimTo: not at (${cell.x}, ${cell.y}) in time, but at (${x}, ${y})`);
        const ahead = { x: x + vx * lead, y: y + vy * lead };
        while (way.turns.length > 1) {
          const [next] = way.turns as [Cell];
          if (Math.abs(next.x - ahead.x) > SWIM.turn || Math.abs(next.y - ahead.y) > SWIM.turn) break;
          way.turns.shift();
        }
        const [to] = way.turns as [Cell];
        if (
          way.turns.length === 1 &&
          Math.hypot(to.x - x, to.y - y) <= SWIM.there &&
          (!rest || Math.hypot(vx, vy) <= SWIM.rest)
        )
          return state;
        const steer = (off: number) => (Math.abs(off) > SWIM.dead ? off : 0);
        hands ??= await grab();
        await hands.steer(steer(to.x - ahead.x), steer(to.y - ahead.y));
        const before = state.step;
        state = await this.past(state.step + SWIM.look - 1, SWIM.grace);
        lead = Math.max(SWIM.lead, (state.step - before) / SWIM.second);
      }
    } finally {
      // After a failure the page may be gone: the failure tells why, not the let-go.
      await hands?.letGo(state.offer !== null).catch(() => undefined);
      await this.unpace().catch(() => undefined);
    }
  }

  /** Draws the open offer again through the choice on screen; the state with its new cards. */
  async reroll(by: ChooseBy = this.touch ? 'tap' : 'keys'): Promise<RunState> {
    const before = JSON.stringify((await this.state()).offer);
    const button = this.page.getByTestId('reroll');
    await expect(button).toBeVisible({ timeout: 15_000 });
    if (by === 'keys') await this.page.keyboard.press('KeyR');
    else await (by === 'tap' ? button.tap() : button.click());
    await expect.poll(async () => JSON.stringify((await this.state()).offer)).not.toBe(before);
    return this.state();
  }

  /**
   * Takes a card of the open offer through the choice on screen, by default the project's way, and waits
   * until the run steps on with it.
   */
  async choose(card: number, by: ChooseBy = this.touch ? 'tap' : 'keys'): Promise<RunState> {
    const { step } = await this.state();
    const target = this.page.getByTestId(`card-${card}`).getByRole('button');
    // Under load the choice comes on screen seconds after the run stopped for it.
    await expect(target).toBeVisible({ timeout: 15_000 });
    // The first press selects, the second takes it; under load the second may come before the page knows of
    // the first and select again, so it waits for the card to show it is selected (or the choice to be gone).
    const choice = this.page.getByTestId('choice');
    const selected = () =>
      expect
        .poll(
          async () =>
            (await choice.count()) === 0 ||
            (await target.getAttribute('aria-pressed', { timeout: 500 }).catch(() => null)) === 'true',
        )
        .toBe(true);
    if (by === 'keys') {
      await this.page.keyboard.press(`Digit${card + 1}`);
      await selected();
      await this.takeSelected(() => this.page.keyboard.press('Enter'));
    } else {
      const press = () =>
        by === 'tap' ? target.tap({ timeout: 15_000 }) : target.click({ timeout: 15_000 });
      await press();
      // A press under load is once in a while lost (seen sideways, M2.D4): a second one selects or, if the first
      // came late, takes the card, which is what this is for.
      if (
        !(await selected().then(
          () => true,
          () => false,
        ))
      ) {
        await press();
        await selected();
      }
      await this.takeSelected(press);
    }
    // The page closes the choice at once, the run takes the card at its next step: until then its offer
    // stands, and a look at it then would take the card again.
    const handle = await this.page.waitForFunction(
      (step) => {
        const state = (window as unknown as { __game?: Handle }).__game?.world();
        return state && (state.offer === null || state.step > step || state.ended !== null) ? state : null;
      },
      step,
      { timeout: 30_000 },
    );
    return (await handle.jsonValue()) as RunState;
  }

  /** Presses until the choice is gone: under load the press that takes the card is once in a while lost as well. */
  private async takeSelected(press: () => Promise<void>): Promise<void> {
    const choice = this.page.getByTestId('choice');
    await expect(async () => {
      // One that finds the choice closing under it has nothing left to press.
      if ((await choice.count()) > 0) await press().catch(() => undefined);
      await expect(choice).toHaveCount(0, { timeout: 5_000 });
    }).toPass({ timeout: 60_000 });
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
        const enough = document.documentElement.dataset.motion === 'reduced' ? 1 : 3;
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
