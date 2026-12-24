// An entry's picture: found, its portrait once drawn (a mutation's still meanwhile, else its icon); not found, an
// organism's silhouette (`Silhouette`, M4.B2) or the dim icon of its kind.

import { cx } from '../../kit/format';
import { Icon, type IconName, isIconName } from '../../kit/icons';
import { partPicture } from '../../kit/pictures';
import { Silhouette } from '../../kit/pictures/biomes';
import type { Entry } from './parts';

/** The icon of an entry's kind; a mutation's is its family's. */
export function iconOf(entry: Entry): IconName {
  switch (entry.kind) {
    case 'organism':
      return 'collection';
    case 'resource':
      return 'discovery';
    case 'mutation':
      return isIconName(entry.of.family) ? entry.of.family : 'evolution';
    case 'synergy':
      return 'discovery';
    case 'event':
      return 'warning';
  }
}

interface Props {
  entry: Entry;
  found: boolean;
  portrait: string | undefined;
  /** As the opened entry, not as a card. */
  large?: boolean;
}

export function EntryPicture({ entry, found, portrait, large }: Props) {
  const still = found && entry.kind === 'mutation' ? partPicture(entry.of.id) : undefined;
  const src = found ? (portrait ?? still) : undefined;
  return (
    <span
      className={cx(
        'eb-archive-picture',
        large && 'eb-archive-picture--large',
        !found && 'eb-archive-picture--unknown',
      )}
      data-drawn={found && portrait !== undefined}
    >
      {src ? <img src={src} alt="" draggable={false} /> : null}
      {!src && !found && entry.kind === 'organism' ? <Silhouette of={entry.of.id} /> : null}
      {!src && (found || entry.kind !== 'organism') ? (
        <Icon name={iconOf(entry)} size={large ? 56 : 40} />
      ) : null}
    </span>
  );
}
