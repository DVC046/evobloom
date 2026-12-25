// The main screen (docs/game/13-ui-ux.md#screens): the favourite species large and turning on the result's stage
// (rendering/stage), the newest while there is no favourite, the bare Blob before the first; Play at the thumb and
// the doors to what lasts between runs.
import { BODIES } from '@eb/game-data';
import { lazy, Suspense, useEffect, useState } from 'react';
import { type Screen, useFlow } from '../../../app/flow';
import { doorTo, useDoorBack } from '../../../app/focus';
import { useT } from '../../../i18n/i18n';
import { currentProfile } from '../../../platform/host';
import type { IconName } from '../../kit/icons';
import { Button, Chip, IconButton } from '../../kit/kit';
import { shownOf } from '../collection/parts';
import './main.css';

const StageCanvas = lazy(() => import('../../../rendering/stage/StageCanvas'));

const DOORS: readonly { name: string; icon: IconName; to: Screen | null }[] = [
  { name: 'archive', icon: 'archive', to: 'archive' },
  { name: 'research', icon: 'research', to: 'research' },
  { name: 'collection', icon: 'collection', to: 'collection' },
  { name: 'biomes', icon: 'biomes', to: 'biomes' },
];

const NO_MUTATIONS: readonly { id: string; rank: number }[] = [];

export default function Main() {
  const t = useT();
  const { go, play } = useFlow.getState();
  const [profile] = useState(currentProfile);
  const shown = shownOf(profile);
  const kind = !shown ? 'first' : shown.id === profile.favourite ? 'favourite' : 'newest';

  useDoorBack();
  useEffect(() => {
    const press = (e: KeyboardEvent) => {
      if (e.code === 'Escape' && !e.repeat) go('title');
    };
    window.addEventListener('keydown', press);
    return () => window.removeEventListener('keydown', press);
  }, [go]);

  return (
    <section className="eb-screen eb-main" data-testid="main" data-shown={shown?.id ?? 'none'}>
      <header className="eb-header eb-main-header">
        <IconButton icon="back" label={t('ui.common.back')} data-testid="back" onClick={() => go('title')} />
        <h2>{t('ui.title.name')}</h2>
        <Chip
          icon="insight"
          value={profile.insight}
          label={t('ui.research.insight', { total: profile.insight })}
        />
      </header>
      <div className="eb-main-stage">
        <Suspense fallback={null}>
          <StageCanvas
            outcome="quit"
            sizeClass={shown?.sizeClass ?? 1}
            mutations={shown?.mutations ?? NO_MUTATIONS}
          />
        </Suspense>
      </div>
      <div className="eb-main-side">
        <div className="eb-main-words">
          <p className="eb-label">{t(`ui.main.${kind}`)}</p>
          <p className="eb-main-name" data-testid="main-name">
            {shown?.name ?? t(BODIES[0]?.name ?? '')}
          </p>
          {shown ? null : <p className="eb-note">{t('ui.main.first_note')}</p>}
        </div>
        <Button variant="primary" wide icon="play" data-testid="play" onClick={play}>
          {t('ui.title.play')}
        </Button>
        <nav className="eb-main-doors" aria-label={t('ui.title.menu')}>
          {DOORS.map(({ name, icon, to }) => (
            <Button
              key={name}
              icon={icon}
              {...(to ? doorTo(to) : {})}
              data-testid={`open-${name}`}
              disabled={to === null}
              onClick={() => to && go(to)}
            >
              {t(`ui.main.${name}`)}
            </Button>
          ))}
        </nav>
      </div>
    </section>
  );
}
