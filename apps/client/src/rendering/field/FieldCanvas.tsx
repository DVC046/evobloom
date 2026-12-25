// The development field (`/?field`, `/?field=<size class>`): field.ts drawn with the game's own canvas,
// materials, light and follow camera, round a stand-in creature that swims a circle.
import { useFrame } from '@react-three/fiber';
import { useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three/webgpu';
import { GameCanvas } from '../../game/GameCanvas';
import { useReducedMotion } from '../../settings/motion';
import { CameraRig } from '../camera/CameraRig';
import type { Focus, Followed } from '../camera/view';
import { useMaterials } from '../materials/library';
import { SCENE } from '../palette';
import { type Lamp, Lights } from '../scene/Lights';
import { FieldEffects, wantsEffects } from './FieldEffects';
import { type Batch, batches, FIELD, fieldSize, swim } from './field';

function Things({ batch }: { batch: Batch }) {
  const { slots } = useMaterials();
  const mesh = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => {
    const m = mesh.current;
    if (!m) return;
    const o = new THREE.Object3D();
    batch.things.forEach((t, i) => {
      o.position.set(t.x, t.y, t.z);
      o.rotation.y = t.turn;
      o.scale.setScalar(t.size);
      o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
    });
    m.instanceMatrix.needsUpdate = true;
    m.computeBoundingSphere();
  }, [batch]);
  return (
    <instancedMesh
      ref={mesh}
      args={[undefined, undefined, batch.things.length]}
      material={slots[batch.slot]}
      castShadow
      receiveShadow
    >
      {batch.shape === 'box' ? <boxGeometry /> : <icosahedronGeometry args={[0.5, 2]} />}
    </instancedMesh>
  );
}

/** Swims the circle and writes where it is into `at` and its core's light into `lamp`. */
function Follower({ at, lamp, still }: { at: Followed; lamp: Lamp; still: boolean }) {
  const { slots, glow } = useMaterials();
  const body = useRef<THREE.Group>(null);
  const time = useRef(0);
  useFrame((_, dt) => {
    if (!still) time.current += dt;
    Object.assign(at, swim(time.current));
    if (still) at.vx = at.vz = 0;
    body.current?.position.set(at.x, 0.5, at.z);
    lamp.x = at.x;
    lamp.z = at.z;
    // The warning light swells and fades, as an organism's will.
    glow.glow_danger.value = still ? 1 : 0.5 - 0.5 * Math.cos(time.current * 2);
  });
  return (
    <group ref={body}>
      <mesh material={slots.membrane} castShadow>
        <icosahedronGeometry args={[0.5, 2]} />
      </mesh>
      <mesh material={slots.core}>
        <icosahedronGeometry args={[0.18, 1]} />
      </mesh>
    </group>
  );
}

function Scene() {
  const { slots } = useMaterials();
  const list = useMemo(batches, []);
  const still = useReducedMotion();
  const size = useMemo(() => fieldSize(location.search), []);
  const focus = useMemo<Focus>(() => ({ x: 0, z: 0, reach: 0 }), []);
  const at = useMemo<Followed>(() => swim(0), []);
  const lamps = useMemo<Lamp[]>(
    () => [{ x: 0, y: 0.8, z: 0, color: SCENE.energy, intensity: 4, distance: 3.5 }],
    [],
  );
  return (
    <>
      <color attach="background" args={[SCENE.water]} />
      <fog attach="fog" args={[SCENE.water, 1, 200]} />
      <Follower at={at} lamp={lamps[0] as Lamp} still={still} />
      {wantsEffects(location.search) ? <FieldEffects at={at} still={still} /> : null}
      <CameraRig target={() => at} sizeClass={() => size} focus={focus} still={still} />
      <Lights focus={focus} lamps={lamps} />
      <mesh position={[0, -0.25, 0]} material={slots.silt} receiveShadow>
        <boxGeometry args={[FIELD * 2 + 2, 0.5, FIELD * 2 + 2]} />
      </mesh>
      {list.map((b) => (
        <Things key={`${b.slot}-${b.shape}`} batch={b} />
      ))}
    </>
  );
}

export default function FieldCanvas() {
  return (
    <div className="eb-stage">
      <GameCanvas>
        <Scene />
      </GameCanvas>
    </div>
  );
}
