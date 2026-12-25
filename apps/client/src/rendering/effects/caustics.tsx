// The light from the surface on the silt (docs/game/compendium/effects.md#ambience): a plane just over the floor
// that follows the camera, drawn additively. Its pattern, in world space: thin wavy lines where two warped sines cross
// zero, a net as light through water, only in slow broad patches, so most of the floor is calm and food stays clear
// (M5.B2: pale streaks everywhere read busy on a small phone). Reduced motion holds it, dimmer.
import { useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import { abs, float, max, positionWorld, sin, smoothstep, time, uniform } from 'three/tsl';
import * as THREE from 'three/webgpu';
import { SCENE } from '../palette';
import type { Target } from './show';

/** Just over the floor the effects lie on (show.ts FLOOR), and the square the light covers (u). */
const HEIGHT = 0.125;
const SIZE = 60;
/** How thin a line of the net is: the share of a wave's height round its zero that shines. */
const LINE = 0.16;

function causticsMaterial(still: boolean): THREE.MeshBasicNodeMaterial {
  const pace = uniform(still ? 0 : 0.5);
  const p = positionWorld.xz;
  const w = pace.mul(time);
  const a = sin(p.x.mul(1.7).add(sin(p.y.mul(1.1).add(w)).mul(2.2)));
  const b = sin(p.y.mul(1.9).add(sin(p.x.mul(0.8).sub(w)).mul(1.8)));
  // A line where a wave crosses zero: two families of them make the net.
  const line = (s: typeof a) => float(1).sub(smoothstep(0, LINE, abs(s)));
  const net = max(line(a), line(b));
  // Broad patches, some 12 u across, drifting slower still: between them the floor is plain.
  const patch = sin(p.x.mul(0.27).add(w.mul(0.35))).mul(sin(p.y.mul(0.23).sub(w.mul(0.25))));
  // Lines broken into glints that come and go along them, never long unbroken wires.
  const glint = smoothstep(-0.2, 0.8, sin(p.x.mul(0.9).add(p.y.mul(0.7)).add(w.mul(1.6))));
  const band = net.mul(glint).mul(smoothstep(0.05, 0.7, patch));
  const m = new THREE.MeshBasicNodeMaterial({
    transparent: true,
    depthWrite: false,
    fog: false,
    blending: THREE.AdditiveBlending,
  });
  m.color = new THREE.Color(SCENE.surface);
  m.opacityNode = band.mul(still ? 0.07 : 0.14);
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
