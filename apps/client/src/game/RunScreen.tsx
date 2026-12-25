// The run (docs/systems/client.md#the-session): the canvas, the play area over it, the HUD over both. One
// session per visit. A hidden tab pauses it, and so do the pause button and Escape. An offer brings the
// mutation choice over the pool, under the HUD: a pause during a choice shows the pause menu. Leaving is a quit;
// an ended run stays a moment, then its result shows (docs/game/13-ui-ux.md#results).
import { canReroll } from '@eb/game-core';
import {
  lazy,
  Profiler,
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import { useFlow } from '../app/flow';
import { keepRun, wantsDev } from '../dev/recorder';
import { likelyDevice } from '../input/devices';
import { PlayArea } from '../input/PlayArea';
import { InputState } from '../input/state';
import { crowdOf, crowdPool } from '../perf/crowd';
import { changeProfile, currentProfile, type Kept, recordRun } from '../platform/host';
import { metrics } from '../platform/metrics';
import { poolLayout } from '../rendering/pool/layout';
import { MutationChoice } from '../ui/choice/MutationChoice';
import { HudFeed } from '../ui/hud/feed';
import { Hud } from '../ui/hud/Hud';
import { hudOf } from '../ui/hud/projection';
import { countRender } from '../ui/hud/renders';
import { setCurrentSession } from './current';
import { GameCanvas } from './GameCanvas';
import { RunScene } from './RunScene';
import { dayOf, END_SHOWN_MS, resultOf } from './result';
import './run.css';
import { runOptions, sampleOf, teachingOf } from './samples';
import { Session } from './session';

// Development only: Vite drops the imports from production builds.
const DevPanel = import.meta.env.DEV ? lazy(() => import('../dev/DevPanel')) : null;
const DevLines = import.meta.env.DEV ? lazy(() => import('../dev/DevLines')) : null;

export default function RunScreen() {
  const { play, finish } = useFlow.getState();
  const [paused, setPaused] = useState(false);
  // The screen is keyed by the run: a new one is a new session.
  const [runs] = useState(() => useFlow.getState().runs);
  const { session, sample, layout, hud } = useMemo(() => {
    const sample = sampleOf(location.search);
    const profile = currentProfile();
    const options = runOptions(location.search, runs, profile, import.meta.env.DEV);
    const teaching = teachingOf(location.search, profile);
    const session = new Session(options, new InputState(likelyDevice()), teaching);
    // `?crowd=<things>` in development: a full pool for the perf spec, before the scene counts its herds.
    const things = crowdOf(location.search, import.meta.env.DEV);
    if (things) crowdPool(session.world, things);
    return { session, sample, layout: poolLayout(options.map), hud: new HudFeed(hudOf(session.world, null)) };
  }, [runs]);

  const offer = useSyncExternalStore(session.subscribe, () => session.world.offer);
  const device = useSyncExternalStore(session.input.subscribe, () => session.input.device);
  const ended = useSyncExternalStore(session.subscribe, () => session.world.ended);
  const lesson = useSyncExternalStore(session.subscribe, () => session.lesson);

  // Each lesson is kept as it is learned: a tab closed in the middle of the first run does not teach it again.
  useEffect(() => {
    let kept = 0;
    return session.subscribe(() => {
      const fresh = session.learned.slice(kept);
      if (fresh.length === 0) return;
      kept += fresh.length;
      void changeProfile((h) => h.learnLessons(fresh));
    });
  }, [session]);

  // Opt-in playtest metrics: once a run, the profile's very first marked.
  useEffect(() => metrics.runStarted(session, currentProfile().counted.length === 0), [session]);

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

  // The results' chunk comes while the end still shows, or at the pause a quit goes through: no empty screen between.
  // The shell asks for it again if this fails.
  const nearEnd = paused || ended !== null;
  useEffect(() => {
    if (nearEnd) import('../ui/screens/results/Results').catch(() => undefined);
  }, [nearEnd]);

  // Once, as soon as the run ends: a tab closed over its last moment has it too.
  const recording = useRef<Promise<Kept> | null>(null);
  const record = useCallback(() => {
    const mutations = [...session.world.content.mutations.values()];
    recording.current ??= recordRun(session.summary(), { mutations, date: dayOf(new Date()) });
    return recording.current;
  }, [session]);

  useEffect(() => {
    if (ended === null) return;
    let left = false;
    const kept = record();
    const show = async () => {
      const result = resultOf(session, await kept);
      // A restart has already opened the next run.
      if (result && !left && useFlow.getState().runs === runs) finish(result);
    };
    const timer = setTimeout(show, ended === 'quit' ? 0 : END_SHOWN_MS);
    return () => {
      left = true;
      clearTimeout(timer);
    };
  }, [session, ended, runs, finish, record]);

  const leave = useCallback(() => session.quit(), [session]);
  const restart = useCallback(() => {
    session.quit();
    // It skips the results, not what the run is worth.
    void record();
    play();
  }, [session, play, record]);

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
            world={session.world}
            device={device}
            lesson={lesson?.lights === 'offer' ? lesson : null}
            onChoose={(card) => session.choose(card)}
            onReroll={canReroll(session.world) ? () => session.reroll() : undefined}
          />
        ) : null}
        <Hud
          feed={hud}
          paused={paused}
          // The offer's own line stands with its cards, and no other shows over them.
          lesson={offer ? null : lesson}
          device={device}
          onSkipLesson={() => session.skipLesson()}
          onPause={setPaused}
          onLeave={leave}
          onRestart={restart}
        />
        {dev && DevPanel ? (
          <Suspense fallback={null}>
            <DevPanel session={session} sample={sample} />
          </Suspense>
        ) : null}
      </div>
    </Profiler>
  );
}
