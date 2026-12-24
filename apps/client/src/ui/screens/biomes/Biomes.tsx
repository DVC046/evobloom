// The biomes (docs/game/01-world.md#biomes): the open ones from the content with their pictures, then the outlines of those to come.
import { BIOMES } from '@eb/game-data';
import { useEffect } from 'react';
import { useFlow } from '../../../app/flow';
import { useT } from '../../../i18n/i18n';
import { Button, IconButton } from '../../kit/kit';
import { BiomePicture, BiomeShape, LOCKED_BIOMES } from '../../kit/pictures/biomes';
import './biomes.css';

export default function Biomes() {
  const t = useT();
  const { go, play } = useFlow.getState();
  useEffect(() => {
    const press = (e: KeyboardEvent) => {
      if (e.code === 'Escape' && !e.repeat) go('main');
    };
    window.addEventListener('keydown', press);
    return () => window.removeEventListener('keydown', press);
  }, [go]);

  return (
    <section className="eb-screen" data-testid="biomes">
      <header className="eb-header">
        <IconButton icon="back" label={t('ui.common.back')} data-testid="back" onClick={() => go('main')} />
        <h2>{t('ui.main.biomes')}</h2>
      </header>
      <div className="eb-scroll">
        <ul className="eb-biomes">
          {BIOMES.filter((b) => b.available).map((b) => (
            <li key={b.id} className="eb-panel eb-biome eb-biome--open" data-biome={b.id} data-open="true">
              <BiomePicture of={b.id} />
              <div className="eb-biome-words">
                <h3>{t(b.name)}</h3>
                <p>{t(b.hint)}</p>
                <p className="eb-note">{t('ui.biomes.challenge', { challenge: t(b.challenge) })}</p>
              </div>
              <Button variant="primary" icon="play" data-testid="play" onClick={play}>
                {t('ui.title.play')}
              </Button>
            </li>
          ))}
          {LOCKED_BIOMES.map((id) => (
            <li key={id} className="eb-panel eb-biome" data-biome={id} data-open="false">
              <BiomeShape of={id} />
              <div className="eb-biome-words">
                <h3>{t(`ui.biomes.${id}`)}</h3>
                <p className="eb-note">{t('ui.biomes.locked')}</p>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
