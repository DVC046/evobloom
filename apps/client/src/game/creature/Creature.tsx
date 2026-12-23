// The player's creature on screen: a sphere with a core until the Blob's model takes its place (M0.C4).
// It reads the session's view by reference and carries the core's lamp with it.
import { useFrame } from '@react-three/fiber';
import { useRef } from 'react';
import type * as THREE from 'three/webgpu';
import { useMaterials } from '../../rendering/materials/library';
import type { Lamp } from '../../rendering/scene/Lights';
import type { Session } from '../session';

export function Creature({ session, lamp }: { session: Session; lamp: Lamp }) {
  const { slots } = useMaterials();
  const body = useRef<THREE.Group>(null);
  useFrame(() => {
    const { x, y } = session.view;
    const { radius } = session.world.creature;
    body.current?.position.set(x, radius, y);
    body.current?.scale.setScalar(radius);
    lamp.x = x;
    lamp.y = radius * 1.6;
    lamp.z = y;
  });
  return (
    <group ref={body}>
      <mesh material={slots.membrane} castShadow>
        <icosahedronGeometry args={[1, 3]} />
      </mesh>
      <mesh material={slots.core}>
        <icosahedronGeometry args={[0.36, 1]} />
      </mesh>
    </group>
  );
}
