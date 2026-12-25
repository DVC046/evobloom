// The fonts by weight: each declares its subsets with their unicode ranges, so a page downloads only
// the subsets its text uses (Latin for English).
import '@fontsource/baloo-2/500.css';
import '@fontsource/baloo-2/700.css';
import '@fontsource/nunito-sans/400.css';
import '@fontsource/nunito-sans/600.css';
import './ui/kit/tokens.css';
import './ui/kit/kit.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './app/App';
import { useFlow } from './app/flow';
import { audioStats, startAudio } from './audio/audio';
import { keptRuns } from './dev/recorder';
import { creatureStats } from './game/creature/shown';
import { currentSession } from './game/current';
import { drawGroups } from './perf/draws';
import { frameReport, recordFrames, stopFrames, timeOpening } from './perf/frames';
import { awakeWhile } from './platform/awake';
import { openProfile } from './platform/host';
import { watchInstall } from './platform/install';
import { metrics, startMetrics } from './platform/metrics';
import { keepOffline } from './platform/offline';
import { platform } from './platform/platform';
import { effectStats } from './rendering/effects/shown';
import { DRAW_BUDGET, probeFrames, probeStats, useProbe } from './rendering/probe/probe-store';
import { watchLook } from './settings/motion';
import { adoptSettings, useSettings } from './settings/settings';
import { renderCount } from './ui/hud/renders';

if (import.meta.env.DEV) {
  // The development handle e2e and agents read (docs/systems/testing.md#the-dev-handle).
  window.__game = {
    platform,
    flow: useFlow,
    /** The renderer's probe: its backend (`pending` until it starts), frames drawn and what one costs. */
    renderer: () => ({
      backend: useProbe.getState().backend,
      frames: probeFrames(),
      ...probeStats(),
      budget: DRAW_BUDGET,
    }),
    /** The run on screen as plain data, or null; and its input log so far. */
    world: () => currentSession()?.projection() ?? null,
    log: () => currentSession()?.log() ?? null,
    /** The last runs that were left, the newest first, each as the file `pnpm play` replays. */
    runs: keptRuns,
    /** Which effects were shown, how many play now and the most at once. */
    effects: effectStats,
    /** What sounds: the context's state, the loops, how often each moment was heard. */
    audio: audioStats,
    /** How often React rendered anything of the run's page. */
    renders: renderCount,
    /** The creature on screen: its draw calls, its body's and each grown part's; null without a run. */
    creature: creatureStats,
    /** The playtest metrics waiting to be sent, and whether the switch is on (platform/metrics.ts). */
    metrics: () => ({ active: metrics.active, waiting: metrics.waiting }),
    /** Frame by frame (perf/frames.ts): `record()` from now, `report()` so far, `stop()`. */
    perf: {
      record: recordFrames,
      report: frameReport,
      stop: stopFrames,
      /** What the canvas draws now, grouped by name (perf/draws.ts). */
      draws: () => drawGroups(),
      /** Call it as play is pressed: the ms until the run's first frame is drawn with its creature. */
      opening: () => timeOpening(() => currentSession() !== null && creatureStats() !== null, probeFrames),
    },
  };
}

// The browser's install prompt can come at once: it is kept for Settings. A build plays offline.
watchInstall();
if (import.meta.env.PROD) keepOffline();
// The screen stays on during a run.
awakeWhile(useFlow.getState().screen === 'run', (changed) =>
  useFlow.subscribe((s, before) => {
    if (s.screen !== before.screen) changed(s.screen === 'run');
  }),
);

const root = document.getElementById('root');
if (!root) throw new Error('#root missing from index.html');
// The profile first: the first render already speaks the player's language.
adoptSettings((await openProfile()).settings);
watchLook();
// Opt-in playtest metrics follow the Settings switch; nothing leaves before it.
startMetrics(useSettings.getState().metrics, (changed) =>
  useSettings.subscribe((s, before) => {
    if (s.metrics !== before.metrics) changed(s.metrics);
  }),
);
// The development sheets stay silent: the gallery has a player of its own.
if (['title', 'run', 'watch'].includes(useFlow.getState().screen)) startAudio();
createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
