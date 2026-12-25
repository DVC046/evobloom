// The layer that takes the thumb and the mouse, between the canvas and the HUD, and draws the stick: where
// the thumb landed, or in its fixed corner (the settings). The stick moves through its style, never through
// React state.
import { useEffect, useRef } from 'react';
import { useSettings } from '../settings/settings';
import { CONTROLS, STICK_SCALE, type TouchMode } from './controls';
import { connectDevices } from './devices';
import './input.css';
import type { InputState } from './state';

/** `touchMode`: the bench's, over the settings' own. */
export function PlayArea({ input, touchMode }: { input: InputState; touchMode?: TouchMode }) {
  const area = useRef<HTMLDivElement>(null);
  const dock = useRef<HTMLDivElement>(null);
  const stick = useRef<HTMLDivElement>(null);
  const knob = useRef<HTMLDivElement>(null);
  const redraw = useRef(() => {});
  const touch = useSettings((s) => touchMode ?? s.touch);
  const scale = STICK_SCALE[useSettings((s) => s.stickSize)];
  const leftHanded = useSettings((s) => s.leftHanded);

  useEffect(() => {
    input.configure(touch, scale);
    // Drawn again: the dock may have moved to the other corner (leftHanded).
    if (leftHanded !== undefined) redraw.current();
  }, [input, touch, scale, leftHanded]);

  useEffect(() => {
    if (!area.current) return;
    const el = area.current;
    // The fixed stick's middle: its dock, placed by CSS clear of the corner and the safe area.
    const anchor = () => {
      const box = dock.current?.getBoundingClientRect();
      return box ? { x: box.left + box.width / 2, y: box.top + box.height / 2 } : null;
    };
    input.anchor = anchor;
    const draw = () => {
      if (!stick.current || !knob.current) return;
      const held = input.stick;
      // The fixed stick stays on show for a thumb; the floating one only while it is down.
      const from = held?.from ?? (input.touchMode === 'fixed' && input.device === 'touch' ? anchor() : null);
      stick.current.hidden = !from;
      if (!from) return;
      const box = el.getBoundingClientRect();
      const x = held ? held.at.x - held.from.x : 0;
      const y = held ? held.at.y - held.from.y : 0;
      const full = CONTROLS.stick.full * input.stickScale;
      const reach = Math.min(1, full / (Math.hypot(x, y) || 1));
      const size = `${full * 2}px`;
      stick.current.style.inlineSize = stick.current.style.blockSize = size;
      stick.current.style.translate = `${from.x - box.left}px ${from.y - box.top}px`;
      knob.current.style.translate = `${x * reach}px ${y * reach}px`;
    };
    redraw.current = draw;
    draw();
    const unsubscribe = input.subscribe(draw);
    const disconnect = connectDevices(input, el);
    addEventListener('resize', draw);
    return () => {
      removeEventListener('resize', draw);
      disconnect();
      unsubscribe();
      input.anchor = null;
    };
  }, [input]);

  return (
    <div ref={area} className="eb-play-area" data-testid="play-area" data-touch={touch}>
      <div
        ref={dock}
        className="eb-stick-dock"
        data-side={leftHanded ? 'left' : 'right'}
        style={{ inlineSize: CONTROLS.stick.full * scale * 2, blockSize: CONTROLS.stick.full * scale * 2 }}
        aria-hidden="true"
      />
      <div ref={stick} className="eb-stick" data-testid="stick" aria-hidden="true" hidden>
        <div ref={knob} className="eb-stick-knob" />
      </div>
    </div>
  );
}
