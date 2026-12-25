// The shell: one window, laid out by its screen class (docs/adr/0008-layouts-by-screen-class.md).
// Screens are presentational; which one shows is the flow store's.
import { lazy, Suspense, useEffect, useRef } from 'react';
import { I18nProvider } from '../i18n/i18n';
import { Settings } from '../ui/screens/Settings';
import { Title } from '../ui/screens/Title';
import { UpdateNotice } from '../ui/UpdateNotice';
import { useFlow } from './flow';
import { useShellFocus } from './focus';
import { useScreen, watchScreen } from './screen-class';

// The game: three.js, the simulation and the content, loaded with the first run.
const Run = lazy(() => import('../game/RunScreen'));
// Shown only after a run, which fetches it as it ends.
const Results = lazy(() => import('../ui/screens/results/Results'));
// Its nodes are content, which the title does without.
const Research = lazy(() => import('../ui/screens/research/Research'));
// The main screen and its doors read the content too.
const Main = lazy(() => import('../ui/screens/main/Main'));
const Collection = lazy(() => import('../ui/screens/collection/Collection'));
const Biomes = lazy(() => import('../ui/screens/biomes/Biomes'));
const Archive = lazy(() => import('../ui/screens/archive/Archive'));
// Development only: Vite drops the import from production builds.
const Gallery = import.meta.env.DEV ? lazy(() => import('../ui/screens/Gallery')) : null;
const Field = import.meta.env.DEV ? lazy(() => import('../rendering/field/FieldCanvas')) : null;
const Bench = import.meta.env.DEV ? lazy(() => import('../input/InputBench')) : null;
const Creatures = import.meta.env.DEV ? lazy(() => import('../game/creature/CreatureSheet')) : null;
const Portraits = import.meta.env.DEV ? lazy(() => import('../rendering/portrait/PortraitSheet')) : null;
const Watch = import.meta.env.DEV ? lazy(() => import('../dev/ReplayViewer')) : null;

export function App() {
  const screen = useFlow((s) => s.screen);
  const runs = useFlow((s) => s.runs);
  const { cls, layout } = useScreen();
  const shell = useRef<HTMLElement>(null);
  useEffect(watchScreen, []);
  useShellFocus(shell, screen);
  return (
    <I18nProvider>
      <main
        ref={shell}
        className="eb-app"
        tabIndex={-1}
        data-screen={screen}
        data-class={cls}
        data-layout={layout}
      >
        {screen === 'title' ? <Title /> : null}
        {screen === 'settings' ? <Settings /> : null}
        {screen === 'run' ? (
          <Suspense fallback={null}>
            <Run key={runs} />
          </Suspense>
        ) : null}
        {screen === 'result' ? (
          <Suspense fallback={null}>
            <Results />
          </Suspense>
        ) : null}
        {screen === 'research' ? (
          <Suspense fallback={null}>
            <Research />
          </Suspense>
        ) : null}
        {screen === 'main' ? (
          <Suspense fallback={null}>
            <Main />
          </Suspense>
        ) : null}
        {screen === 'collection' ? (
          <Suspense fallback={null}>
            <Collection />
          </Suspense>
        ) : null}
        {screen === 'biomes' ? (
          <Suspense fallback={null}>
            <Biomes />
          </Suspense>
        ) : null}
        {screen === 'archive' ? (
          <Suspense fallback={null}>
            <Archive />
          </Suspense>
        ) : null}
        {screen === 'gallery' && Gallery ? (
          <Suspense fallback={null}>
            <Gallery />
          </Suspense>
        ) : null}
        {screen === 'field' && Field ? (
          <Suspense fallback={null}>
            <Field />
          </Suspense>
        ) : null}
        {screen === 'creatures' && Creatures ? (
          <Suspense fallback={null}>
            <Creatures />
          </Suspense>
        ) : null}
        {screen === 'portraits' && Portraits ? (
          <Suspense fallback={null}>
            <Portraits />
          </Suspense>
        ) : null}
        {screen === 'watch' && Watch ? (
          <Suspense fallback={null}>
            <Watch />
          </Suspense>
        ) : null}
        {screen === 'input' && Bench ? (
          <Suspense fallback={null}>
            <Bench />
          </Suspense>
        ) : null}
        <UpdateNotice />
      </main>
    </I18nProvider>
  );
}
