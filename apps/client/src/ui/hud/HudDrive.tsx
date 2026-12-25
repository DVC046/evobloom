// Inside the canvas: feeds the HUD from the world, and tells through the camera where a place is drawn.
// Mounted after the camera's rig, so it sees this frame's view.
import { useFrame, useThree } from '@react-three/fiber';
import { useMemo } from 'react';
import * as THREE from 'three/webgpu';
import type { Session } from '../../game/session';
import type { HudFeed } from './feed';
import { Finds } from './find';
import { hudOf, type Sight } from './projection';

export function HudDrive({ session, feed }: { session: Session; feed: HudFeed }) {
  const get = useThree((s) => s.get);
  const { read, finds } = useMemo(() => {
    const finds = new Finds();
    const at = new THREE.Vector3();
    const sight = (): Sight | null => {
      const { edge } = feed;
      if (!edge) return null;
      const { camera, size } = get();
      camera.updateMatrixWorld();
      return {
        edge,
        window: {
          left: size.left,
          top: size.top,
          right: size.left + size.width,
          bottom: size.top + size.height,
        },
        place(x, y, height) {
          at.set(x, height, y).project(camera);
          // What lies behind the camera comes out mirrored.
          const side = at.z > 1 ? -1 : 1;
          return {
            x: size.left + ((side * at.x + 1) / 2) * size.width,
            y: size.top + ((1 - side * at.y) / 2) * size.height,
          };
        },
      };
    };
    return { read: () => hudOf(session.world, sight(), finds.now, session.lesson?.lights), finds };
  }, [get, session, feed]);
  useFrame((_, dt) => {
    finds.tick(dt * session.pace, session.heard, session.world);
    feed.tick(dt, read);
  });
  return null;
}
