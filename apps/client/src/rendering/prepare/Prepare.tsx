// Shaders prepared before a scene is first drawn (M5.D2, docs/systems/performance.md#opening-a-run). Mounted last,
// once the scene's content is there, it stops the canvas drawing while three builds every program the scene will
// draw, the hidden and the culled too, between frames (`compileAsync`, a few pieces side by side); then the frames
// draw. Drawn at once, the same programs held a run's first frames for one and two seconds: three builds the nodes
// of each instanced mesh on its own (some 90 in a pool, 30 ms each), and waits for each program in turn.
import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useState } from 'react';
import type * as THREE from 'three/webgpu';
import { governor } from '../quality/governor';

/** Pieces compiled at once: fewer wait longer, more hold a frame longer as they start (M5.D2, 4–8 tried). */
const SIDE_BY_SIDE = 6;

/** Shows each object to the compiler, culled or not, hidden or not; returns how to put them back. */
export function revealAll(root: THREE.Object3D): () => void {
  const changed: { object: THREE.Object3D; visible: boolean; culled: boolean }[] = [];
  root.traverse((object) => {
    if (object.visible && !object.frustumCulled) return;
    changed.push({ object, visible: object.visible, culled: object.frustumCulled });
    object.visible = true;
    object.frustumCulled = false;
  });
  return () => {
    for (const { object, visible, culled } of changed) {
      object.visible = visible;
      object.frustumCulled = culled;
    }
  };
}

/**
 * What to compile side by side: the scene's own children, or, in one that holds lights, its meshes one by one (a
 * piece compiled apart takes the scene's lights; its own would count twice). Three waits for each program before
 * the next, so one call for the whole scene takes the sum of their waits.
 */
export function piecesOf(scene: THREE.Object3D): THREE.Object3D[] {
  const pieces: THREE.Object3D[] = [];
  for (const child of scene.children) {
    let lit = false;
    child.traverse((o) => {
      lit ||= (o as THREE.Light).isLight === true;
    });
    if (!lit) pieces.push(child);
    else
      child.traverse((o) => {
        if ((o as THREE.Mesh).isMesh) pieces.push(o);
      });
  }
  return pieces;
}

/**
 * While mounted, the canvas draws nothing: a frame callback with a priority takes the drawing from R3F. Its slow
 * frames are not the scene's: the automatic quality does not judge them.
 */
function Hold() {
  useFrame(() => governor.hold(), 1);
  return null;
}

interface Props {
  /** Told once, when the programs are built (or building failed), with how long it took in ms. */
  onPrepared: (ms: number) => void;
}

/** The canvas element carries `data-prepared` (ms) once done, for the build's perf spec. */
export function Prepare({ onPrepared }: Props) {
  const get = useThree((s) => s.get);
  const [holding, setHolding] = useState(true);
  // After the scene's own effects (it is mounted last): the parts they build are in it.
  useEffect(() => {
    const { gl, scene, camera } = get();
    const renderer = gl as unknown as THREE.WebGPURenderer;
    const from = performance.now();
    let live = true;
    const done = () => {
      if (!live) return;
      const ms = Math.round(performance.now() - from);
      renderer.domElement.dataset.prepared = String(ms);
      setHolding(false);
      onPrepared(ms);
    };
    if (typeof renderer.compileAsync !== 'function') {
      done();
      return;
    }
    const pieces = piecesOf(scene);
    let next = 0;
    const worker = async () => {
      while (live && next < pieces.length) {
        const piece = pieces[next++] as THREE.Object3D;
        const restore = revealAll(piece);
        let compiled: Promise<void>;
        try {
          compiled = renderer.compileAsync(piece, camera, scene);
        } finally {
          restore();
        }
        await compiled;
      }
    };
    Promise.all(Array.from({ length: SIDE_BY_SIDE }, worker))
      .catch(() => undefined)
      .then(done);
    return () => {
      live = false;
    };
  }, [get, onPrepared]);
  return holding ? <Hold /> : null;
}
