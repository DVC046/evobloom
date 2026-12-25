// The title: the name, the way into a run and a little pool with the Primitive Blob, laid out by the
// screen class (docs/game/13-ui-ux.md#screens). The 3D chunk loads behind the words. The menu opens the
// main screen, with everything that lasts between runs.
import { lazy, Suspense } from 'react';
import { useFlow } from '../../app/flow';
import { doorTo, useDoorBack } from '../../app/focus';
import { useT } from '../../i18n/i18n';
import { useSaves } from '../../platform/host';
import { useProbe } from '../../rendering/probe/probe-store';
import { Button } from '../kit/kit';

const TitleCanvas = lazy(() => import('../../rendering/title/TitleCanvas'));

export function Title() {
  const t = useT();
  const { go, play } = useFlow.getState();
  const backend = useProbe((s) => s.backend);
  const { saved, problem } = useSaves();
  useDoorBack();

  return (
    <section className="eb-title">
      <div className="eb-title-stage">
        <Suspense fallback={null}>
          <TitleCanvas />
        </Suspense>
      </div>

      <header className="eb-title-brand">
        <p className="eb-label">{t('ui.title.eyebrow')}</p>
        <h1>{t('ui.title.name')}</h1>
        <p className="eb-note">{t('ui.title.tagline')}</p>
      </header>

      <footer className="eb-title-actions">
        <div className="eb-doors">
          <Button variant="primary" icon="play" data-testid="play" onClick={play}>
            {t('ui.title.play')}
          </Button>
          <Button icon="collection" {...doorTo('main')} data-testid="open-main" onClick={() => go('main')}>
            {t('ui.title.menu')}
          </Button>
        </div>
        <p className="eb-note" role="status" data-save-problem={problem ?? undefined}>
          {problem ? t(`ui.saves.${problem}`) : null}
        </p>
        <div className="eb-row">
          <Button
            variant="quiet"
            icon="settings"
            {...doorTo('settings')}
            data-testid="open-settings"
            onClick={() => go('settings')}
          >
            {t('ui.title.settings')}
          </Button>
          {import.meta.env.DEV ? (
            <Button variant="quiet" data-testid="open-gallery" onClick={() => go('gallery')}>
              {t('ui.title.gallery')}
            </Button>
          ) : null}
        </div>
        <p className="eb-status">
          <span>{t('ui.status.version', { version: __APP_VERSION__ })}</span>
          <span data-renderer={backend}>{t(`ui.status.renderer.${backend}`)}</span>
          <span data-saves={saved ? 'device' : 'none'}>
            {saved ? t('ui.status.saves') : t('ui.status.unsaved')}
          </span>
        </p>
      </footer>
    </section>
  );
}
