// The Genetic Archive (docs/game/13-ui-ux.md#the-archive): four tabs of entries, those found with their portrait and
// name, the rest as silhouettes with their clue; an entry opens to its details (Details.tsx).
import { type KeyboardEvent, useEffect, useMemo, useRef, useState } from 'react';
import { useFlow } from '../../../app/flow';
import { useT } from '../../../i18n/i18n';
import { currentProfile } from '../../../platform/host';
import { usePortraits } from '../../../rendering/portrait/usePortraits';
import { cx } from '../../kit/format';
import { Icon, type IconName } from '../../kit/icons';
import { IconButton } from '../../kit/kit';
import { Details } from './Details';
import { EntryPicture } from './EntryPicture';
import { clueOf, type Entry, entriesOf, portraitOf, preciseIn, TABS, type Tab } from './parts';
import './archive.css';

const TAB_ICONS: Readonly<Record<Tab, IconName>> = {
  organisms: 'collection',
  mutations: 'evolution',
  synergies: 'discovery',
  events: 'warning',
};

interface TabsProps {
  tab: Tab;
  found: ReadonlySet<string>;
  onTab(tab: Tab): void;
}

/** The tabs, each with how much of it is found; the arrows move between them. */
function Tabs({ tab, found, onTab }: TabsProps) {
  const t = useT();
  const list = useRef<HTMLDivElement>(null);
  const move = (e: KeyboardEvent) => {
    const by = { ArrowRight: 1, ArrowLeft: -1, Home: -TABS.length, End: TABS.length }[e.key];
    if (by === undefined) return;
    e.preventDefault();
    const at = Math.min(TABS.length - 1, Math.max(0, TABS.indexOf(tab) + by));
    const next = TABS[at] ?? tab;
    onTab(next);
    list.current?.querySelector<HTMLElement>(`[data-tab="${next}"]`)?.focus();
  };
  return (
    <div
      className="eb-archive-tabs"
      role="tablist"
      aria-label={t('ui.archive.title')}
      ref={list}
      onKeyDown={move}
    >
      {TABS.map((name) => {
        const all = entriesOf(name, found);
        const has = all.filter((e) => found.has(e.of.id)).length;
        return (
          <button
            key={name}
            type="button"
            role="tab"
            id={`archive-tab-${name}`}
            className="eb-archive-tab"
            data-tab={name}
            data-testid={`archive-tab-${name}`}
            aria-selected={name === tab}
            aria-controls="archive-panel"
            tabIndex={name === tab ? 0 : -1}
            onClick={() => onTab(name)}
          >
            <Icon name={TAB_ICONS[name]} size={20} />
            <span className="eb-archive-tab-name">{t(`ui.archive.tabs.${name}`)}</span>
            <span className="eb-archive-tab-count" aria-hidden="true">
              {t('ui.archive.count', { found: has, total: all.length })}
            </span>
            <span className="eb-spoken">
              {t('ui.archive.count_label', { found: has, total: all.length })}
            </span>
          </button>
        );
      })}
    </div>
  );
}

interface GridProps {
  entries: readonly Entry[];
  found: ReadonlySet<string>;
  onOpen(id: string): void;
}

function Grid({ entries, found, onOpen }: GridProps) {
  const t = useT();
  const known = useMemo(() => entries.filter((e) => found.has(e.of.id)), [entries, found]);
  const portraits = usePortraits(useMemo(() => known.map((e) => portraitOf(e)), [known]));
  return (
    <ul className="eb-archive-grid">
      {entries.map((entry) => {
        const { id } = entry.of;
        const has = found.has(id);
        return (
          <li key={id}>
            <button
              type="button"
              className={cx('eb-archive-card', !has && 'eb-archive-card--unknown')}
              data-entry={id}
              data-found={has}
              aria-label={has ? undefined : `${t('ui.archive.unknown')}: ${t(clueOf(entry))}`}
              onClick={() => onOpen(id)}
            >
              <EntryPicture
                entry={entry}
                found={has}
                portrait={has ? portraits[known.indexOf(entry)] : undefined}
              />
              {has ? (
                <span className="eb-archive-card-name">{t(entry.of.name)}</span>
              ) : (
                <span className="eb-archive-card-clue">{t(clueOf(entry))}</span>
              )}
            </button>
          </li>
        );
      })}
    </ul>
  );
}

export default function Archive() {
  const t = useT();
  const { go } = useFlow.getState();
  const [profile] = useState(currentProfile);
  const found = useMemo(() => new Set(profile.archive.discovered), [profile]);
  const precise = preciseIn(profile);
  const [tab, setTab] = useState<Tab>('organisms');
  const [open, setOpen] = useState<string | null>(null);
  const body = useRef<HTMLDivElement>(null);
  const left = useRef<string | null>(null);

  const entries = useMemo(() => entriesOf(tab, found), [tab, found]);
  const entry = open === null ? undefined : entries.find((e) => e.of.id === open);
  const [portrait] = usePortraits(
    useMemo(() => (entry && found.has(entry.of.id) ? [portraitOf(entry)] : []), [entry, found]),
  );

  const show = (id: string | null) => {
    left.current = id === null ? open : null;
    setOpen(id);
  };
  const back = () => (open === null ? go('main') : show(null));
  const latest = useRef(back);
  latest.current = back;
  useEffect(() => {
    const press = (e: globalThis.KeyboardEvent) => {
      if (e.code === 'Escape' && !e.repeat) latest.current();
    };
    window.addEventListener('keydown', press);
    return () => window.removeEventListener('keydown', press);
  }, []);

  // What was pressed is gone with its view: the keys go on from the new one, or from the card they came by.
  const first = useRef(true);
  // biome-ignore lint/correctness/useExhaustiveDependencies: `open` is when, not what
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    const card = left.current && body.current?.querySelector<HTMLElement>(`[data-entry="${left.current}"]`);
    if (card) return card.focus();
    body.current?.scrollTo({ top: 0 });
    body.current?.focus({ preventScroll: true });
  }, [open]);

  return (
    <section
      className="eb-screen eb-archive"
      data-testid="archive"
      data-view={entry ? 'one' : 'list'}
      data-tab={tab}
    >
      <header className="eb-header">
        <IconButton icon="back" label={t('ui.common.back')} data-testid="back" onClick={back} />
        <h2>{t('ui.archive.title')}</h2>
      </header>
      {entry ? null : <Tabs tab={tab} found={found} onTab={setTab} />}
      {/* An open entry has nothing to press: it takes the focus itself, so that the arrows scroll it. */}
      <div className="eb-scroll" ref={body} tabIndex={entry ? 0 : -1}>
        {entry ? (
          <Details key={entry.of.id} entry={entry} found={found} precise={precise} portrait={portrait} />
        ) : (
          <div role="tabpanel" id="archive-panel" aria-labelledby={`archive-tab-${tab}`}>
            <Grid entries={entries} found={found} onOpen={show} />
          </div>
        )}
      </div>
    </section>
  );
}
