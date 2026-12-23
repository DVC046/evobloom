// The run (docs/systems/client.md#the-session): the canvas, the play area over it, the HUD over both. One
// session per visit. A hidden tab pauses it, and so do the pause button and Escape. An offer brings the
// mutation choice over the pool, under the HUD: a pause during a choice shows the pause menu.
import {
  lazy,
  Profiler,
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
} from 'react';
import { useFlow } from '../app/flow';
import { keepRun, wantsDev } from '../dev/recorder';
import { likelyDevice } from '../input/devices';
import { PlayArea } from '../input/PlayArea';
import { InputState } from '../input/state';
import { poolLayout } from '../rendering/pool/layout';
import { MutationChoice } from '../ui/choice/MutationChoice';
import { HudFeed } from '../ui/hud/feed';
import { Hud } from '../ui/hud/Hud';
import { hudOf } from '../ui/hud/projection';
import { countRender } from '../ui/hud/renders';
import { setCurrentSession } from './current';
import { GameCanvas } from './GameCanvas';
import { RunScene } from './RunScene';
import './run.css';
import { sampleContent, sampleMap, sampleOf, seedOf } from './samples';
import { Session } from './session';

// Development only: Vite drops the imports from production builds.
const DevPanel = import.meta.env.DEV ? lazy(() => import('../dev/DevPanel')) : null;
const DevLines = import.meta.env.DEV ? lazy(() => import('../dev/DevLines')) : null;

export default function RunScreen() {
  const go = useFlow((s) => s.go);
  const [paused, setPaused] = useState(false);
  const { session, sample, layout, hud } = useMemo(() => {
    const sample = sampleOf(location.search);
    const map = sampleMap(sample);
    const content = sampleContent();
    const options = { map, content, seed: seedOf(location.search) };
    const session = new Session(options, new InputState(likelyDevice()));
    return { session, sample, layout: poolLayout(map), hud: new HudFeed(hudOf(session.world, null)) };
  }, []);

  const offer = useSyncExternalStore(session.subscribe, () => session.world.offer);
  const device = useSyncExternalStore(session.input.subscribe, () => session.input.device);

  useEffect(() => {
    setCurrentSession(session);
    return () => {
      setCurrentSession(null);
      if (import.meta.env.DEV) keepRun(session, sample);
    };
  }, [session, sample]);

  useEffect(() => {
    // A tab that comes back does not end the player's own pause.
    const follow = () => (document.hidden || paused ? session.pause() : session.resume());
    follow();
    document.addEventListener('visibilitychange', follow);
    return () => document.removeEventListener('visibilitychange', follow);
  }, [session, paused]);

  const leave = useCallback(() => go('title'), [go]);

  const dev = wantsDev(location.search);

  return (
    <Profiler id="run" onRender={countRender}>
      <div className="eb-run">
        <div className="eb-stage">
          <GameCanvas>
            <RunScene session={session} layout={layout} hud={hud}>
              {dev && DevLines ? (
                <Suspense fallback={null}>
                  <DevLines session={session} />
                </Suspense>
              ) : null}
            </RunScene>
          </GameCanvas>
        </div>
        <PlayArea input={session.input} />
        {offer && !paused ? (
          <MutationChoice
            key={session.world.evolutions}
            offer={offer}
            device={device}
            onChoose={(card) => session.choose(card)}
          />
        ) : null}
        <Hud feed={hud} paused={paused} onPause={setPaused} onLeave={leave} />
        {dev && DevPanel ? (
          <Suspense fallback={null}>
            <DevPanel session={session} sample={sample} />
          </Suspense>
        ) : null}
      </div>
    </Profiler>
  );
}
