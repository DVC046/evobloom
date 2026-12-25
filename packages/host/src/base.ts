// What every host shares: the ops as changes to the profile, one at a time. A host says how a
// profile is loaded and stored.
import type { Research } from '@eb/shared/schemas';
import { newProfile, type Profile, Settings } from '@eb/shared/schemas/profile';
import type { Changed, Finished, Host, Loaded, RunSummary, SaveProblem } from './host';
import * as ops from './ops';
import { fromFile, toFile } from './transfer';

export interface Stored {
  saved: boolean;
  problem: SaveProblem | null;
}

export abstract class BaseHost implements Host {
  protected profile: Profile = newProfile();
  /** Changes of this visit that no store took: made again over what another tab saved meanwhile. */
  private unsaved: ops.Op[] = [];
  private queue: Promise<unknown> = Promise.resolve();

  protected abstract open(): Promise<Loaded>;
  protected abstract store(profile: Profile): Promise<Stored>;

  /** The profile another tab saved since this one last looked, or null. */
  protected async latest(): Promise<Profile | null> {
    return null;
  }
  /** Runs `work` while no other tab changes the profile. */
  protected alone<T>(work: () => Promise<T>): Promise<T> {
    return work();
  }
  /** Keeps a copy of the profile before an import replaces it. */
  protected async keepAside(): Promise<void> {}

  load(): Promise<Loaded> {
    return this.inTurn(async () => {
      const loaded = await this.open();
      this.profile = loaded.profile;
      return loaded;
    });
  }

  saveSettings(settings: Settings): Promise<Changed> {
    return this.change((profile) => ({ ...profile, settings: Settings.parse(settings) }));
  }

  async finishRun(summary: RunSummary, recorded: ops.Recorded): Promise<Finished> {
    let gains = ops.NO_GAINS;
    const answer = await this.change(
      ops.finishRun(summary, recorded, (g) => {
        gains = g;
      }),
    );
    return answer.ok ? { ...answer, gains } : answer;
  }

  research(node: Pick<Research, 'id' | 'cost'>): Promise<Changed> {
    return this.change(ops.research(node));
  }

  renameSpecies(species: string, name: string): Promise<Changed> {
    return this.change(ops.renameSpecies(species, name));
  }

  favourite(species: string | null): Promise<Changed> {
    return this.change(ops.favourite(species));
  }

  chooseAdaptation(mutation: string | null): Promise<Changed> {
    return this.change(ops.chooseAdaptation(mutation));
  }

  learnLessons(ids: readonly string[]): Promise<Changed> {
    return this.change(ops.learnLessons(ids));
  }

  exportProfile(): Promise<string> {
    return this.inTurn(async () => {
      await this.catchUp();
      return toFile(this.profile);
    });
  }

  importProfile(text: string): Promise<Changed> {
    const read = fromFile(text);
    return this.change(() => read, typeof read !== 'string');
  }

  /** The change holds for this visit even when it could not be stored; the answer says which. */
  private change(make: ops.Op, replaces = false): Promise<Changed> {
    return this.inTurn(async () => {
      await this.catchUp();
      const made = make(this.profile);
      if (typeof made === 'string') return { ok: false, reason: made, profile: this.profile };
      if (replaces) await this.keepAside();
      this.profile = made;
      const stored = await this.store(made);
      this.unsaved = stored.saved ? [] : [...this.unsaved, make];
      return { ok: true, profile: made, ...stored };
    });
  }

  private async catchUp(): Promise<void> {
    const theirs = await this.latest();
    if (!theirs) return;
    this.profile = this.unsaved.reduce((profile, make) => {
      const made = make(profile);
      return typeof made === 'string' ? profile : made;
    }, theirs);
  }

  private inTurn<T>(work: () => Promise<T>): Promise<T> {
    const result = this.queue.then(() => this.alone(work));
    this.queue = result.catch(() => undefined);
    return result;
  }
}
