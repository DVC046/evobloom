// Settings (docs/game/13-ui-ux.md#screens, docs/systems/settings.md), in groups: sound, picture, text, controls
// and, from the title only, the profile's file. Every change applies at once and is kept at once. The pause menu
// opens it over a paused run (`inRun`), which goes on when it closes.
import type { Refusal } from '@eb/host';
import { METRIC_TYPES } from '@eb/shared/schemas/metrics';
import { type ChangeEvent, useEffect, useRef, useState } from 'react';
import { useFlow } from '../../app/flow';
import { languageOptions, useI18n, useT } from '../../i18n/i18n';
import { profileFileName, saveFile } from '../../platform/files';
import { changeProfile, exportProfile } from '../../platform/host';
import { install, useInstall } from '../../platform/install';
import { metrics } from '../../platform/metrics';
import { adoptSettings, updateSettings, useSettings } from '../../settings/settings';
import { Button, Choices, Group, IconButton, Panel, Slider, Toggle } from '../kit/kit';

const QUALITIES = ['auto', 'high', 'low'] as const;
const MOTIONS = ['device', 'reduced'] as const;
const TEXT_SIZES = ['normal', 'large', 'largest'] as const;
const TOUCHES = ['stick', 'follow', 'fixed'] as const;
const STICK_SIZES = ['small', 'normal', 'large'] as const;

interface SettingsProps {
  /** Opened over a paused run: no way to the title, no profile's file. */
  inRun?: boolean;
  onBack?: () => void;
}

export function Settings({ inRun = false, onBack }: SettingsProps) {
  const t = useT();
  const go = useFlow((s) => s.go);
  const { setLocale } = useI18n();
  const settings = useSettings();
  // Over a run the HUD has Escape.
  useEffect(() => {
    if (inRun) return;
    const press = (e: KeyboardEvent) => {
      if (e.code === 'Escape' && !e.repeat) go('title');
    };
    window.addEventListener('keydown', press);
    return () => window.removeEventListener('keydown', press);
  }, [inRun, go]);

  return (
    <section className="eb-screen" data-testid="settings">
      <header className="eb-header">
        <IconButton
          icon="back"
          label={t('ui.common.back')}
          data-testid="back"
          onClick={onBack ?? (() => go('title'))}
        />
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
        <Group title={t('ui.settings.controls')}>
          <Choices
            label={t('ui.settings.touch')}
            options={TOUCHES.map((value) => ({ value, label: t(`ui.settings.touch.${value}`) }))}
            value={settings.touch}
            onChange={(touch) => updateSettings({ touch })}
          />
          <Choices
            label={t('ui.settings.stick_size')}
            options={STICK_SIZES.map((value) => ({ value, label: t(`ui.settings.stick_size.${value}`) }))}
            value={settings.stickSize}
            onChange={(stickSize) => updateSettings({ stickSize })}
          />
          <Toggle
            label={t('ui.settings.left_handed')}
            checked={settings.leftHanded}
            onChange={(leftHanded) => updateSettings({ leftHanded })}
          />
          <Toggle
            label={t('ui.settings.vibration')}
            checked={settings.vibration}
            onChange={(vibration) => updateSettings({ vibration })}
          />
        </Group>
        {inRun || !metrics.available ? null : <Playtest />}
        {inRun ? null : <ProfileFile />}
        {inRun ? null : <Install />}
        <Panel>
          <p className="eb-note">{t('ui.settings.about', { version: __APP_VERSION__ })}</p>
        </Panel>
      </div>
    </section>
  );
}

/** Opt-in playtest metrics (platform/metrics.ts): the switch, and every event it sends, listed. Only where a build has a collector. */
function Playtest() {
  const t = useT();
  const on = useSettings((s) => s.metrics);
  return (
    <Group title={t('ui.settings.metrics_title')}>
      <Toggle
        label={t('ui.settings.metrics')}
        checked={on}
        onChange={(value) => updateSettings({ metrics: value })}
      />
      <p className="eb-note">{t('ui.settings.metrics_note')}</p>
      <ul className="eb-note" data-testid="metrics-list">
        {METRIC_TYPES.map((type) => (
          <li key={type}>{t(`ui.settings.metrics_sends.${type}`)}</li>
        ))}
      </ul>
    </Group>
  );
}

/** The one row of installing: the browser's prompt behind a button, or what to do, or that it is done. */
function Install() {
  const t = useT();
  const state = useInstall((s) => s.state);
  return (
    <Group title={t('ui.settings.install_title')}>
      <p className="eb-note" data-install={state}>
        {t(`ui.settings.install_note.${state}`)}
      </p>
      {state === 'prompt' ? (
        <Button wide data-testid="install" onClick={() => void install()}>
          {t('ui.settings.install')}
        </Button>
      ) : null}
    </Group>
  );
}

/** The refusals an imported file can meet, each with its own text; any other has the general one. */
const REFUSED: readonly Refusal[] = ['not_a_profile', 'tampered', 'corrupt', 'newer'];

/** The profile as a file: saved to the downloads, or loaded in place of this one after a confirmation. */
function ProfileFile() {
  const t = useT();
  const { setLocale } = useI18n();
  const picker = useRef<HTMLInputElement>(null);
  const opener = useRef<HTMLDivElement>(null);
  const [pending, setPending] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);

  const save = async () => {
    saveFile(profileFileName(new Date()), await exportProfile());
    setNote(t('ui.settings.exported'));
  };

  const pick = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    // The same file may be picked again.
    e.target.value = '';
    if (!file) return;
    setNote(null);
    try {
      setPending(await file.text());
    } catch {
      setNote(t('ui.settings.refused.not_a_profile'));
    }
  };

  /** The question goes away: the keys go on from the button that asked it. */
  const close = () => {
    setPending(null);
    opener.current?.querySelector('button')?.focus();
  };

  const replace = async () => {
    if (pending === null) return;
    close();
    const answer = await changeProfile((h) => h.importProfile(pending));
    if (!answer.ok) {
      const reason = REFUSED.includes(answer.reason) ? answer.reason : 'other';
      setNote(t(`ui.settings.refused.${reason}`));
      return;
    }
    // The file's settings, its language too, take over at once.
    adoptSettings(answer.profile.settings);
    setLocale(answer.profile.settings.language);
    setNote(t('ui.settings.imported'));
  };

  return (
    <Group title={t('ui.settings.profile')}>
      <p className="eb-note">{t('ui.settings.profile_note')}</p>
      <Button wide data-testid="export" onClick={() => void save()}>
        {t('ui.settings.export')}
      </Button>
      <div ref={opener}>
        <Button wide data-testid="import" onClick={() => picker.current?.click()}>
          {t('ui.settings.import')}
        </Button>
      </div>
      <input
        ref={picker}
        type="file"
        accept=".json,application/json"
        hidden
        data-testid="import-file"
        onChange={(e) => void pick(e)}
      />
      {pending !== null ? (
        <div
          className="eb-stack"
          role="alertdialog"
          aria-label={t('ui.settings.import')}
          aria-describedby="import-question"
          onKeyDown={(e) => {
            if (e.key !== 'Escape') return;
            // Not the screen's Escape, which leaves it.
            e.stopPropagation();
            close();
          }}
        >
          <p id="import-question">{t('ui.settings.import_confirm')}</p>
          <Button variant="primary" wide data-testid="import-confirm" onClick={() => void replace()}>
            {t('ui.settings.import_replace')}
          </Button>
          <Button wide data-testid="import-cancel" autoFocus onClick={close}>
            {t('ui.settings.import_cancel')}
          </Button>
        </div>
      ) : null}
      <p className="eb-note" role="status" data-testid="profile-note">
        {note}
      </p>
    </Group>
  );
}
