// `?perf`: the frame's numbers over the canvas, twice a second, in any build (a phone on the local
// network has no devtools). Written straight into the element: a frame never re-renders React.
import { useEffect, useRef } from 'react';
import { useT } from '../../i18n/i18n';
import { probeStats, useProbe } from '../probe/probe-store';

export function PerfOverlay() {
  const t = useT();
  const line = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const show = () => {
      const s = probeStats();
      if (!line.current) return;
      line.current.textContent = t('ui.perf.line', {
        fps: s.frameMs > 0 ? Math.round(1000 / s.frameMs) : 0,
        ms: s.frameMs.toFixed(1),
        calls: s.calls,
        triangles: (s.triangles / 1000).toFixed(1),
        ratio: s.ratio.toFixed(2),
        backend: t(`ui.status.renderer.${useProbe.getState().backend}`),
      });
    };
    show();
    const id = setInterval(show, 500);
    return () => clearInterval(id);
  }, [t]);
  return <div ref={line} className="eb-perf" data-testid="perf" aria-hidden="true" />;
}
