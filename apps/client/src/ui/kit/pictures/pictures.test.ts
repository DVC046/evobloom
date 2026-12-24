// Every mutation has its icon and its card picture (M2.B2); every open biome its picture and every organism its
// silhouette (M4.B2): new content brings them.
import { BIOMES, MUTATIONS, ORGANISMS } from '@eb/game-data';
import { describe, expect, it } from 'vitest';
import { isIconName } from '../icons';
import { LOCKED_BIOMES } from './biomes';
import { BIOME_PICTURE_IDS, PICTURE_IDS, partPicture, SILHOUETTE_IDS } from './index';

describe('the kit pictures', () => {
  it('every mutation has an icon and a still, and no still is left without its mutation', () => {
    const ids = MUTATIONS.map((m) => m.id).sort();
    expect(ids.filter((id) => !isIconName(id))).toEqual([]);
    expect(ids.filter((id) => partPicture(id) === undefined)).toEqual([]);
    expect(PICTURE_IDS).toEqual(ids);
  });

  it('every open biome has its picture, every organism its silhouette, none left over', () => {
    expect(BIOME_PICTURE_IDS).toEqual(
      BIOMES.filter((b) => b.available)
        .map((b) => b.id)
        .sort(),
    );
    expect(SILHOUETTE_IDS).toEqual(ORGANISMS.map((o) => o.id).sort());
  });

  it('a biome to come is not content yet', () => {
    const ids = new Set(BIOMES.map((b) => b.id));
    expect(LOCKED_BIOMES.filter((id) => ids.has(id))).toEqual([]);
  });
});
