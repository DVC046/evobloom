// `/?field&fx` (development): every effect again and again round the field's swimmer, more than ten at once, to
// look at them and to count what they cost; `fx=fx_pulse,fx_heal` plays only those.
import { useMemo } from 'react';
import type { Followed } from '../camera/view';
import { Effects } from '../effects/Effects';
import { EFFECT_IDS, type EffectId, EffectShow, type Target } from '../effects/show';
import { noteEffect } from '../effects/shown';
import { FAMILY } from '../palette';

/** Seconds from one round to the next, and how long a warning takes. */
const ROUND = 1.2;
const WARN = 0.8;

export function wantsEffects(search: string): boolean {
  return new URLSearchParams(search).has('fx');
}

/** The effects `fx=` names, or all. */
function effectsIn(search: string): EffectId[] {
  const named = new URLSearchParams(search).get('fx')?.split(',') ?? [];
  const ids = EFFECT_IDS.filter((id) => named.includes(id));
  return ids.length > 0 ? ids : EFFECT_IDS;
}

export function FieldEffects({ at, still }: { at: Followed; still: boolean }) {
  const { show, target, hear, warning } = useMemo(() => {
    const ids = effectsIn(location.search);
    const show = new EffectShow();
    const target: Target = { x: 0, z: 0, radius: 0.5 };
    let time = ROUND;
    const hear = (seconds: number) => {
      target.x = at.x;
      target.z = at.z;
      time += seconds;
      if (time < ROUND) return seconds;
      time = 0;
      // Two of each, on both sides of the swimmer.
      for (const side of [0, Math.PI])
        ids.forEach((id, i) => {
          const angle = side + (i / ids.length) * Math.PI;
          const cue = {
            x: at.x + 2.6 * Math.cos(angle),
            z: at.z + 2.6 * Math.sin(angle),
            ...{ radius: 0.5, angle, reach: 1.2, who: 0, color: FAMILY.mobility, tint: FAMILY.energy },
          };
          if (show.start(id, cue)) noteEffect(id);
        });
      return seconds;
    };
    return { show, target, hear, warning: () => (time < WARN ? time / WARN : null) };
  }, [at]);
  return <Effects show={show} hear={hear} target={target} warning={warning} still={still} />;
}
