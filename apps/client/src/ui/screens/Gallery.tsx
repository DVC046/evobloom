// The interface kit (development: `/?gallery`): every piece on one page, so a change to the kit is
// checked in one screenshot (e2e `ui-gallery`). A new kit piece is added here in the same change. The
// mutation cards read the content registry: names and lines come from data and locale keys.
import { BIOMES, MUTATIONS, ORGANISMS } from '@eb/game-data';
import { useState } from 'react';
import { useFlow } from '../../app/flow';
import { GallerySounds } from '../../audio/GallerySounds';
import { useT } from '../../i18n/i18n';
import { ICON_NAMES, Icon } from '../kit/icons';
import {
  Button,
  Chip,
  Choices,
  Group,
  IconButton,
  Meter,
  MutationCard,
  Panel,
  Ring,
  Slider,
  Toggle,
} from '../kit/kit';
import { partPicture } from '../kit/pictures';
import { BiomePicture, BiomeShape, LOCKED_BIOMES, Silhouette } from '../kit/pictures/biomes';

export default function Gallery() {
  const t = useT();
  const go = useFlow((s) => s.go);
  const [motion, setMotion] = useState(false);
  const [stick, setStick] = useState(true);
  const [volume, setVolume] = useState(70);
  const [size, setSize] = useState('normal');
  const [selected, setSelected] = useState(MUTATIONS[0]?.id ?? '');

  return (
    <section className="eb-screen">
      <header className="eb-header">
        <IconButton icon="back" label={t('ui.common.back')} data-testid="back" onClick={() => go('title')} />
        <h2>{t('ui.gallery.title')}</h2>
      </header>
      <div className="eb-scroll">
        <div className="eb-stack" data-piece="buttons">
          <p className="eb-label">{t('ui.gallery.buttons')}</p>
          <Button variant="primary" wide icon="play">
            {t('ui.gallery.primary')}
          </Button>
          <div className="eb-row">
            <Button icon="archive">{t('ui.gallery.secondary')}</Button>
            <Button variant="quiet">{t('ui.gallery.quiet')}</Button>
            <Button disabled>{t('ui.gallery.disabled')}</Button>
            <IconButton icon="info" label={t('ui.gallery.info')} />
          </div>
        </div>

        <div className="eb-stack" data-piece="chips">
          <p className="eb-label">{t('ui.gallery.chips')}</p>
          <div className="eb-row">
            <Chip icon="insight" value={140} label={t('ui.gallery.chip_insight')} />
            <Chip icon="discovery" value={9} target={17} label={t('ui.gallery.chip_discoveries')} />
            <Chip icon="evolution" value={31} target={40} label={t('ui.gallery.chip_energy')} />
          </div>
        </div>

        <div className="eb-stack" data-piece="meters">
          <p className="eb-label">{t('ui.gallery.meters')}</p>
          <Meter label={t('ui.gallery.meter_health')} value={72} max={100} tone="health" />
          <Meter label={t('ui.gallery.meter_evolution')} value={18} max={22} tone="evolution" />
          <Meter label={t('ui.gallery.meter_danger')} value={9} max={10} tone="danger" />
          <Ring label={t('ui.gallery.meter_evolution')} value={18} max={22} icon="evolution" />
        </div>

        <div className="eb-stack" data-piece="panels">
          <p className="eb-label">{t('ui.gallery.panels')}</p>
          <Panel>
            <p>{t('ui.gallery.panel_text')}</p>
          </Panel>
        </div>

        <div className="eb-stack" data-piece="mutations">
          <p className="eb-label">{t('ui.gallery.mutations')}</p>
          <div className="eb-cards">
            {MUTATIONS.map((m, i) => (
              <MutationCard
                key={m.id}
                family={m.family}
                rarity={m.rarity}
                rarityLabel={t(`ui.rarity.${m.rarity}`)}
                name={t(m.name)}
                blurb={t(m.blurb)}
                {...(i === 1 ? { rank: 'II' } : {})}
                {...(i === 1 ? { change: t('ui.change.stat.speed', { value: '+12% → +20%' }) } : {})}
                {...(i === 2
                  ? { opens: t('ui.choice.opens', { names: t('synergy.living_fortress.name') }) }
                  : {})}
                picture={partPicture(m.id)}
                selected={selected === m.id}
                onSelect={() => setSelected(m.id)}
              />
            ))}
          </div>
        </div>

        <div className="eb-stack" data-piece="toggles">
          <p className="eb-label">{t('ui.gallery.toggles')}</p>
          <Toggle label={t('ui.gallery.toggle_motion')} checked={motion} onChange={setMotion} />
          <Toggle label={t('ui.gallery.toggle_stick')} checked={stick} onChange={setStick} />
        </div>

        <div data-piece="group">
          <Group title={t('ui.settings.sound')}>
            <Slider label={t('ui.settings.music')} value={volume} onChange={setVolume} />
            <Choices
              label={t('ui.settings.text_size')}
              options={['normal', 'large', 'largest'].map((value) => ({
                value,
                label: t(`ui.settings.text_size.${value}`),
              }))}
              value={size}
              onChange={(value) => setSize(value)}
            />
          </Group>
        </div>

        <div className="eb-stack" data-piece="sounds">
          <p className="eb-label">{t('ui.gallery.sounds')}</p>
          <GallerySounds />
        </div>

        <div className="eb-stack" data-piece="icons">
          <p className="eb-label">{t('ui.gallery.icons')}</p>
          <div className="eb-gallery-icons">
            {ICON_NAMES.map((name) => (
              <span key={name} className="eb-gallery-icon" data-icon={name}>
                <Icon name={name} />
              </span>
            ))}
          </div>
        </div>

        <div className="eb-stack" data-piece="pictures">
          <p className="eb-label">{t('ui.gallery.pictures')}</p>
          <div className="eb-gallery-biomes">
            {BIOMES.filter((b) => b.available).map((b) => (
              <BiomePicture key={b.id} of={b.id} />
            ))}
            {LOCKED_BIOMES.map((id) => (
              <BiomeShape key={id} of={id} />
            ))}
          </div>
          <div className="eb-gallery-silhouettes">
            {ORGANISMS.map((o) => (
              <span key={o.id}>
                <Silhouette of={o.id} label={t(o.name)} />
              </span>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
