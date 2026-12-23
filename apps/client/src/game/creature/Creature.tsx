// The player's creature on screen: its body's model, posed by the feel. It reads the session's view by
// reference and carries the core's lamp with it.
import { useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import type * as THREE from 'three/webgpu';
import type { Lamp } from '../../rendering/scene/Lights';
import type { Session } from '../session';
import { createFeel, feelStep, type Seen, type Shape, shapeOf, yawOf } from './feel';
import type { CreatureModel } from './model';

/** The core's lamp above the silt, in radii. */
const LAMP_HEIGHT = 1.2;

interface Props {
  session: Session;
  model: CreatureModel;
  lamp: Lamp;
  /** Reduced motion. */
  still: boolean;
}

export function Creature({ session, model, lamp, still }: Props) {
  const place = useRef<THREE.Group>(null);
  const soft = useRef<THREE.Group>(null);
  const { feel, seen, shape } = useMemo(() => {
    const { facing } = session.view;
    const seen: Seen = { vx: 0, vy: 0, facing, topSpeed: 1, died: false };
    const shape: Shape = { across: 1, up: 1, along: 1 };
    return { feel: createFeel(facing), seen, shape };
  }, [session]);

  useFrame((_, dt) => {
    if (!place.current || !soft.current) return;
    const { x, y, vx, vy, facing } = session.view;
    const { radius, speed } = session.world.creature;
    seen.vx = vx;
    seen.vy = vy;
    seen.facing = facing;
    seen.topSpeed = speed;
    seen.died = session.world.ended === 'died';
    if (!session.paused) feelStep(feel, seen, dt, still);
    model.pose(feel);
    shapeOf(feel, shape);

    place.current.position.set(x, 0, y);
    place.current.rotation.y = yawOf(feel.heading);
    place.current.scale.setScalar(radius / model.radius);
    // It leans and stretches from where it touches the silt.
    soft.current.rotation.z = feel.lean.at;
    soft.current.scale.set(shape.across, shape.up, shape.along);
    lamp.x = x;
    // Inside the body even at its flattest: above the skin it would burn a hard patch on it.
    lamp.y = radius * LAMP_HEIGHT;
    lamp.z = y;
  });
  return (
    <group ref={place}>
      <group ref={soft}>
        <primitive object={model.root} />
      </group>
    </group>
  );
}
