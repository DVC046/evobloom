// `/?watch` (docs/systems/testing.md#the-replay-viewer): opens a run file and plays it on the run's own scene and HUD,
// with pause, step, speed and scrubbing. Development only.
import { hashWorld } from '@eb/game-core';
import type { RunFile } from '@eb/shared/schemas';
import type { PoolMap } from '@eb/worldgen';
import { type ChangeEvent, useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { setCurrentSession } from '../game/current';
import { GameCanvas } from '../game/GameCanvas';
import { RunScene } from '../game/RunScene';
import '../game/run.css';
import { useT } from '../i18n/i18n';
import { poolLayout } from '../rendering/pool/layout';
import { MutationChoice } from '../ui/choice/MutationChoice';
import { HudFeed } from '../ui/hud/feed';
import { Hud } from '../ui/hud/Hud';
import { hudOf } from '../ui/hud/projection';
import { cx } from '../ui/kit/format';
import { Button } from '../ui/kit/kit';
import DevLines from './DevLines';
import './dev.css';
import { ledThere, openReplay, type Replay, readRunFile } from './replay';
import { ViewButtons } from './ViewButtons';

const SPEEDS = [0.25, 1, 2, 4] as const;
/** The slider rests so long before the replay goes there: a drag is one way, not a hundred (ms). */
const SETTLE_MS = 150;

interface Shown {
  file: RunFile;
  replay: Replay;
  /** Counts the replays opened: each is a new scene. */
  turn: number;
}

const nothing = () => {};

/** One canvas for every replay: going back renews the scene, not the renderer. */
function Pool({ replay, turn, onHold }: { replay: Replay; turn: number; onHold(): void }) {
  const layout = useMemo(() => poolLayout(replay.world.map as PoolMap), [replay]);
  const hud = useMemo(() => new HudFeed(hudOf(replay.world, null)), [replay]);
  const offer = useSyncExternalStore(replay.subscribe, () => replay.world.offer);
  useEffect(() => {
    setCurrentSession(replay);
    return () => setCurrentSession(null);
  }, [replay]);
  return (
    <>
      <div className="eb-stage">
        <GameCanvas>
          <RunScene key={turn} session={replay} layout={layout} hud={hud}>
            <DevLines session={replay} />
          </RunScene>
        </GameCanvas>
      </div>
      {offer ? (
        // Only to be seen: the log takes the card.
        <div inert>
          <MutationChoice
            key={replay.world.evolutions}
            offer={offer}
            world={replay.world}
            device="keys"
            onChoose={nothing}
          />
        </div>
      ) : null}
      <Hud key={turn} feed={hud} paused={false} onPause={onHold} onLeave={nothing} onRestart={nothing} />
    </>
  );
}

export default function ReplayViewer() {
  const t = useT();
  const [shown, setShown] = useState<Shown | null>(null);
  const [refused, setRefused] = useState<string | null>(null);
  const [unfolded, setUnfolded] = useState(true);
  const [held, setHeld] = useState(false);
  const [speed, setSpeed] = useState<number>(1);
  const [now, setNow] = useState(0);
  /** Where the slider was drawn to, until the replay is there. */
  const [target, setTarget] = useState<number | null>(null);

  useEffect(() => {
    if (shown) shown.replay.rate = held ? 0 : speed;
  }, [shown, held, speed]);

  useEffect(() => {
    if (!shown) return;
    const look = () => setNow(shown.replay.world.step);
    look();
    const id = setInterval(look, 100);
    return () => clearInterval(id);
  }, [shown]);

  useEffect(() => {
    if (!shown || target === null) return;
    const timer = setTimeout(() => {
      const { file, replay, turn } = shown;
      if (target >= replay.world.step) {
        replay.seek(target);
        setNow(replay.world.step);
      } else {
        // Back is a replay from the start.
        const again = openReplay(file);
        again.seek(target);
        setShown({ file, replay: again, turn: turn + 1 });
      }
      setTarget(null);
    }, SETTLE_MS);
    return () => clearTimeout(timer);
  }, [shown, target]);

  const open = async (event: ChangeEvent<HTMLInputElement>) => {
    const input = event.currentTarget;
    const picked = input.files?.[0];
    if (!picked) return;
    try {
      const file = readRunFile(await picked.text());
      const replay = openReplay(file);
      setShown((last) => ({ file, replay, turn: (last?.turn ?? 0) + 1 }));
      setRefused(null);
      setTarget(null);
      setHeld(false);
    } catch (error) {
      setRefused(error instanceof Error ? error.message : String(error));
    }
    // The same file can be opened again.
    input.value = '';
  };

  /** The first press holds the replay; each further one is a step. */
  const step = () => {
    if (held) shown?.replay.nudge();
    else setHeld(true);
  };

  const done = shown?.replay.done ?? false;
  // Asked once at the end, not at every look.
  const same = useMemo(() => (shown && done ? ledThere(shown.replay, shown.file) : null), [shown, done]);

  return (
    <div className="eb-run">
      {shown ? <Pool turn={shown.turn} replay={shown.replay} onHold={() => setHeld(!held)} /> : null}
      <div className={cx('eb-dev eb-dev--watch', unfolded && 'eb-panel')} data-testid="watch">
        <Button aria-expanded={unfolded} data-testid="watch-open" onClick={() => setUnfolded(!unfolded)}>
          {t('ui.watch.title')}
        </Button>
        {unfolded ? (
          <input
            className="eb-dev-file"
            type="file"
            accept=".json,application/json"
            aria-label={t('ui.watch.open')}
            data-testid="watch-file"
            onChange={open}
          />
        ) : null}
        {refused ? (
          <div className="eb-dev-line eb-dev-line--wide" role="alert" data-testid="watch-refused">
            {t('ui.watch.refused', { reason: refused })}
          </div>
        ) : null}
        {shown && unfolded ? (
          <>
            <div className="eb-dev-line eb-dev-line--wide" data-testid="watch-line">
              {t('ui.watch.line', {
                sample: shown.file.sample,
                seed: String(shown.file.seed),
                step: now,
                of: shown.file.step,
              })}
            </div>
            <input
              className="eb-dev-scrub"
              type="range"
              min={0}
              max={shown.file.step}
              value={target ?? now}
              aria-label={t('ui.watch.scrub')}
              data-testid="watch-scrub"
              onChange={(e) => setTarget(e.currentTarget.valueAsNumber)}
            />
            {same === null ? null : (
              <div
                className="eb-dev-line eb-dev-line--wide"
                role="status"
                data-testid="watch-verdict"
                data-same={same}
              >
                {same ? t('ui.watch.same') : t('ui.watch.other', { hash: hashWorld(shown.replay.world) })}
              </div>
            )}
            <Button aria-pressed={held} data-testid="watch-hold" onClick={() => setHeld(!held)}>
              {t('ui.dev.hold')}
            </Button>
            <Button data-testid="watch-step" onClick={step}>
              {t('ui.dev.step')}
            </Button>
            {SPEEDS.map((s) => (
              <Button
                key={s}
                aria-pressed={speed === s}
                data-testid={`watch-speed-${s}`}
                onClick={() => setSpeed(s)}
              >
                {t('ui.watch.speed', { speed: s })}
              </Button>
            ))}
            <ViewButtons />
          </>
        ) : null}
      </div>
    </div>
  );
}
