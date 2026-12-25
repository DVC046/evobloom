// The short label over a rare find (docs/game/compendium/effects.md#rare-discovery-fx_discovery): which find it is,
// where, and for how long. A hidden synergy has its own line under the bar already.
import type { SimEvent, World } from '@eb/game-core';
import { rareFind } from '../../rendering/effects/cues';

/** Long enough to read two or three words; the effect itself is shorter. */
export const FIND_SECONDS = 2.5;

export interface Find {
  /** Another find is another key: its label begins anew. */
  readonly key: string;
  /** Its name's text key. */
  readonly name: string;
  /** Its place in the pool and its radius, in u. */
  readonly x: number;
  readonly y: number;
  readonly radius: number;
}

export class Finds {
  /** The newest, while its label shows. */
  now: Find | null = null;
  private left = 0;

  /** One drawn frame: `seconds` of the run's time (0 while paused), and what it brought. */
  tick(seconds: number, heard: readonly SimEvent[], world: World): void {
    this.left -= seconds;
    if (this.left <= 0) this.now = null;
    for (const e of heard) {
      if (e.type !== 'discovered' || (e.kind !== 'organism' && e.kind !== 'resource')) continue;
      const { organisms, resources } = world.content;
      const name = (e.kind === 'organism' ? organisms : resources).get(e.id)?.name;
      const radius = rareFind(e.kind, e.id, world.content);
      if (name === undefined || radius === null) continue;
      this.now = { key: `${e.kind}:${e.id}`, name, x: e.x, y: e.y, radius };
      this.left = FIND_SECONDS;
    }
  }
}
