// What every host shares: the ops as changes to the profile, one at a time. A host says how a
// profile is loaded and stored.
import { newProfile, type Profile, Settings } from '@eb/shared/schemas/profile';
import type { Changed, Host, Loaded, RunSummary, SaveProblem } from './host';

export interface Stored {
  saved: boolean;
  problem: SaveProblem | null;
}

const NOT_YET = { ok: false, reason: 'not_yet' } as const;

export abstract class BaseHost implements Host {
  protected profile: Profile = newProfile();
  private queue: Promise<unknown> = Promise.resolve();

  protected abstract open(): Promise<Loaded>;
  protected abstract store(profile: Profile): Promise<Stored>;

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

  async finishRun(_summary: RunSummary): Promise<Changed> {
    return NOT_YET;
  }
  async research(_node: string): Promise<Changed> {
    return NOT_YET;
  }
  async renameSpecies(_species: string, _name: string): Promise<Changed> {
    return NOT_YET;
  }
  async favourite(_species: string): Promise<Changed> {
    return NOT_YET;
  }
  async exportProfile(): Promise<typeof NOT_YET> {
    return NOT_YET;
  }
  async importProfile(_text: string): Promise<Changed> {
    return NOT_YET;
  }

  /** The change holds for this visit even when it could not be stored; the answer says which. */
  private change(make: (profile: Profile) => Profile): Promise<Changed> {
    return this.inTurn(async () => {
      this.profile = make(this.profile);
      return { ok: true, profile: this.profile, ...(await this.store(this.profile)) };
    });
  }

  private inTurn<T>(work: () => Promise<T>): Promise<T> {
    const result = this.queue.then(work);
    this.queue = result.catch(() => undefined);
    return result;
  }
}
