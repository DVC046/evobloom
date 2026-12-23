// The Genesis Node on the map's goal: its clips follow the objective. Dormant until its last step comes up,
// opening as the creature holds in its light (closing again, eased, when it leaves), awake once the run is won.
import { useFrame } from '@react-three/fiber';
import { useMemo } from 'react';
import * as THREE from 'three/webgpu';
import type { Session } from '../session';
import type { Life } from './life';
import { Meshes } from './Organisms';
import { nodeShown, restShown, wakingOf } from './states';

/** How fast the shown waking follows the objective's, per second. */
const EASE = 5;

export function GenesisNode({ session, life, still }: { session: Session; life: Life; still: boolean }) {
  const frame = useMemo(() => {
    const { goal } = session.world.map;
    const place = new THREE.Object3D();
    place.position.set(goal.x + 0.5, 0, goal.y + 0.5);
    place.updateMatrix();
    return { seconds: 0, waking: 0, shown: restShown(), place };
  }, [session]);
  useFrame(({ camera }, dt) => {
    const { world, paused, view } = session;
    if (!paused) frame.seconds += dt;
    const target = wakingOf(world);
    frame.waking = still ? target : frame.waking + (target - frame.waking) * (1 - Math.exp(-EASE * dt));
    const won = world.ended === 'goal';
    nodeShown(frame.waking, won, frame.seconds, still, frame.shown);
    life.node.add(frame.place.matrix, frame.shown, frame.seconds);
    life.node.finish();
    // Mounted after the camera's rig: where it stands in this frame.
    life.cutaway.look(view.x, view.y, world.creature.radius, camera.position);
  });
  return <Meshes herds={[life.node]} />;
}
