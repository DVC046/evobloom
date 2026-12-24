// The simple result (docs/game/13-ui-ux.md#results): how the run ended, its time and size, the mutations taken,
// then Play again, the one bright action, under the stage with the creature it made (rendering/stage). Card M4.C1
// adds discoveries and Insight.
import { type CSSProperties, lazy, Suspense, useEffect, useRef } from 'react';
import { useFlow } from '../../app/flow';
import { useT } from '../../i18n/i18n';
import { Icon, isIconName } from '../kit/icons';
import { Button, Panel } from '../kit/kit';
import './result.css';

const StageCanvas = lazy(() => import('../../rendering/stage/StageCanvas'));

const STEPS_PER_SECOND = 60;

/** Minutes and two-digit seconds of `steps`, rounded down. */
export function clockOf(steps: number): { minutes: number; seconds: string } {
  const whole = Math.floor(steps / STEPS_PER_SECOND);
  return { minutes: Math.floor(whole / 60), seconds: String(whole % 60).padStart(2, '0') };
}

export function Result() {
  const t = useT();
  const result = useFlow((s) => s.result);
  const { go, play } = useFlow.getState();
  const actions = useRef<HTMLElement>(null);

  // Play again takes Enter at once.
  useEffect(() => actions.current?.querySelector('button')?.focus({ preventScroll: true }), []);
  useEffect(() => {
    const back = (e: KeyboardEvent) => {
      if (e.code === 'Escape' && !e.repeat) go('title');
    };
    window.addEventListener('keydown', back);
    return () => window.removeEventListener('keydown', back);
  }, [go]);

  if (!result) return null;
  const { outcome, steps, sizeClass, mutations, killedBy } = result;
  const line = outcome === 'died' && killedBy ? 'died_by' : outcome;

  return (
    <section className="eb-screen eb-result" data-outcome={outcome} data-testid="result">
      <div className="eb-scroll">
        <div className="eb-stack">
          <div className="eb-result-stage">
            <Suspense fallback={null}>
              <StageCanvas outcome={outcome} sizeClass={sizeClass} mutations={mutations} />
            </Suspense>
          </div>
          <header className="eb-result-head">
            <h2>{t(`ui.result.outcome.${outcome}`)}</h2>
            <p className="eb-note">{t(`ui.result.line.${line}`, killedBy ? { who: t(killedBy) } : {})}</p>
          </header>
          <Panel>
            <dl className="eb-result-facts">
              <div>
                <dt className="eb-label">{t('ui.result.time')}</dt>
                <dd data-testid="result-time">{t('ui.result.time_value', clockOf(steps))}</dd>
              </div>
              <div>
                <dt className="eb-label">{t('ui.result.size')}</dt>
                <dd data-testid="result-size">{t('ui.result.size_value', { size: sizeClass })}</dd>
              </div>
            </dl>
          </Panel>
          <Panel className="eb-stack">
            <p className="eb-label">{t('ui.result.mutations')}</p>
            {mutations.length > 0 ? (
              <ul className="eb-result-mutations" data-testid="result-mutations">
                {mutations.map(({ family, name, rank }) => (
                  <li key={name} style={{ '--eb-family': `var(--eb-family-${family})` } as CSSProperties}>
                    {isIconName(family) ? <Icon name={family} size={20} /> : null}
                    <span>{t(name)}</span>
                    {rank > 1 ? <span className="eb-result-rank">{t(`ui.rank.${rank}`)}</span> : null}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="eb-note">{t('ui.result.no_mutations')}</p>
            )}
          </Panel>
        </div>
      </div>
      <footer className="eb-result-actions eb-doors" ref={actions}>
        <Button variant="primary" icon="play" data-testid="play-again" onClick={play}>
          {t('ui.result.again')}
        </Button>
        <Button icon="back" data-testid="to-title" onClick={() => go('title')}>
          {t('ui.result.title')}
        </Button>
      </footer>
    </section>
  );
}
