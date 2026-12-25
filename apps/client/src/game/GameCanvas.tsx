// The one canvas (ADR 0007), the root of the lazy three.js chunk: the renderer, the material library, the
// frame probe with the falling pixel ratio, and `?perf`. A scene brings its own camera and lights
// (rendering/camera/CameraRig.tsx, rendering/scene/Lights.tsx) and takes its materials from `useMaterials()`.
import { Canvas, extend } from '@react-three/fiber';
import { type ReactNode, useEffect, useMemo, useState } from 'react';
import * as THREE from 'three/webgpu';
import { FOV_DEG } from '../rendering/camera/view';
import { createMaterialLibrary, MaterialsContext } from '../rendering/materials/library';
import { PerfOverlay } from '../rendering/perf/PerfOverlay';
import { wantsPerf } from '../rendering/probe/probe-store';
import { fixedRatio, usePixelRatio } from '../rendering/quality/pixel-ratio';
import { CanvasBoundary, createRenderer, FrameProbe } from '../rendering/renderer';
import { useSettings } from '../settings/settings';

extend(THREE as unknown as Parameters<typeof extend>[0]);

interface Props {
  children: ReactNode;
  /** Draw only when something changes (a still scene under reduced motion), not every frame. */
  onDemand?: boolean;
}

export function GameCanvas({ children, onDemand = false }: Props) {
  const quality = useSettings((s) => s.quality);
  const governed = usePixelRatio((s) => s.ratio);
  const ratio = quality === 'auto' ? governed : fixedRatio(quality, devicePixelRatio);
  // For the canvas's life: materials are built with their shadows or without.
  const [shadows] = useState(quality !== 'low');
  const library = useMemo(createMaterialLibrary, []);
  useEffect(() => () => library.dispose(), [library]);
  return (
    <CanvasBoundary>
      <Canvas
        dpr={ratio}
        frameloop={onDemand ? 'demand' : 'always'}
        // By name: R3F's default asks for PCFSoft, which three removed (it warns and falls back).
        shadows={shadows ? 'percentage' : false}
        camera={{ fov: FOV_DEG, near: 1, far: 200 }}
        gl={createRenderer}
      >
        <MaterialsContext.Provider value={library}>
          <FrameProbe govern={!onDemand && quality === 'auto'} />
          {children}
        </MaterialsContext.Provider>
      </Canvas>
      {wantsPerf(location.search) ? <PerfOverlay /> : null}
    </CanvasBoundary>
  );
}
