// The follow camera on a canvas (docs/game/11-art-direction.md#camera; the numbers: view.ts). It reads
// its target by reference every frame and writes where it looks into `focus`, which the lights follow.
// The water's fog is set by the same distance, so a larger creature's wider view is no murkier.
import { useFrame } from '@react-three/fiber';
import { useRef } from 'react';
import * as THREE from 'three/webgpu';
import { useScreen } from '../../app/screen-class';
import {
  distanceOf,
  ease,
  FOLLOW,
  type Focus,
  type Followed,
  FRAMING,
  followStep,
  reachOf,
  spanOf,
  TOWARD_CAMERA,
} from './view';

/** Where the fog starts and where only water is left, as shares of the camera's distance. */
const FOG = { near: 1, far: 1.4 } as const;

interface Props {
  target: () => Followed;
  /** The creature's size class, 1 to 5. */
  sizeClass: () => number;
  focus: Focus;
  /** Reduced motion: no lead, and a new size class cuts to its view. */
  still?: boolean;
}

export function CameraRig({ target, sizeClass, focus, still = false }: Props) {
  const now = useRef({ layout: '', span: 0 });
  const offset = useRef({ x: Number.NaN, y: 0, w: 0, h: 0 });

  useFrame((state, dt) => {
    const camera = state.camera as THREE.PerspectiveCamera;
    const { width, height } = state.size;
    const aspect = width / height;
    const { layout } = useScreen.getState();
    const c = now.current;
    const t = target();
    const span = spanOf(layout, sizeClass());
    if (c.layout === '') {
      focus.x = t.x;
      focus.z = t.z;
    } else followStep(focus, t, dt, still);
    // A turned phone shows its own view at once; growing eases out.
    c.span = c.layout !== layout || still ? span : ease(c.span, span, dt, FOLLOW.zoom);
    c.layout = layout;

    const distance = distanceOf(c.span, aspect);
    // The larger of the two while easing, so the shadows change once, never frame by frame.
    focus.reach = Math.max(
      reachOf(distanceOf(span, aspect), aspect),
      focus.reach > 0 && c.span > span * 1.01 ? focus.reach : 0,
    );
    camera.position.set(
      focus.x + TOWARD_CAMERA.x * distance,
      TOWARD_CAMERA.y * distance,
      focus.z + TOWARD_CAMERA.z * distance,
    );
    camera.lookAt(focus.x, 0, focus.z);
    const fog = state.scene.fog;
    if (fog instanceof THREE.Fog) {
      fog.near = distance * FOG.near;
      fog.far = distance * FOG.far;
    }

    const f = FRAMING[layout];
    const o = offset.current;
    if (o.x !== f.x || o.y !== f.y || o.w !== width || o.h !== height) {
      camera.setViewOffset(width, height, -f.x * width, -f.y * height, width, height);
      camera.updateProjectionMatrix();
      offset.current = { x: f.x, y: f.y, w: width, h: height };
    }
  });
  return null;
}
