// The light (docs/game/11-art-direction.md#light): a cool key from the surface, the only one that casts
// shadows, following the camera's focus; the deep's blue fill; and a fixed pool of four small point
// lights for the glows that matter. The pool is always there, so lighting one compiles nothing. When the automatic
// quality takes the shadows (quality/governor.ts), the key light stops drawing its shadow map and its shadow fades
// to nothing: a uniform, so nothing compiles either.
import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three/webgpu';
import type { Focus } from '../camera/view';
import { SCENE } from '../palette';
import { useShadows } from '../quality/governor';

/** From the focus to the key light: high, a little right and toward the camera, so shadows fall up the screen. */
const KEY = new THREE.Vector3(3, 18, 6);
const SHADOW_MAP = 1024;
/** The deep's fill: low enough that the floor sits back and food, glows and the creature read on it (M5.B2). */
const FILL = 1.9;
export const LAMPS = 4;

/** A small light of the game's: the creature's core, the node, a pulse. */
export interface Lamp {
  x: number;
  y: number;
  z: number;
  color: number;
  intensity: number;
  distance: number;
}

interface Props {
  focus: Focus;
  /** Read every frame; the first four are lit. */
  lamps?: readonly Lamp[];
}

export function Lights({ focus, lamps = [] }: Props) {
  const key = useRef<THREE.DirectionalLight>(null);
  const pool = useRef<(THREE.PointLight | null)[]>([]);
  const covered = useRef(0);
  const at = useMemo(() => new THREE.Vector3(), []);
  const shadows = useShadows();
  useEffect(() => {
    const shadow = key.current?.shadow;
    if (!shadow) return;
    shadow.intensity = shadows ? 1 : 0;
    shadow.autoUpdate = shadows;
    shadow.needsUpdate = shadows;
  }, [shadows]);
  // The shadow map's own axes across the floor.
  const [across, along] = useMemo(() => {
    const toward = KEY.clone().normalize();
    const right = new THREE.Vector3(0, 1, 0).cross(toward).normalize();
    return [right, toward.clone().cross(right)] as const;
  }, []);

  useFrame(() => {
    const k = key.current;
    if (k) {
      const cam = k.shadow.camera;
      if (covered.current !== focus.reach) {
        covered.current = focus.reach;
        cam.left = cam.bottom = -focus.reach;
        cam.right = cam.top = focus.reach;
        cam.updateProjectionMatrix();
      }
      // The light moves by whole texels of its shadow map: the shadows' edges do not crawl as it follows.
      const texel = (2 * focus.reach) / SHADOW_MAP;
      at.set(focus.x, 0, focus.z);
      const u = at.dot(across);
      const v = at.dot(along);
      at.addScaledVector(across, Math.round(u / texel) * texel - u);
      at.addScaledVector(along, Math.round(v / texel) * texel - v);
      k.target.position.copy(at);
      k.target.updateMatrixWorld();
      k.position.copy(at).add(KEY);
    }
    for (let i = 0; i < LAMPS; i++) {
      const light = pool.current[i];
      if (!light) continue;
      const lamp = lamps[i];
      light.intensity = lamp?.intensity ?? 0;
      if (!lamp) continue;
      light.position.set(lamp.x, lamp.y, lamp.z);
      light.color.setHex(lamp.color);
      light.distance = lamp.distance;
    }
  });

  return (
    <>
      <hemisphereLight args={[SCENE.fill, SCENE.deep, FILL]} />
      <directionalLight
        ref={key}
        color={SCENE.surface}
        intensity={2.4}
        castShadow
        shadow-mapSize={[SHADOW_MAP, SHADOW_MAP]}
        shadow-bias={-0.0005}
        shadow-normalBias={0.03}
        shadow-camera-near={0.5}
        shadow-camera-far={60}
      />
      {Array.from({ length: LAMPS }, (_, i) => (
        <pointLight
          // biome-ignore lint/suspicious/noArrayIndexKey: a fixed pool, never reordered
          key={i}
          ref={(l) => {
            pool.current[i] = l;
          }}
          intensity={0}
          decay={2}
        />
      ))}
    </>
  );
}
