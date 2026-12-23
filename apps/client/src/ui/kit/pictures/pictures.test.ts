// Every mutation has its icon and its card picture (M2.B2): a new mutation brings both.
import { MUTATIONS } from '@eb/game-data';
import { describe, expect, it } from 'vitest';
import { isIconName } from '../icons';
import { PICTURE_IDS, partPicture } from './index';

describe('the kit pictures', () => {
  it('every mutation has an icon and a still, and no still is left without its mutation', () => {
    const ids = MUTATIONS.map((m) => m.id).sort();
    expect(ids.filter((id) => !isIconName(id))).toEqual([]);
    expect(ids.filter((id) => partPicture(id) === undefined)).toEqual([]);
    expect(PICTURE_IDS).toEqual(ids);
  });
});
