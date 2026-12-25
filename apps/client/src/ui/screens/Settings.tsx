// Settings (docs/game/13-ui-ux.md#screens), in groups: sound, picture, text. The controls and the profile's
// file join them with card M5.C5. Every change applies at once and is kept at once.
import { useFlow } from '../../app/flow';
import { languageOptions, useI18n, useT } from '../../i18n/i18n';
import { updateSettings, useSettings } from '../../settings/settings';
import { Choices, Group, IconButton, Panel, Slider, Toggle } from '../kit/kit';

const QUALITIES = ['auto', 'high', 'low'] as const;
const MOTIONS = ['device', 'reduced'] as const;
const TEXT_SIZES = ['normal', 'large', 'largest'] as const;

export function Settings() {
  const t = useT();
  const go = useFlow((s) => s.go);
  const { setLocale } = useI18n();
  const settings = useSettings();

  return (
    <section className="eb-screen">
      <header className="eb-header">
        <IconButton icon="back" label={t('ui.common.back')} data-testid="back" onClick={() => go('title')} />
        <h2>{t('ui.settings.title')}</h2>
      </header>
      <div className="eb-scroll">
        <Group title={t('ui.settings.sound')}>
          <Slider
            label={t('ui.settings.music')}
            value={settings.music}
            onChange={(music) => updateSettings({ music })}
          />
          <Slider
            label={t('ui.settings.effects')}
            value={settings.effects}
            onChange={(effects) => updateSettings({ effects })}
          />
          <Toggle
            label={t('ui.settings.muted')}
            checked={settings.muted}
            onChange={(muted) => updateSettings({ muted })}
          />
        </Group>
        <Group title={t('ui.settings.picture')}>
          <Choices
            label={t('ui.settings.quality')}
            options={QUALITIES.map((value) => ({ value, label: t(`ui.settings.quality.${value}`) }))}
            value={settings.quality}
            onChange={(quality) => updateSettings({ quality })}
          />
          <p className="eb-note">{t('ui.settings.quality_note')}</p>
          <Choices
            label={t('ui.settings.motion')}
            options={MOTIONS.map((value) => ({ value, label: t(`ui.settings.motion.${value}`) }))}
            value={settings.motion}
            onChange={(motion) => updateSettings({ motion })}
          />
          <Toggle
            label={t('ui.settings.patterns')}
            checked={settings.patterns}
            onChange={(patterns) => updateSettings({ patterns })}
          />
        </Group>
        <Group title={t('ui.settings.text')}>
          <Choices
            label={t('ui.settings.text_size')}
            options={TEXT_SIZES.map((value) => ({ value, label: t(`ui.settings.text_size.${value}`) }))}
            value={settings.textSize}
            onChange={(textSize) => updateSettings({ textSize })}
          />
          <Choices
            label={t('ui.settings.language')}
            options={[
              { value: null, label: t('ui.settings.language_auto') },
              ...languageOptions().map((o) => ({ value: o.code, label: o.nativeName })),
            ]}
            value={settings.language}
            onChange={setLocale}
          />
        </Group>
        <Panel>
          <p className="eb-note">{t('ui.settings.about', { version: __APP_VERSION__ })}</p>
        </Panel>
      </div>
    </section>
  );
}
