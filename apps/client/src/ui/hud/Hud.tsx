// The HUD of a run (docs/game/13-ui-ux.md#the-hud): health, the evolution ring, the objective, the arrows and
// pause. It reads the feed's store, never the world; each part renders only when its own numbers change. The
// pause menu opens the settings over the paused run; Escape goes back from them to the menu.
import type { HintDevice, Lesson } from '@eb/shared/schemas';
import { type CSSProperties, useEffect, useRef, useState } from 'react';
import { useStore } from 'zustand';
import { useT } from '../../i18n/i18n';
import { PAUSE_KEY } from '../../input/controls';
import { cx, percent } from '../kit/format';
import { Icon, type IconName } from '../kit/icons';
import { Button, IconButton, Meter, Panel, Ring } from '../kit/kit';
import { Settings } from '../screens/Settings';
import type { HudFeed } from './feed';
import { lineOf } from './lesson';
import type { EventBanner } from './projection';
import './hud.css';

/** Under this share of its health the meter turns to danger. */
const LOW_HEALTH = 0.3;
/** How long the line of a synergy that turned on stays. */
export const SYNERGY_SHOWN_MS = 3000;

function Vitals({ feed }: { feed: HudFeed }) {
  const t = useT();
  const health = useStore(feed.store, (s) => s.health);
  const { now, of, times } = useStore(feed.store, (s) => s.evolution);
  return (
    <div className="eb-hud-vitals" data-testid="hud-vitals">
      {/* A new threshold passed: a new element, so its flash plays once. */}
      <span
        key={times}
        className={cx('eb-hud-ring', times > 0 && 'eb-hud-ring--flash')}
        data-evolutions={times}
      >
        <Ring label={t('ui.hud.evolution')} value={now} max={of} icon="evolution" />
      </span>
      <Meter
        label={t('ui.hud.health')}
        value={health.now}
        max={health.of}
        tone={health.now < health.of * LOW_HEALTH ? 'danger' : 'health'}
      />
    </div>
  );
}

function Objective({ feed }: { feed: HudFeed }) {
  const t = useT();
  const objective = useStore(feed.store, (s) => s.objective);
  if (!objective) return null;
  const { kind, now, of } = objective;
  // In the node's light the line says to stay.
  const line = kind === 'reach_goal' && now > 0 ? 'hold' : kind;
  return (
    <div className="eb-hud-objective" data-testid="hud-objective" data-step={kind}>
      <Icon name="objective" size={18} />
      <span>{t(`ui.hud.objective.${line}`, { now, of })}</span>
      <span className="eb-hud-objective-bar" style={{ inlineSize: percent(now, of) }} />
    </div>
  );
}

/** The way to the goal or to food out of view: an open chevron and no ring, where a hunter's arrow is filled and ringed. */
function CompassArrow({ feed }: { feed: HudFeed }) {
  const t = useT();
  const compass = useStore(feed.store, (s) => s.compass);
  if (!compass) return null;
  const { to, key, x, y, angle } = compass;
  return (
    <span
      key={key}
      className={cx('eb-hud-compass', to === 'goal' && 'eb-hud-compass--goal')}
      style={{ translate: `${x}px ${y}px` }}
      role="img"
      aria-label={t(`ui.hud.compass.${to}`)}
      data-compass={to}
    >
      <svg viewBox="-24 -24 48 48" aria-hidden="true" style={{ rotate: `${angle}deg` }}>
        <path d="M13 -11L21 0L13 11" />
      </svg>
      <Icon name={to === 'goal' ? 'objective' : 'evolution'} size={20} />
    </span>
  );
}

function Threats({ feed }: { feed: HudFeed }) {
  const t = useT();
  const threats = useStore(feed.store, (s) => s.threats);
  const area = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = area.current;
    if (!el) return;
    // The arrows' box follows the layout, the safe areas and the text above it.
    const measure = () => {
      const { left, top, right, bottom } = el.getBoundingClientRect();
      feed.edge = { left, top, right, bottom };
    };
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    window.addEventListener('resize', measure);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', measure);
      feed.edge = null;
    };
  }, [feed]);
  return (
    <>
      <div ref={area} className="eb-hud-edge" data-testid="hud-edge" />
      {threats.map(({ who, state, x, y, angle }) => (
        <span
          key={who}
          className={cx('eb-hud-threat', state === 'warning' && 'eb-hud-threat--warning')}
          style={{ translate: `${x}px ${y}px` }}
          role="img"
          aria-label={t(`ui.hud.threat.${state}`)}
          data-threat={state}
        >
          <svg viewBox="-24 -24 48 48" aria-hidden="true" style={{ rotate: `${angle}deg` }}>
            <path d="M22 0L10 -9V9z" />
          </svg>
          <Icon name={state === 'warning' ? 'warning' : 'sensory'} size={18} />
        </span>
      ))}
    </>
  );
}

/** By its kind of effect, never its id: a new event of a known kind needs no change here. */
const EVENT_ICON: Record<EventBanner['kind'], IconName> = {
  bloom: 'absorption',
  surge: 'energy',
  migration: 'mobility',
};

/**
 * The event of the pool: its icon, its name and how soon, and while it warns its one line. Read out as it warns and
 * as it begins; the countdown is not. `brief`, over a lesson's line: without its own, or the two would lie over the creature.
 */
function EventLine({ feed, brief }: { feed: HudFeed; brief: boolean }) {
  const t = useT();
  const event = useStore(feed.store, (s) => s.event);
  if (!event) return null;
  const { id, name, hint, kind, phase, seconds } = event;
  return (
    <div
      key={`${id}:${phase}`}
      className={cx(
        'eb-hud-event',
        `eb-hud-event--${kind}`,
        phase === 'begun' && 'eb-hud-event--begun',
        brief && 'eb-hud-event--brief',
      )}
      data-testid="hud-event"
      data-event={id}
      data-phase={phase}
    >
      <span className="eb-hud-event-head">
        <Icon name={EVENT_ICON[kind]} size={20} />
        <strong>{t(name)}</strong>
        <span className="eb-hud-event-count" aria-hidden="true" data-seconds={seconds}>
          {t(`ui.hud.event.${phase}`, { seconds })}
        </span>
      </span>
      {phase === 'warned' && !brief ? <span className="eb-hud-event-hint">{t(hint)}</span> : null}
    </div>
  );
}

/** Where a migration comes from, out of view: ringed like a hunter's arrow, with the event's icon. */
function EventArrow({ feed }: { feed: HudFeed }) {
  const t = useT();
  const arrow = useStore(feed.store, (s) => s.eventArrow);
  if (!arrow) return null;
  const { id, x, y, angle } = arrow;
  return (
    <span
      className="eb-hud-threat eb-hud-threat--event"
      style={{ translate: `${x}px ${y}px` }}
      role="img"
      aria-label={t('ui.hud.event.arrow')}
      data-event-arrow={id}
    >
      <svg viewBox="-24 -24 48 48" aria-hidden="true" style={{ rotate: `${angle}deg` }}>
        <path d="M22 0L10 -9V9z" />
      </svg>
      <Icon name={EVENT_ICON.migration} size={18} />
    </span>
  );
}

/** A synergy turned on: its name, for a few seconds, under the bar. Read out once; it moves nothing. */
function SynergyLine({ feed }: { feed: HudFeed }) {
  const t = useT();
  const count = useStore(feed.store, (s) => s.synergies.length);
  const newest = useStore(feed.store, (s) => s.synergies.at(-1));
  const [shown, setShown] = useState<string | null>(null);
  const seen = useRef(count);
  useEffect(() => {
    const grew = count > seen.current;
    seen.current = count;
    if (!grew || !newest) return;
    setShown(newest);
    const timer = setTimeout(() => setShown(null), SYNERGY_SHOWN_MS);
    return () => clearTimeout(timer);
  }, [count, newest]);
  return (
    <div className="eb-hud-synergy-slot" role="status">
      {shown ? (
        <span key={shown} className="eb-hud-synergy" data-testid="hud-synergy">
          <Icon name="discovery" size={18} />
          {t('ui.hud.synergy', { name: t(shown) })}
        </span>
      ) : null}
    </div>
  );
}

/** A rare find's name over its place in the pool, for a moment. Read out once; it moves nothing. */
function FindLine({ feed }: { feed: HudFeed }) {
  const t = useT();
  const find = useStore(feed.store, (s) => s.find);
  return (
    <div role="status">
      {find ? (
        <span key={find.key} className="eb-hud-find" style={{ translate: `${find.x}px ${find.y}px` }}>
          <span data-testid="hud-find" data-find={find.key}>
            <Icon name="discovery" size={18} />
            {t('ui.hud.find', { name: t(find.name) })}
          </span>
        </span>
      ) : null}
    </div>
  );
}

interface LessonLineProps {
  lesson: Lesson | null;
  device: HintDevice;
  onSkip(): void;
}

/** The first session's line: what to do, for the device used last, and a way to skip it. Read out as it comes. */
function LessonLine({ lesson, device, onSkip }: LessonLineProps) {
  const t = useT();
  return (
    <div className="eb-hud-lesson-slot">
      <div
        key={lesson?.id}
        className={cx(lesson && 'eb-hud-lesson')}
        data-testid={lesson ? 'hud-lesson' : undefined}
        data-lesson={lesson?.id}
      >
        <span role="status">{lesson ? t(lineOf(lesson, device)) : null}</span>
        {lesson ? (
          <Button className="eb-hud-lesson-skip" data-testid="skip-lesson" onClick={onSkip}>
            {t('ui.hud.lesson.skip')}
          </Button>
        ) : null}
      </div>
    </div>
  );
}

/** Four corners round what the lesson is about: no ring, which in the pool means danger. */
function LessonMark({ feed }: { feed: HudFeed }) {
  const mark = useStore(feed.store, (s) => s.mark);
  if (!mark) return null;
  const { key, x, y, half } = mark;
  return (
    <span
      key={key}
      className="eb-hud-mark"
      style={{ translate: `${x}px ${y}px`, '--eb-half': `${half}px` } as CSSProperties}
      aria-hidden="true"
      data-mark={key}
    />
  );
}

interface PausedProps {
  /** Back from the settings: the keys go on from their button. */
  fromSettings: boolean;
  onResume(): void;
  onSettings(): void;
  onRestart(): void;
  onLeave(): void;
}

function Paused({ fromSettings, onResume, onSettings, onRestart, onLeave }: PausedProps) {
  const t = useT();
  const panel = useRef<HTMLDivElement>(null);
  // biome-ignore lint/correctness/useExhaustiveDependencies: where it begins, as it opens
  useEffect(() => {
    const first = fromSettings ? '[data-testid="pause-settings"]' : 'button';
    panel.current?.querySelector<HTMLElement>(first)?.focus({ preventScroll: true });
  }, []);
  return (
    <div
      className="eb-hud-paused"
      role="dialog"
      aria-modal="true"
      aria-label={t('ui.hud.paused')}
      ref={panel}
    >
      <Panel className="eb-stack">
        <h2>{t('ui.hud.paused')}</h2>
        <Button variant="primary" wide icon="play" data-testid="resume" onClick={onResume}>
          {t('ui.hud.resume')}
        </Button>
        <Button wide icon="settings" data-testid="pause-settings" onClick={onSettings}>
          {t('ui.hud.settings')}
        </Button>
        <Button wide data-testid="restart" onClick={onRestart}>
          {t('ui.hud.restart')}
        </Button>
        <Button wide icon="back" data-testid="leave" onClick={onLeave}>
          {t('ui.hud.leave')}
        </Button>
      </Panel>
    </div>
  );
}

interface HudProps {
  feed: HudFeed;
  paused: boolean;
  /** The lesson whose line shows, and the device its hint is for. */
  lesson?: Lesson | null;
  device?: HintDevice;
  onSkipLesson?(): void;
  onPause(paused: boolean): void;
  /** Gives the run up and opens a new one. */
  onRestart(): void;
  /** Gives the run up: its result shows. */
  onLeave(): void;
}

export function Hud({
  feed,
  paused,
  lesson = null,
  device = 'touch',
  onSkipLesson = () => {},
  onPause,
  onRestart,
  onLeave,
}: HudProps) {
  const t = useT();
  const [settings, setSettings] = useState(false);
  const [wasInSettings, setWasInSettings] = useState(false);
  const settingsBox = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (settings) settingsBox.current?.focus({ preventScroll: true });
  }, [settings]);
  const openSettings = () => {
    setSettings(true);
    setWasInSettings(true);
  };
  useEffect(() => {
    const toggle = (e: KeyboardEvent) => {
      if (e.code !== PAUSE_KEY || e.repeat) return;
      if (paused && settings) setSettings(false);
      else {
        setWasInSettings(false);
        onPause(!paused);
      }
    };
    window.addEventListener('keydown', toggle);
    return () => window.removeEventListener('keydown', toggle);
  }, [paused, settings, onPause]);
  const resume = () => {
    setSettings(false);
    setWasInSettings(false);
    onPause(false);
  };
  return (
    <>
      <div className="eb-hud" inert={paused} data-lit={lesson?.lights}>
        {/* Under everything else: it only points. */}
        {lesson ? <LessonMark feed={feed} /> : null}
        <div className="eb-hud-bar">
          <Vitals feed={feed} />
          <Objective feed={feed} />
          <IconButton
            className="eb-hud-pause"
            icon="pause"
            label={t('ui.hud.pause')}
            data-testid="pause"
            onClick={() => onPause(true)}
          />
          {/* Under the bar, one under the other: the event, a synergy's line, the lesson. */}
          <div className="eb-hud-notes">
            <div className="eb-hud-event-slot" role="status">
              <EventLine feed={feed} brief={lesson !== null} />
            </div>
            <SynergyLine feed={feed} />
            <LessonLine lesson={lesson} device={device} onSkip={onSkipLesson} />
          </div>
        </div>
        {/* Under the threats: a hunter's arrow is never covered. */}
        <FindLine feed={feed} />
        <CompassArrow feed={feed} />
        <EventArrow feed={feed} />
        <Threats feed={feed} />
      </div>
      {paused && settings ? (
        <div
          ref={settingsBox}
          tabIndex={-1}
          className="eb-hud-paused eb-hud-settings"
          role="dialog"
          aria-modal="true"
          aria-label={t('ui.hud.settings')}
        >
          <Settings inRun onBack={() => setSettings(false)} />
        </div>
      ) : paused ? (
        <Paused
          fromSettings={wasInSettings}
          onResume={resume}
          onSettings={openSettings}
          onRestart={onRestart}
          onLeave={onLeave}
        />
      ) : null}
    </>
  );
}
