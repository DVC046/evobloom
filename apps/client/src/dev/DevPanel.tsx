// `?dev` (docs/systems/testing.md#the-dev-panel): save the run as a file, hold it, go step by step or slowly, show
// reaches and homes. Development only. It changes how fast the run's time goes, never what a step does.
import { useEffect, useRef, useState } from 'react';
import type { Session } from '../game/session';
import { useT } from '../i18n/i18n';
import { cx } from '../ui/kit/format';
import { Button } from '../ui/kit/kit';
import './dev.css';
import { download, keptRuns, runFileOf } from './recorder';
import { useDevView } from './view';

const SLOW = 0.25;

export default function DevPanel({ session, sample }: { session: Session; sample: string }) {
  const t = useT();
  const [open, setOpen] = useState(true);
  const [held, setHeld] = useState(false);
  const [slow, setSlow] = useState(false);
  const { reaches, homes } = useDevView();
  const line = useRef<HTMLDivElement>(null);
  const [last] = keptRuns();

  useEffect(() => {
    session.rate = held ? 0 : slow ? SLOW : 1;
  }, [session, held, slow]);

  useEffect(() => {
    if (!open) return;
    // Straight into the element, as `?perf` does.
    const show = () => {
      const { seed, step } = session.world;
      if (line.current) line.current.textContent = t('ui.dev.line', { sample, seed: String(seed), step });
    };
    show();
    const id = setInterval(show, 100);
    return () => clearInterval(id);
  }, [session, sample, open, t]);

  /** The first press holds the run; each further one is a step. */
  const step = () => {
    if (held) session.nudge();
    else setHeld(true);
  };

  return (
    <div className={cx('eb-dev', open && 'eb-panel')} data-testid="dev">
      <Button aria-expanded={open} data-testid="dev-open" onClick={() => setOpen(!open)}>
        {t('ui.dev.title')}
      </Button>
      {open ? (
        <>
          <div ref={line} className="eb-dev-line" data-testid="dev-line" />
          <Button aria-pressed={held} data-testid="dev-hold" onClick={() => setHeld(!held)}>
            {t('ui.dev.hold')}
          </Button>
          <Button data-testid="dev-step" onClick={step}>
            {t('ui.dev.step')}
          </Button>
          <Button aria-pressed={slow} data-testid="dev-slow" onClick={() => setSlow(!slow)}>
            {t('ui.dev.slow')}
          </Button>
          <Button
            aria-pressed={reaches}
            data-testid="dev-reaches"
            onClick={() => useDevView.setState({ reaches: !reaches })}
          >
            {t('ui.dev.reaches')}
          </Button>
          <Button
            aria-pressed={homes}
            data-testid="dev-homes"
            onClick={() => useDevView.setState({ homes: !homes })}
          >
            {t('ui.dev.homes')}
          </Button>
          <Button data-testid="dev-save" onClick={() => download(runFileOf(session, sample))}>
            {t('ui.dev.save')}
          </Button>
          {last ? (
            <Button data-testid="dev-save-last" onClick={() => download(last)}>
              {t('ui.dev.save_last')}
            </Button>
          ) : null}
        </>
      ) : null}
    </div>
  );
}
