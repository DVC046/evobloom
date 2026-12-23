// The player's creature on screen: its body's model, posed by the feel. It reads the session's view by
// reference and carries the core's lamp with it.
import { PLAYER } from '@eb/game-core';
import { useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import * as THREE from 'three/webgpu';
import { bodyHears, bodyStep, createBody } from '../../rendering/effects/body';
import type { Lamp } from '../../rendering/scene/Lights';
import type { Session } from '../session';
import { createFeel, feelStep, type Seen, type Shape, shapeOf, startAct, yawOf } from './feel';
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
  const hit = useRef<THREE.Group>(null);
  const turned = useRef<THREE.Group>(null);
  const soft = useRef<THREE.Group>(null);
  const { feel, seen, shape, body } = useMemo(() => {
    const { facing } = session.view;
    const seen: Seen = { vx: 0, vy: 0, facing, topSpeed: 1, died: false };
    const shape: Shape = { across: 1, up: 1, along: 1 };
    return { feel: createFeel(facing), seen, shape, body: createBody(session.world.creature.radius) };
  }, [session]);
  const { own, flash } = useMemo(
    () => ({ own: model.skin.color.clone(), flash: new THREE.Color() }),
    [model],
  );

  useFrame((_, dt) => {
    if (!place.current || !hit.current || !turned.current || !soft.current) return;
    const { x, y, vx, vy, facing } = session.view;
    const { radius, speed } = session.world.creature;
    for (const e of session.heard) {
      bodyHears(body, e, session.world);
      if (e.type === 'fed' || (e.type === 'eaten' && e.by === PLAYER)) startAct(feel, 'feed');
      else if (e.type === 'damaged' && e.who === PLAYER) startAct(feel, 'hurt');
      else if (e.type === 'mutated') startAct(feel, 'evolve');
    }
    seen.vx = vx;
    seen.vy = vy;
    seen.facing = facing;
    seen.topSpeed = speed;
    seen.died = session.world.ended === 'died';
    if (!session.paused) {
      feelStep(feel, seen, dt, still);
      bodyStep(body, radius, dt, still);
    }
    model.pose(feel);
    shapeOf(feel, shape);

    place.current.position.set(x, 0, y);
    place.current.scale.setScalar(body.radius / model.radius);
    // A hit flattens it along its own direction, whichever way it looks.
    const away = yawOf(body.angle);
    hit.current.rotation.y = away;
    hit.current.scale.set(1 + body.squash / 2, 1 + body.squash / 2, 1 - body.squash);
    turned.current.rotation.y = yawOf(feel.heading) - away;
    model.skin.color.lerpColors(own, flash.set(body.flash), body.shine);
    // It leans and stretches from where it touches the silt.
    soft.current.rotation.z = feel.lean.at;
    soft.current.scale.set(shape.across, shape.up, shape.along);
    lamp.x = x;
    // Inside the body even at its flattest: above the skin it would burn a hard patch on it.
    lamp.y = body.radius * LAMP_HEIGHT;
    lamp.z = y;
  });
  return (
    <group ref={place}>
      <group ref={hit}>
        <group ref={turned}>
          <group ref={soft}>
            <primitive object={model.root} />
          </group>
        </group>
      </group>
    </group>
  );
}
