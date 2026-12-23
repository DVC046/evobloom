// The title's scene: a little pool with the Primitive Blob, drawn from primitives on the game's canvas
// with its materials and light. It is not an asset: the kit's blob and pool pieces replace it (card
// M4.C4, the favourite creature on the main screen).
import { useFrame, useThree } from '@react-three/fiber';
import { useLayoutEffect, useMemo, useRef } from 'react';
import type * as THREE from 'three/webgpu';
import { type Layout, useScreen } from '../../app/screen-class';
import { GameCanvas } from '../../game/GameCanvas';
import { distanceOf, type Focus, TOWARD_CAMERA } from '../camera/view';
import { useMaterials } from '../materials/library';
import { SCENE } from '../palette';
import { type Lamp, Lights } from '../scene/Lights';
import { fronds, type Mote, motes, POOL, type Rock, rocks } from './layout';

/** The light looks at the pool's centre and its shadows cover it. */
const FOCUS: Focus = { x: 0, z: 0, reach: 6 };
/** The creature's core lights the silt round it. */
const LAMPS: Lamp[] = [{ x: 0, y: 0.4, z: 0, color: SCENE.energy, intensity: 4, distance: 3 }];
/** The pool's size as the camera sees it, in u. */
const EXTENT = { width: 9.6, height: 7 };

/** Where the pool stands: its centre's shift from the window's, and the share of the window it has. */
const FRAMING: Record<Layout, { x: number; y: number; width: number; height: number }> = {
  column: { x: 0, y: 0, width: 1, height: 0.6 },
  wide: { x: 0, y: 0, width: 0.92, height: 0.62 },
  docked: { x: 0.2, y: 0, width: 0.58, height: 0.92 },
  sideways: { x: 0.24, y: 0, width: 0.52, height: 1 },
};

function Framing() {
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const size = useThree((s) => s.size);
  const invalidate = useThree((s) => s.invalidate);
  const layout = useScreen((s) => s.layout);
  useLayoutEffect(() => {
    const f = FRAMING[layout];
    const aspect = size.width / size.height;
    const span = Math.max(EXTENT.height / f.height, EXTENT.width / (aspect * f.width));
    const { x, y, z } = TOWARD_CAMERA;
    camera.position.set(x, y, z).multiplyScalar(distanceOf(span, 1));
    camera.lookAt(0, 0, 0);
    camera.setViewOffset(
      size.width,
      size.height,
      -f.x * size.width,
      -f.y * size.height,
      size.width,
      size.height,
    );
    camera.updateProjectionMatrix();
    invalidate();
  }, [camera, size, layout, invalidate]);
  return null;
}

function Rocks({ list }: { list: Rock[] }) {
  const { slots } = useMaterials();
  return list.map((r) => (
    <mesh
      key={`${r.x},${r.z}`}
      position={[r.x, r.size * 0.35, r.z]}
      rotation={[0, r.turn, 0]}
      scale={[r.size, r.size * 0.8, r.size]}
      material={slots.rock}
      castShadow
      receiveShadow
    >
      <dodecahedronGeometry args={[1, 0]} />
    </mesh>
  ));
}

function Fronds({ list }: { list: Rock[] }) {
  const { slots } = useMaterials();
  return list.map((f) => (
    <mesh
      key={`${f.x},${f.z}`}
      position={[f.x, f.size / 2, f.z]}
      rotation={[0.12, f.turn, 0.08]}
      material={slots.algae}
      castShadow
    >
      <coneGeometry args={[0.12, f.size, 5]} />
    </mesh>
  ));
}

function Motes({ list, still }: { list: Mote[]; still: boolean }) {
  const { slots } = useMaterials();
  const group = useRef<THREE.Group>(null);
  const time = useRef(0);
  useFrame((_, dt) => {
    if (still || !group.current) return;
    time.current += dt;
    group.current.children.forEach((child, i) => {
      const m = list[i] as Mote;
      child.position.y = m.y + Math.sin(time.current * 0.8 + m.phase) * 0.12;
    });
  });
  return (
    <group ref={group}>
      {list.map((m) => (
        <mesh key={`${m.x},${m.z}`} position={[m.x, m.y, m.z]} material={slots.glow_bio}>
          <icosahedronGeometry args={[0.06, 0]} />
        </mesh>
      ))}
    </group>
  );
}

/** The Primitive Blob: a translucent membrane round a glowing core, two eyes; it bobs and breathes. */
function Blob({ still }: { still: boolean }) {
  const { slots } = useMaterials();
  const body = useRef<THREE.Group>(null);
  const time = useRef(0);
  useFrame((_, dt) => {
    if (still || !body.current) return;
    time.current += dt;
    const t = time.current;
    // Squash and stretch: the volume stays, the shape breathes.
    const breathe = 1 + Math.sin(t * 2.2) * 0.06;
    body.current.scale.set(1 / Math.sqrt(breathe), breathe, 1 / Math.sqrt(breathe));
    body.current.position.y = 0.75 + Math.sin(t * 1.1) * 0.08;
    body.current.rotation.y = Math.sin(t * 0.4) * 0.5;
  });
  return (
    <group ref={body} position={[0, 0.75, 0]}>
      <mesh material={slots.membrane} castShadow>
        <icosahedronGeometry args={[0.7, 1]} />
      </mesh>
      <mesh material={slots.core}>
        <icosahedronGeometry args={[0.26, 0]} />
      </mesh>
      {[-0.2, 0.2].map((x) => (
        <mesh key={x} position={[x, 0.2, 0.58]} material={slots.eye_dark}>
          <icosahedronGeometry args={[0.1, 0]} />
        </mesh>
      ))}
    </group>
  );
}

function Pool({ still }: { still: boolean }) {
  const { slots } = useMaterials();
  const rockList = useMemo(rocks, []);
  const frondList = useMemo(fronds, []);
  const moteList = useMemo(motes, []);
  return (
    <group position={[0, -0.4, 0]}>
      <mesh position={[0, -0.3, 0]} material={slots.silt} receiveShadow>
        <cylinderGeometry args={[POOL, POOL + 0.3, 0.6, 24]} />
      </mesh>
      <Rocks list={rockList} />
      <Fronds list={frondList} />
      <Motes list={moteList} still={still} />
      <Blob still={still} />
    </group>
  );
}

export default function TitleCanvas() {
  const still = useMemo(() => matchMedia('(prefers-reduced-motion: reduce)').matches, []);
  return (
    // The blob breathes: frames are wanted. A still scene draws only when something changes.
    <GameCanvas onDemand={still}>
      <Framing />
      <Lights focus={FOCUS} lamps={LAMPS} />
      <Pool still={still} />
    </GameCanvas>
  );
}
