// The run (docs/systems/client.md#the-session): the canvas, the play area over it, the HUD over both. One
// session per visit. A hidden tab pauses it.
import { useEffect, useMemo } from 'react';
import { useFlow } from '../app/flow';
import { useT } from '../i18n/i18n';
import { likelyDevice } from '../input/devices';
import { PlayArea } from '../input/PlayArea';
import { InputState } from '../input/state';
import { poolLayout } from '../rendering/pool/layout';
import { IconButton } from '../ui/kit/kit';
import { setCurrentSession } from './current';
import { GameCanvas } from './GameCanvas';
import { RunScene } from './RunScene';
import './run.css';
import { sampleContent, sampleMap, sampleOf, seedOf, wildOf } from './samples';
import { Session } from './session';

export default function RunScreen() {
  const t = useT();
  const go = useFlow((s) => s.go);
  const { session, layout } = useMemo(() => {
    const map = sampleMap(sampleOf(location.search));
    const content = sampleContent(wildOf(location.search));
    const options = { map, content, seed: seedOf(location.search) };
    return { session: new Session(options, new InputState(likelyDevice())), layout: poolLayout(map) };
  }, []);

  useEffect(() => {
    const follow = () => (document.hidden ? session.pause() : session.resume());
    follow();
    setCurrentSession(session);
    document.addEventListener('visibilitychange', follow);
    return () => {
      document.removeEventListener('visibilitychange', follow);
      setCurrentSession(null);
    };
  }, [session]);

  return (
    <div className="eb-run">
      <div className="eb-stage">
        <GameCanvas>
          <RunScene session={session} layout={layout} />
        </GameCanvas>
      </div>
      <PlayArea input={session.input} />
      <div className="eb-run-hud">
        <IconButton icon="back" label={t('ui.common.back')} data-testid="back" onClick={() => go('title')} />
      </div>
    </div>
  );
}
