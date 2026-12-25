// The collection (docs/game/08-discovery.md#species): the player's species as portraits; one opened with its name to
// change, its facts and its mutations in the order they grew; the favourite; two side by side.
import type { Species } from '@eb/shared/schemas';
import { type CSSProperties, useEffect, useMemo, useRef, useState } from 'react';
import { useFlow } from '../../../app/flow';
import { useI18n, useT } from '../../../i18n/i18n';
import { changeProfile, currentProfile } from '../../../platform/host';
import { usePortraits } from '../../../rendering/portrait/usePortraits';
import { cx } from '../../kit/format';
import { Icon, isIconName } from '../../kit/icons';
import { Button, IconButton, Panel } from '../../kit/kit';
import { backFrom, compare, grownOf, orderOf, portraitOf, type View } from './parts';
import { SpeciesName } from './SpeciesName';
import './collection.css';

/** The day of a run in the player's language. */
function useDay(): (date: string) => string {
  const { locale } = useI18n();
  return useMemo(() => {
    const format = new Intl.DateTimeFormat(locale === 'qps' ? 'en' : locale, { dateStyle: 'medium' });
    // Without a time the day would be read as UTC, and be the day before west of it.
    return (date) => format.format(new Date(`${date}T00:00:00`));
  }, [locale]);
}

/** Its portrait, an icon until it is drawn and where there is no 3D. */
function Portrait({ url }: { url: string | undefined }) {
  return (
    <span className="eb-species-portrait" data-drawn={url !== undefined}>
      {url ? <img src={url} alt="" draggable={false} /> : <Icon name="collection" size={40} />}
    </span>
  );
}

interface ListProps {
  species: readonly Species[];
  favourite: string | null;
  onPick(id: string): void;
}

function List({ species, favourite, onPick }: ListProps) {
  const t = useT();
  const day = useDay();
  const portraits = usePortraits(useMemo(() => species.map(portraitOf), [species]));
  return (
    <ul className="eb-species-list">
      {species.map((s, i) => (
        <li key={s.id}>
          <button
            type="button"
            className={cx('eb-species-card', s.id === favourite && 'eb-species-card--favourite')}
            data-species={s.id}
            onClick={() => onPick(s.id)}
          >
            <Portrait url={portraits[i]} />
            <span className="eb-species-name">{s.name}</span>
            {s.id === favourite ? (
              <span className="eb-species-mark">
                <Icon name="health" size={16} />
                {t('ui.collection.favourite')}
              </span>
            ) : (
              <span className="eb-note">{day(s.date)}</span>
            )}
          </button>
        </li>
      ))}
    </ul>
  );
}

function History({ species }: { species: Species }) {
  const t = useT();
  const grown = grownOf(species);
  return (
    <Panel className="eb-stack">
      <p className="eb-label">{t('ui.collection.history')}</p>
      {grown.length > 0 ? (
        <ol className="eb-species-rows" data-testid="species-history">
          {grown.map(({ mutation: { id, family, name }, rank }) => (
            <li key={id} style={{ '--eb-family': `var(--eb-family-${family})` } as CSSProperties}>
              {isIconName(family) ? <Icon name={family} size={20} /> : null}
              <span>{t(name)}</span>
              {rank > 1 ? <strong>{t(`ui.rank.${rank}`)}</strong> : null}
            </li>
          ))}
        </ol>
      ) : (
        <p className="eb-note">{t('ui.collection.bare')}</p>
      )}
    </Panel>
  );
}

interface OneProps {
  species: Species;
  favourite: boolean;
  /** Another one to compare it with. */
  comparable: boolean;
  onNamed(): void;
  onFavourite(): void;
  onCompare(): void;
}

function One({ species, favourite, comparable, onNamed, onFavourite, onCompare }: OneProps) {
  const t = useT();
  const day = useDay();
  const [portrait] = usePortraits(useMemo(() => [portraitOf(species)], [species]));
  return (
    <div className="eb-species-one" data-testid="species" data-favourite={favourite}>
      <div className="eb-stack">
        <Portrait url={portrait} />
        <div className="eb-species-actions">
          <Button icon="health" aria-pressed={favourite} data-testid="favourite" onClick={onFavourite}>
            {t(favourite ? 'ui.collection.favourite' : 'ui.collection.make_favourite')}
          </Button>
          <Button icon="collection" data-testid="compare" disabled={!comparable} onClick={onCompare}>
            {t('ui.collection.compare')}
          </Button>
        </div>
      </div>
      <div className="eb-stack">
        <Panel className="eb-stack">
          <SpeciesName
            id={species.id}
            given={species.name}
            label={t('ui.collection.name')}
            note={t('ui.collection.name_note')}
            onNamed={onNamed}
          />
        </Panel>
        <Panel>
          <dl className="eb-species-facts">
            <div>
              <dt className="eb-label">{t('ui.result.size')}</dt>
              <dd>{t('ui.result.size_value', { size: species.sizeClass })}</dd>
            </div>
            <div>
              <dt className="eb-label">{t('ui.collection.date')}</dt>
              <dd>{day(species.date)}</dd>
            </div>
            <div>
              <dt className="eb-label">{t('ui.collection.seed')}</dt>
              <dd>{species.seed}</dd>
            </div>
          </dl>
        </Panel>
        <History species={species} />
      </div>
    </div>
  );
}

function Two({ pair }: { pair: readonly [Species, Species] }) {
  const t = useT();
  const day = useDay();
  const [a, b] = pair;
  const portraits = usePortraits(useMemo(() => [portraitOf(a), portraitOf(b)], [a, b]));
  const rankOf = (rank: number) => (rank === 0 ? '–' : t(`ui.rank.${rank}`));
  const rows = [
    { key: 'size', name: t('ui.result.size'), values: pair.map((s) => String(s.sizeClass)) },
    { key: 'date', name: t('ui.collection.date'), values: pair.map((s) => day(s.date)) },
    ...compare(a, b).map(({ mutation, ranks }) => ({
      key: mutation.id,
      name: t(mutation.name),
      values: ranks.map(rankOf),
    })),
  ];
  return (
    <table className="eb-species-two" data-testid="comparison">
      <thead>
        <tr>
          <td />
          {pair.map((s, i) => (
            <th key={s.id} scope="col">
              <Portrait url={portraits[i]} />
              <span className="eb-species-name">{s.name}</span>
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map(({ key, name, values }) => (
          <tr key={key} data-row={key} data-same={values[0] === values[1]}>
            <th scope="row">{name}</th>
            <td>{values[0]}</td>
            <td>{values[1]}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export default function Collection() {
  const t = useT();
  const { go, play } = useFlow.getState();
  const [profile, setProfile] = useState(currentProfile);
  const [view, setView] = useState<View>({ at: 'list' });
  const body = useRef<HTMLDivElement>(null);
  const left = useRef<string | null>(null);

  const species = useMemo(() => orderOf(profile), [profile]);
  const find = (id: string) => species.find((s) => s.id === id);
  const one = view.at === 'list' ? undefined : find(view.id);
  const other = view.at === 'two' ? find(view.other) : undefined;
  const others = useMemo(
    () => (view.at === 'pick' ? species.filter((s) => s.id !== view.id) : species),
    [species, view],
  );

  const show = (next: View) => {
    left.current = next.at === 'list' && view.at !== 'list' ? view.id : null;
    setView(next);
  };
  const back = () => {
    const next = backFrom(view);
    if (next) show(next);
    else go('main');
  };
  const latest = useRef(back);
  latest.current = back;
  useEffect(() => {
    const press = (e: KeyboardEvent) => {
      if (e.code === 'Escape' && !e.repeat) latest.current();
    };
    window.addEventListener('keydown', press);
    return () => window.removeEventListener('keydown', press);
  }, []);

  // What was pressed is gone with its view: the keys go on from the new one, or from the card they came by.
  const first = useRef(true);
  // biome-ignore lint/correctness/useExhaustiveDependencies: `view` is when, not what
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    const card = left.current && body.current?.querySelector<HTMLElement>(`[data-species="${left.current}"]`);
    if (card) return card.focus();
    body.current?.scrollTo({ top: 0 });
    body.current?.focus({ preventScroll: true });
  }, [view]);

  const favour = async (id: string) => {
    const next = profile.favourite === id ? null : id;
    setProfile((await changeProfile((h) => h.favourite(next))).profile);
  };

  const title = view.at === 'pick' ? 'pick' : view.at === 'two' ? 'comparison' : 'title';
  return (
    <section className="eb-screen eb-collection" data-testid="collection" data-view={view.at}>
      <header className="eb-header">
        <IconButton icon="back" label={t('ui.common.back')} data-testid="back" onClick={back} />
        <h2>{t(`ui.collection.${title}`)}</h2>
      </header>
      {/* The comparison has nothing to press: it takes the focus itself, so that the arrows scroll it. */}
      <div className="eb-scroll" ref={body} tabIndex={other ? 0 : -1}>
        {species.length === 0 ? (
          <div className="eb-species-none" data-testid="no-species">
            <Icon name="collection" size={56} />
            <p>{t('ui.collection.none')}</p>
            <Button variant="primary" icon="play" data-testid="play" onClick={play}>
              {t('ui.title.play')}
            </Button>
          </div>
        ) : null}
        {view.at === 'list' && species.length > 0 ? (
          <List species={species} favourite={profile.favourite} onPick={(id) => show({ at: 'one', id })} />
        ) : null}
        {view.at === 'pick' ? (
          <List
            species={others}
            favourite={profile.favourite}
            onPick={(id) => show({ at: 'two', id: view.id, other: id })}
          />
        ) : null}
        {view.at === 'one' && one ? (
          <One
            key={one.id}
            species={one}
            favourite={one.id === profile.favourite}
            comparable={species.length > 1}
            onNamed={() => setProfile(currentProfile())}
            onFavourite={() => void favour(one.id)}
            onCompare={() => show({ at: 'pick', id: one.id })}
          />
        ) : null}
        {one && other ? <Two pair={[one, other]} /> : null}
      </div>
    </section>
  );
}
