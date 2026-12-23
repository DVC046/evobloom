// The layer that takes the thumb and the mouse, between the canvas and the HUD, and draws the floating
// stick. The stick moves through its style, never through React state.
import { useEffect, useRef } from 'react';
import { CONTROLS } from './controls';
import { connectDevices } from './devices';
import './input.css';
import type { InputState } from './state';

export function PlayArea({ input }: { input: InputState }) {
  const area = useRef<HTMLDivElement>(null);
  const stick = useRef<HTMLDivElement>(null);
  const knob = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!area.current) return;
    const el = area.current;
    const draw = () => {
      if (!stick.current || !knob.current) return;
      const held = input.stick;
      stick.current.hidden = !held;
      if (!held) return;
      const box = el.getBoundingClientRect();
      const x = held.at.x - held.from.x;
      const y = held.at.y - held.from.y;
      const reach = Math.min(1, CONTROLS.stick.full / (Math.hypot(x, y) || 1));
      stick.current.style.translate = `${held.from.x - box.left}px ${held.from.y - box.top}px`;
      knob.current.style.translate = `${x * reach}px ${y * reach}px`;
    };
    draw();
    const unsubscribe = input.subscribe(draw);
    const disconnect = connectDevices(input, el);
    return () => {
      disconnect();
      unsubscribe();
    };
  }, [input]);

  return (
    <div ref={area} className="eb-play-area" data-testid="play-area">
      <div
        ref={stick}
        className="eb-stick"
        style={{ inlineSize: CONTROLS.stick.full * 2, blockSize: CONTROLS.stick.full * 2 }}
        data-testid="stick"
        aria-hidden="true"
        hidden
      >
        <div ref={knob} className="eb-stick-knob" />
      </div>
    </div>
  );
}
