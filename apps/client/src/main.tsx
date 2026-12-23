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
import { platform } from './platform/platform';
import { DRAW_BUDGET, probeFrames, probeStats, useProbe } from './rendering/probe/probe-store';

if (import.meta.env.DEV) {
  // The development handle e2e and agents drive (docs/systems/testing.md#the-dev-handle). It grows
  // with the run's session (card M0.C3).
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
  };
}

const root = document.getElementById('root');
if (!root) throw new Error('#root missing from index.html');
createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
