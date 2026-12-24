// The results (docs/game/13-ui-ux.md#results): how the run ended, under the stage with the creature it made
// (rendering/stage); its species to name on success; its facts, the mutations, what is new to the Archive one by
// one, the Insight counted up. Play again is the one bright action.
import { MAX_SPECIES_NAME } from '@eb/shared/schemas';
import { type CSSProperties, lazy, type RefObject, Suspense, useEffect, useRef, useState } from 'react';
import { type RunResult, useFlow } from '../../../app/flow';
import { useT } from '../../../i18n/i18n';
import { changeProfile, currentProfile } from '../../../platform/host';
import { signed } from '../../kit/format';
import { Icon, isIconName } from '../../kit/icons';
import { Button, Meter, Panel } from '../../kit/kit';
import { COUNT_MS, clockOf, countAt, nameFrom } from './parts';
import './results.css';

const StageCanvas = lazy(() => import('../../../rendering/stage/StageCanvas'));

/** What an arrow key scrolls, in px. */
const SCROLL_STEP = 80;

/** Whether `box` has come into view: on a phone what is new lies under the fold, and must not play unseen. */
function useSeen(box: RefObject<HTMLElement | null>): boolean {
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    if (seen || !box.current) return;
    const watch = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) setSeen(true);
    });
    watch.observe(box.current);
    return () => watch.disconnect();
  }, [box, seen]);
  return seen;
}

/** Counts up to `to` from when it may `start`; at once under reduced motion. */
function useCountUp(to: number, start: boolean): number {
  const [shown, setShown] = useState(0);
  useEffect(() => {
    if (!start) return;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return setShown(to);
    const from = performance.now();
    let frame = requestAnimationFrame(function count(now) {
      setShown(countAt(to, now - from));
      if (now - from < COUNT_MS) frame = requestAnimationFrame(count);
    });
    return () => cancelAnimationFrame(frame);
  }, [to, start]);
  return shown;
}

/** The species' name, the player's to change: kept on Enter or on leaving the field, Escape takes it back. */
function SpeciesName({ id, given }: { id: string; given: string }) {
  const t = useT();
  const [name, setName] = useState(given);
  const [typed, setTyped] = useState(given);
  const undone = useRef(false);

  const keep = () => {
    const others = currentProfile().species.filter((s) => s.id !== id);
    const next = undone.current
      ? name
      : nameFrom(
          typed,
          name,
          others.map((s) => s.name),
        );
    undone.current = false;
    setTyped(next);
    if (next === name) return;
    setName(next);
    void changeProfile((h) => h.renameSpecies(id, next));
  };

  return (
    <Panel className="eb-stack">
      <label className="eb-label" htmlFor="species-name">
        {t('ui.result.species')}
      </label>
      <input
        id="species-name"
        className="eb-result-name"
        data-testid="species-name"
        value={typed}
        maxLength={MAX_SPECIES_NAME}
        autoComplete="off"
        autoCapitalize="words"
        spellCheck={false}
        enterKeyHint="done"
        onChange={(e) => setTyped(e.target.value)}
        onBlur={keep}
        onKeyDown={(e) => {
          if (e.nativeEvent.isComposing) return;
          if (e.key === 'Escape') {
            // Not the screen's Escape, which leaves for the title.
            e.stopPropagation();
            undone.current = true;
          }
          if (e.key === 'Escape' || e.key === 'Enter') e.currentTarget.blur();
        }}
      />
      <p className="eb-note">{t('ui.result.species_note')}</p>
    </Panel>
  );
}

function Mutations({ mutations }: Pick<RunResult, 'mutations'>) {
  const t = useT();
  return (
    <Panel className="eb-stack">
      <p className="eb-label">{t('ui.result.mutations')}</p>
      {mutations.length > 0 ? (
        <ul className="eb-result-list" data-testid="result-mutations">
          {mutations.map(({ id, family, name, rank }) => (
            <li key={id} style={{ '--eb-family': `var(--eb-family-${family})` } as CSSProperties}>
              {isIconName(family) ? <Icon name={family} size={20} /> : null}
              <span>{t(name)}</span>
              {rank > 1 ? <span className="eb-result-aside">{t(`ui.rank.${rank}`)}</span> : null}
            </li>
          ))}
        </ul>
      ) : (
        <p className="eb-note">{t('ui.result.no_mutations')}</p>
      )}
    </Panel>
  );
}

function Discoveries({ discoveries }: Pick<RunResult, 'discoveries'>) {
  const t = useT();
  const list = useRef<HTMLUListElement>(null);
  const seen = useSeen(list);
  return (
    <Panel className="eb-stack">
      <p className="eb-label">{t('ui.result.discoveries')}</p>
      {discoveries.length > 0 ? (
        <ul className="eb-result-list" data-testid="result-discoveries" data-seen={seen} ref={list}>
          {discoveries.map(({ id, kind, name }, i) => (
            <li key={id} className="eb-result-new" style={{ '--eb-turn': i } as CSSProperties}>
              <Icon name={isIconName(id) ? id : 'discovery'} size={20} />
              <span>{t(name)}</span>
              <span className="eb-result-aside">{t(`ui.result.kind.${kind}`)}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="eb-note">{t('ui.result.no_discoveries')}</p>
      )}
    </Panel>
  );
}

function Insight({ insight }: Pick<RunResult, 'insight'>) {
  const t = useT();
  const { gained, total, next } = insight;
  const line = useRef<HTMLParagraphElement>(null);
  const shown = useCountUp(gained, useSeen(line));
  return (
    <Panel className="eb-stack">
      <p className="eb-result-insight" ref={line}>
        <Icon name="insight" size={24} />
        <span className="eb-label">{t('ui.result.insight')}</span>
        <strong data-testid="result-insight" data-gained={gained}>
          {signed(shown)}
        </strong>
      </p>
      {next ? (
        <Meter
          label={t('ui.result.towards', { name: t(next.name) })}
          value={total - gained + shown}
          max={next.cost}
          tone="evolution"
        />
      ) : (
        <p className="eb-note">{t('ui.result.insight_total', { total })}</p>
      )}
    </Panel>
  );
}

export default function Results() {
  const t = useT();
  const result = useFlow((s) => s.result);
  const { go, play } = useFlow.getState();
  const body = useRef<HTMLDivElement>(null);
  const details = useRef<HTMLDivElement>(null);
  const actions = useRef<HTMLElement>(null);

  // Play again takes Enter at once.
  useEffect(() => actions.current?.querySelector('button')?.focus({ preventScroll: true }), []);
  useEffect(() => {
    const press = (e: KeyboardEvent) => {
      if (e.code === 'Escape' && !e.repeat) go('title');
      if (e.target instanceof HTMLInputElement) return;
      const way = e.code === 'ArrowDown' ? 1 : e.code === 'ArrowUp' ? -1 : 0;
      // The layout says which of the two scrolls; the other has nowhere to go.
      for (const box of [body, details]) if (way) box.current?.scrollBy({ top: way * SCROLL_STEP });
    };
    window.addEventListener('keydown', press);
    return () => window.removeEventListener('keydown', press);
  }, [go]);

  if (!result) return null;
  const { outcome, steps, sizeClass, mutations, killedBy, energy, objective, discoveries, insight, species } =
    result;
  const line = outcome === 'died' && killedBy ? 'died_by' : outcome;
  const facts = [
    ['time', t('ui.result.time_value', clockOf(steps))],
    ['size', t('ui.result.size_value', { size: sizeClass })],
    ['energy', String(Math.floor(energy))],
    ['objective', t('ui.result.objective_value', { ...objective })],
  ] as const;

  return (
    <section className="eb-screen eb-result" data-outcome={outcome} data-testid="result">
      <div className="eb-result-body" ref={body}>
        <div className="eb-result-stage">
          <Suspense fallback={null}>
            <StageCanvas outcome={outcome} sizeClass={sizeClass} mutations={mutations} />
          </Suspense>
        </div>
        <div className="eb-result-details" ref={details}>
          <header className="eb-result-head">
            <h2>{t(`ui.result.outcome.${outcome}`)}</h2>
            <p className="eb-note">{t(`ui.result.line.${line}`, killedBy ? { who: t(killedBy) } : {})}</p>
          </header>
          {species ? <SpeciesName key={species.id} id={species.id} given={species.name} /> : null}
          <Panel>
            <dl className="eb-result-facts">
              {facts.map(([fact, value]) => (
                <div key={fact}>
                  <dt className="eb-label">{t(`ui.result.${fact}`)}</dt>
                  <dd data-testid={`result-${fact}`}>{value}</dd>
                </div>
              ))}
            </dl>
          </Panel>
          <Mutations mutations={mutations} />
          <Discoveries discoveries={discoveries} />
          <Insight insight={insight} />
        </div>
      </div>
      <footer className="eb-result-actions" ref={actions}>
        <Button variant="primary" icon="play" data-testid="play-again" onClick={play}>
          {t('ui.result.again')}
        </Button>
        {/* The Archive opens with card M4.C2, the research with M4.C3. */}
        <Button icon="archive" data-testid="to-archive" disabled>
          {t('ui.result.archive')}
        </Button>
        <Button icon="research" data-testid="to-research" disabled>
          {t('ui.result.research')}
        </Button>
        <Button icon="back" data-testid="to-title" onClick={() => go('title')}>
          {t('ui.result.title')}
        </Button>
      </footer>
    </section>
  );
}
