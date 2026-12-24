// Portraits for a screen: the pictures of `specs`, each undefined until it is drawn (and for good where the device
// has no 3D: show a still, an icon or a silhouette meanwhile).
import { useEffect, useRef, useState } from 'react';
import { keyOf, type PortraitSpec } from './spec';
import { studio } from './studio';

/** `after`: milliseconds to wait before drawing what is not drawn yet, to let an animation pass first. */
export function usePortraits(specs: readonly PortraitSpec[], after = 0): readonly (string | undefined)[] {
  const [, redraw] = useState(0);
  const urls = useRef(new Map<string, string>());
  const latest = useRef(specs);
  latest.current = specs;
  const keys = specs.map(keyOf);
  const all = keys.join('|');
  // biome-ignore lint/correctness/useExhaustiveDependencies: `all` stands for the specs, whose identity may change every render
  useEffect(() => {
    let gone = false;
    const wanted = new Set(latest.current.map(keyOf));
    for (const key of urls.current.keys()) if (!wanted.has(key)) urls.current.delete(key);
    const ask = () => {
      for (const spec of latest.current) {
        const key = keyOf(spec);
        if (urls.current.has(key)) continue;
        studio.portrait(spec).then(
          (url) => {
            if (gone) return;
            urls.current.set(key, url);
            redraw((n) => n + 1);
          },
          () => {},
        );
      }
    };
    const timer = after > 0 ? setTimeout(ask, after) : undefined;
    if (after <= 0) ask();
    return () => {
      gone = true;
      clearTimeout(timer);
    };
  }, [all, after]);
  return specs.map((spec, i) => urls.current.get(keys[i] as string) ?? studio.peek(spec));
}
