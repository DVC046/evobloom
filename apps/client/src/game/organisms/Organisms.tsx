// The organisms on screen: each kind one herd, each organism one instance, read from the world by reference
// once a frame. Places lie between the last two steps like the creature's; the dead dissolve, then go.
import { PLAYER } from '@eb/game-core';
import { useFrame } from '@react-three/fiber';
import { useMemo } from 'react';
import * as THREE from 'three/webgpu';
import { yawOf } from '../creature/feel';
import type { Session } from '../session';
import { flashOf } from './flash';
import type { Life } from './life';
import { dissolveShown, dwellerShown, restShown } from './states';

/** Spreads the instances' loops apart: the golden ratio's share per `who`. */
export const phaseOf = (index: number): number => (index * 0.618034) % 1;

/** Every herd's meshes, for a scene to mount. An array: a render may run twice (strict mode), an iterator once. */
export function Meshes({ herds }: { herds: readonly { meshes: readonly THREE.Object3D[] }[] }) {
  return herds.flatMap(({ meshes }) => meshes.map((m) => <primitive key={m.uuid} object={m} />));
}

export function Organisms({ session, life, still }: { session: Session; life: Life; still: boolean }) {
  const frame = useMemo(
    () => ({
      world: session.world,
      seconds: 0,
      /** When each organism was first seen dead, in the scene's seconds; none while it lives. */
      died: new Map<number, number>(),
      /** When each was last hurt, in the scene's seconds; none before its first hit. */
      hurt: new Map<number, number>(),
      shown: restShown(),
      at: { x: 0, y: 0, facing: 0 },
      place: new THREE.Object3D(),
    }),
    [session],
  );
  useFrame((_, dt) => {
    frame.seconds += dt * session.pace;
    const { world, seconds, died, hurt, shown, at, place } = frame;
    for (const e of session.heard) if (e.type === 'damaged' && e.who !== PLAYER) hurt.set(e.who, seconds);
    for (const d of world.organisms) {
      const herd = life.organisms.get(d.id);
      if (!herd) continue;
      const phase = phaseOf(d.who);
      if (d.health > 0) {
        dwellerShown(d, world.step, herd.clips, seconds, phase, still, shown);
      } else {
        const since = died.get(d.who) ?? seconds;
        died.set(d.who, since);
        if (!dissolveShown(herd.clips, seconds - since, shown)) continue;
      }
      session.organismAt(d.who, at);
      place.position.set(at.x, 0, at.y);
      place.rotation.set(0, yawOf(at.facing), 0);
      place.scale.setScalar(d.radius / herd.radius);
      place.updateMatrix();
      herd.add(
        place.matrix,
        shown,
        still ? 0 : seconds + phase * 10,
        0,
        flashOf(seconds - (hurt.get(d.who) ?? Number.NaN)),
      );
    }
    for (const herd of life.organisms.values()) herd.finish();
  });
  return <Meshes herds={[...life.organisms.values()]} />;
}
