// One entry of the Archive opened (docs/game/08-discovery.md#the-genetic-archive): found, its portrait, the biome it was
// found in, what it is, what is known of it and its relations; not found yet, its silhouette and its clue, which Field
// Notes makes precise.
import type { ReactNode } from 'react';
import { useT } from '../../../i18n/i18n';
import { Panel } from '../../kit/kit';
import { EntryPicture } from './EntryPicture';
import { biomesOf, clueOf, type Entry, notesOf, type Related, relationsOf } from './parts';
import { useList } from './useList';

const SECOND = 60;

interface Props {
  entry: Entry;
  found: ReadonlySet<string>;
  /** Field Notes is bought. */
  precise: boolean;
  /** Its portrait, once drawn. */
  portrait: string | undefined;
}

/** Each fact as a label and its value. */
function Facts({ facts }: { facts: readonly (readonly [string, ReactNode])[] }) {
  return (
    <dl className="eb-archive-facts">
      {facts.map(([label, value]) => (
        <div key={label}>
          <dt className="eb-label">{label}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
}

/** Its kind of thing: role, family, rarity, size; an event's warning and length. */
function factsOf(entry: Entry, t: ReturnType<typeof useT>): [string, string][] {
  const rarity = (r: string) => [t('ui.archive.rarity'), t(`ui.rarity.${r}`)] as [string, string];
  switch (entry.kind) {
    case 'organism':
      return [
        [t('ui.archive.role'), t(`ui.archive.roles.${entry.of.role}`)],
        rarity(entry.of.rarity),
        [t('ui.result.size'), t('ui.result.size_value', { size: entry.of.sizeClass })],
      ];
    case 'resource':
      return [[t('ui.archive.role'), t('ui.archive.roles.matter')]];
    case 'mutation':
      return [
        [t('ui.archive.family'), t(`ui.family.${entry.of.family}`)],
        rarity(entry.of.rarity),
        [t('ui.archive.ranks'), String(entry.of.ranks.length)],
      ];
    case 'synergy':
      return [];
    case 'event':
      return [
        [t('ui.archive.warns'), t('ui.archive.seconds', { seconds: Math.round(entry.of.warn / SECOND) })],
        [t('ui.archive.lasts'), t('ui.archive.seconds', { seconds: Math.round(entry.of.duration / SECOND) })],
      ];
  }
}

function Clue({ entry, precise }: Pick<Props, 'entry' | 'precise'>) {
  const t = useT();
  const list = useList();
  const notes = notesOf(entry);
  // Field Notes names what the clue only hints at, found or not.
  const names = (all: readonly Related[]) => list([...new Set(all.map((r) => t(r.name)))]);
  const lines = [
    notes.where.length > 0 &&
      t('ui.archive.notes_where', {
        places: list(notes.where.map((role) => t(`ui.archive.modules.${role}`))),
      }),
    notes.when.length > 0 && t('ui.archive.notes_when', { events: names(notes.when) }),
    notes.from !== null && t('ui.archive.notes_from', { seconds: notes.from }),
    notes.research !== null && t('ui.archive.notes_research', { node: t(notes.research) }),
    notes.names.length > 0 &&
      t(entry.kind === 'synergy' ? 'ui.archive.notes_needs' : 'ui.archive.notes_leaned', {
        names: names(notes.names),
      }),
  ].filter((line): line is string => typeof line === 'string');
  return (
    <>
      <Panel className="eb-stack">
        <p className="eb-label">{t('ui.archive.clue')}</p>
        <p data-testid="archive-clue">{t(clueOf(entry))}</p>
      </Panel>
      {precise && lines.length > 0 ? (
        <Panel className="eb-stack">
          <p className="eb-label eb-archive-notes-title">{t('ui.archive.notes')}</p>
          <ul className="eb-archive-notes" data-testid="field-notes">
            {lines.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        </Panel>
      ) : null}
      {precise ? null : <p className="eb-note">{t('ui.archive.notes_locked')}</p>}
    </>
  );
}

/** The names of related entries the player knows: what was found, and food that is no discovery; the rest as one. */
function named(all: readonly Related[], found: ReadonlySet<string>, t: ReturnType<typeof useT>): string[] {
  const known = all.filter((r) => found.has(r.id) || r.kind === 'resource');
  const names = [...new Set(known.map((r) => t(r.name)))];
  return known.length < all.length ? [...names, t('ui.archive.something')] : names;
}

function Relations({ entry, found }: Pick<Props, 'entry' | 'found'>) {
  const t = useT();
  const list = useList();
  const r = relationsOf(entry);
  const rows: [string, string][] = [];
  const add = (label: string, all: readonly Related[]) => {
    if (all.length > 0) rows.push([t(label), list(named(all, found, t))]);
  };
  add('ui.archive.eats', r.eats);
  add('ui.archive.eaten_by', r.eatenBy);
  if (r.leans) rows.push([t('ui.archive.leans'), t(`ui.family.${r.leans}`)]);
  add('ui.archive.leaned_by', r.leanedBy);
  add(entry.kind === 'synergy' ? 'ui.archive.needs' : 'ui.archive.part_of', r.with);
  add(entry.kind === 'event' ? 'ui.archive.brings' : 'ui.archive.brought_by', r.brings);
  if (rows.length === 0) return null;
  return (
    <Panel className="eb-stack">
      <p className="eb-label">{t('ui.archive.relations')}</p>
      <div data-testid="archive-relations">
        <Facts facts={rows} />
      </div>
    </Panel>
  );
}

export function Details({ entry, found, precise, portrait }: Props) {
  const t = useT();
  const list = useList();
  const known = found.has(entry.of.id);
  const biomes = biomesOf(entry).map((b) => t(b.name));
  return (
    <div className="eb-archive-one" data-testid="archive-entry" data-entry={entry.of.id} data-found={known}>
      <div className="eb-stack">
        <EntryPicture entry={entry} found={known} portrait={portrait} large />
        <h3 className="eb-archive-name">{known ? t(entry.of.name) : t('ui.archive.unknown')}</h3>
      </div>
      <div className="eb-stack">
        {known ? (
          <>
            <Panel className="eb-stack">
              <p>{t(entry.of.hint)}</p>
              {entry.kind === 'mutation' ? <p className="eb-note">{t(entry.of.blurb)}</p> : null}
              <Facts
                facts={[
                  ...(biomes.length > 0 ? [[t('ui.archive.found_in'), list(biomes)] as const] : []),
                  ...factsOf(entry, t),
                ]}
              />
            </Panel>
            <Relations entry={entry} found={found} />
          </>
        ) : (
          <Clue entry={entry} precise={precise} />
        )}
      </div>
    </div>
  );
}
