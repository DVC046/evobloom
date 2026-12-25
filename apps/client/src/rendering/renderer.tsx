// What a canvas stands on (ADR 0007): three's WebGPURenderer with the WebGL 2 fallback, the boundary for
// a device with no 3D, and the probe that counts frames and lets the pixel ratio fall.
import { useFrame, useThree } from '@react-three/fiber';
import { Component, type ReactNode, useEffect, useRef } from 'react';
import * as THREE from 'three/webgpu';
import { watchScene } from '../perf/draws';
import { noteFrame, noteStats, setBackend, wantsWebGL2 } from './probe/probe-store';
import { governor, noteStep } from './quality/governor';

/** R3F's `gl` factory: the renderer, initialised, with its backend named for the probe. */
export async function createRenderer(props: unknown): Promise<THREE.WebGPURenderer> {
  const renderer = new THREE.WebGPURenderer({
    ...(props as object),
    antialias: true,
    alpha: true,
    forceWebGL: wantsWebGL2(location.search),
  });
  await renderer.init();
  const webgpu = (renderer.backend as { isWebGPUBackend?: boolean }).isWebGPUBackend === true;
  setBackend(webgpu ? 'webgpu' : 'webgl2');
  shareInstancePrograms(renderer);
  releaseTextures(renderer);
  // R3F drives the frames, not three's own loop: the probe resets the counts itself.
  renderer.info.autoReset = false;
  return renderer;
}

/**
 * Sends the matrices of instanced meshes as attributes, never as a uniform buffer: three names such a
 * buffer after its node, so every instanced mesh would compile a program of its own (underkeep: 115
 * programs, ten seconds on a cold browser). As attributes, the meshes of one material share one.
 */
function shareInstancePrograms(renderer: THREE.WebGPURenderer): void {
  const caps = (
    renderer.backend as {
      capabilities?: { maxUniformBlockSize?: number | null; getUniformBufferLimit?: () => number };
    }
  ).capabilities;
  if (!caps) return;
  if ('maxUniformBlockSize' in caps) caps.maxUniformBlockSize = 0;
  else caps.getUniformBufferLimit = () => 0;
}

/**
 * Frees the textures a renderer uploaded when it is disposed. three leaves its listeners on them, and one
 * texture is the module's own (the lighting's DFG_LUT): it would keep every renderer that ever drew. Only this
 * renderer's copy goes: `texture.dispose()` would tell them all, and break a canvas still drawing beside it
 * (the portraits' drawer closes while a run plays).
 */
function releaseTextures(renderer: THREE.WebGPURenderer): void {
  const info = renderer.info as unknown as Record<
    'createTexture' | 'destroyTexture',
    (texture: THREE.Texture) => void
  >;
  const held = new Set<THREE.Texture>();
  const { createTexture, destroyTexture } = info;
  info.createTexture = (texture) => {
    held.add(texture);
    createTexture.call(info, texture);
  };
  info.destroyTexture = (texture) => {
    held.delete(texture);
    destroyTexture.call(info, texture);
  };
  const textures = (renderer as unknown as { _textures: { _destroyTexture(texture: THREE.Texture): void } })
    ._textures;
  const dispose = renderer.dispose.bind(renderer);
  renderer.dispose = () => {
    for (const texture of [...held]) textures._destroyTexture(texture);
    held.clear();
    return dispose();
  };
}

/** A device with no usable 3D context shows the screen without its scene. */
export class CanvasBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  override state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  override componentDidCatch() {
    setBackend('none');
  }
  override render() {
    return this.state.failed ? null : this.props.children;
  }
}

/** Inside a canvas: counts frames, notes what the last one cost, and steps the automatic quality down. */
export function FrameProbe({ govern }: { govern: boolean }) {
  const span = useRef({ time: 0, frames: 0 });
  const scene = useThree((s) => s.scene);
  useEffect(() => {
    if (!import.meta.env.DEV) return;
    watchScene(scene);
    return () => watchScene(null);
  }, [scene]);
  useFrame((state, dt) => {
    noteFrame();
    const { info } = state.gl as unknown as THREE.WebGPURenderer;
    noteStats({
      calls: info.render.drawCalls,
      triangles: info.render.triangles,
      ratio: state.viewport.dpr,
    });
    info.reset();
    const w = span.current;
    w.time += dt;
    w.frames++;
    if (w.time >= 0.5) {
      noteStats({ frameMs: (w.time * 1000) / w.frames });
      w.time = 0;
      w.frames = 0;
    }
    if (govern && governor.frame(dt * 1000)) noteStep();
  });
  return null;
}
