// The input bench (development: `/?input`, `/?input=follow`, `/?input=fixed`; else the settings' touch): a marker
// driven by the same frames a run gets, 60 a second, on flat water of 40 pixels a unit. Its place and last frame are data attributes.
import { type InputFrame, moveVector } from '@eb/game-core';
import { useEffect, useMemo, useRef } from 'react';
import { useFlow } from '../app/flow';
import { useT } from '../i18n/i18n';
import { IconButton } from '../ui/kit/kit';
import { likelyDevice } from './devices';
import { PlayArea } from './PlayArea';
import { InputState } from './state';

const PX = 40;
const STEP = 1 / 60;
const SPEED = 4;

export default function InputBench() {
  const t = useT();
  const go = useFlow((s) => s.go);
  const marker = useRef<HTMLDivElement>(null);
  const input = useMemo(() => new InputState(likelyDevice()), []);
  const mode = new URLSearchParams(location.search).get('input');
  const touchMode = mode === 'follow' || mode === 'fixed' ? mode : undefined;

  useEffect(() => {
    const at = { x: 0, y: 0 };
    let last = performance.now();
    let owed = 0;
    let handle = 0;
    const aim = (x: number, y: number) => ({
      x: (x - innerWidth / 2) / PX - at.x,
      y: (y - innerHeight / 2) / PX - at.y,
    });
    const tick = (now: number) => {
      owed = Math.min(owed + (now - last) / 1000, 5 * STEP);
      last = now;
      let frame: InputFrame | undefined;
      for (; owed >= STEP; owed -= STEP) {
        frame = input.takeFrame(aim);
        const move = moveVector(frame);
        at.x += move.x * SPEED * STEP;
        at.y += move.y * SPEED * STEP;
      }
      const el = marker.current;
      if (el && frame) {
        el.style.translate = `${at.x * PX}px ${at.y * PX}px`;
        el.dataset.x = at.x.toFixed(3);
        el.dataset.y = at.y.toFixed(3);
        el.dataset.frame = `${frame.x},${frame.y}`;
        el.dataset.device = input.device;
      }
      handle = requestAnimationFrame(tick);
    };
    handle = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(handle);
  }, [input]);

  return (
    <div className="eb-bench">
      <div ref={marker} className="eb-bench-marker" data-testid="marker" />
      <PlayArea input={input} touchMode={touchMode} />
      <div className="eb-bench-hud">
        <IconButton icon="back" label={t('ui.common.back')} data-testid="back" onClick={() => go('title')} />
      </div>
    </div>
  );
}
