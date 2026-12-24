// The light from the surface on the silt (docs/game/compendium/effects.md#ambience): a plane just over the floor
// that follows the camera, its pattern a sum of two sines in world space, drawn additively. Reduced motion holds it.
import { useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import { abs, positionWorld, sin, smoothstep, time, uniform } from 'three/tsl';
import * as THREE from 'three/webgpu';
import { SCENE } from '../palette';
import type { Target } from './show';

/** Just over the floor the effects lie on (show.ts FLOOR), and the square the light covers (u). */
const HEIGHT = 0.125;
const SIZE = 60;

function causticsMaterial(still: boolean): THREE.MeshBasicNodeMaterial {
  const pace = uniform(still ? 0 : 0.5);
  const p = positionWorld.xz;
  const w = pace.mul(time);
  const a = sin(p.x.mul(1.7).add(sin(p.y.mul(1.1).add(w)).mul(2.2)));
  const b = sin(p.y.mul(1.9).add(sin(p.x.mul(0.8).sub(w)).mul(1.8)));
  // Bright where both waves are at their peaks: a net of thin lines, as light through water.
  const band = smoothstep(0.8, 1, abs(a).mul(abs(b)));
  const m = new THREE.MeshBasicNodeMaterial({
    transparent: true,
    depthWrite: false,
    fog: false,
    blending: THREE.AdditiveBlending,
  });
  m.color = new THREE.Color(SCENE.surface);
  m.opacityNode = band.mul(still ? 0.08 : 0.2);
  return m;
}

export function Caustics({ target, still }: { target: Target; still: boolean }) {
  const mesh = useRef<THREE.Mesh>(null);
  const material = useMemo(() => causticsMaterial(still), [still]);
  useFrame(() => {
    mesh.current?.position.set(target.x, HEIGHT, target.z);
  });
  return (
    <mesh
      ref={mesh}
      rotation={[-Math.PI / 2, 0, 0]}
      material={material}
      renderOrder={2}
      frustumCulled={false}
    >
      <planeGeometry args={[SIZE, SIZE]} />
    </mesh>
  );
}
