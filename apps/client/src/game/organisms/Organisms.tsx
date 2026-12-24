// The organisms on screen: each kind one herd, each organism one instance, read from the world by reference
// once a frame. Places lie between the last two steps like the creature's; the dead dissolve (or shrink away),
// then go; a cell divides by drawing its new half out of itself; what is out of view is neither posed nor drawn.
import { PLAYER } from '@eb/game-core';
import { useFrame } from '@react-three/fiber';
import { useMemo } from 'react';
import * as THREE from 'three/webgpu';
import { yawOf } from '../creature/feel';
import type { Session } from '../session';
import { flashOf } from './flash';
import type { Life } from './life';
import { DIVIDE_SECONDS, deadShown, divideShown, dwellerShown, restShown } from './states';
import { createView } from './view';

/** Spreads the instances' loops apart: the golden ratio's share per `who`. */
export const phaseOf = (index: number): number => (index * 0.618034) % 1;

/** Every herd's meshes, for a scene to mount. An array: a render may run twice (strict mode), an iterator once. */
export function Meshes({ herds }: { herds: readonly { meshes: readonly THREE.Object3D[] }[] }) {
  return herds.flatMap(({ meshes }) => meshes.map((m) => <primitive key={m.uuid} object={m} />));
}

/** A division seen: when, in the scene's seconds, and the way to the new half (radians, as the world's angles). */
interface Split {
  since: number;
  angle: number;
}

export function Organisms({ session, life, still }: { session: Session; life: Life; still: boolean }) {
  const frame = useMemo(
    () => ({
      world: session.world,
      seconds: 0,
      /** When each organism was first seen dead, in the scene's seconds; none while it lives. */
      died: new Map<number, number>(),
      /** When each was last hurt or stunned, in the scene's seconds; none before the first. */
      hurt: new Map<number, number>(),
      /** The end of each one's last stun seen: a later one is a new stun. */
      stuns: new Map<number, number>(),
      /** By the `who` that divided; and when each new half was born, hidden while the other draws it out. */
      splits: new Map<number, Split>(),
      born: new Map<number, number>(),
      shown: restShown(),
      at: { x: 0, y: 0, facing: 0 },
      place: new THREE.Object3D(),
      view: createView(),
    }),
    [session],
  );
  useFrame(({ camera }, dt) => {
    frame.seconds += dt * session.pace;
    const { world, seconds, died, hurt, stuns, splits, born, shown, at, place, view } = frame;
    view.update(camera);
    for (const e of session.heard) {
      if (e.type === 'damaged' && e.who !== PLAYER) hurt.set(e.who, seconds);
      if (e.type === 'divided') {
        const from = world.organisms[e.from];
        splits.set(e.from, { since: seconds, angle: from ? Math.atan2(e.y - from.y, e.x - from.x) : 0 });
        born.set(e.who, seconds);
      }
    }
    for (const d of world.organisms) {
      const herd = life.organisms.get(d.id);
      if (!herd) continue;
      let size = 1;
      if (d.health > 0) {
        // Stunned and not hurt, it flashes all the same: the pulse touched it.
        if (d.stunnedUntil > (stuns.get(d.who) ?? 0)) {
          stuns.set(d.who, d.stunnedUntil);
          hurt.set(d.who, seconds);
        }
        const bornAt = born.get(d.who);
        if (bornAt !== undefined && herd.clips.includes('divide') && seconds - bornAt < DIVIDE_SECONDS)
          continue;
      } else {
        const since = died.get(d.who) ?? seconds;
        died.set(d.who, since);
        size = deadShown(herd.clips, seconds - since, shown);
        if (size <= 0) continue;
      }
      session.organismAt(d.who, at);
      if (!view.sees(at.x, at.y, d.radius)) continue;
      let yaw = yawOf(at.facing);
      if (d.health > 0) {
        const split = splits.get(d.who);
        // Its `divide` draws the half out along +X: turned to where the half is.
        if (split && divideShown(herd.clips, seconds - split.since, shown)) yaw = -split.angle;
        else {
          if (split) splits.delete(d.who);
          dwellerShown(d, world.step, herd.clips, seconds, phaseOf(d.who), still, shown);
        }
      }
      place.position.set(at.x, 0, at.y);
      place.rotation.set(0, yaw, 0);
      place.scale.setScalar((d.radius / herd.radius) * size);
      place.updateMatrix();
      herd.add(
        place.matrix,
        shown,
        still ? 0 : seconds + phaseOf(d.who) * 10,
        0,
        flashOf(seconds - (hurt.get(d.who) ?? Number.NaN)),
      );
    }
    for (const herd of life.organisms.values()) herd.finish();
  });
  return <Meshes herds={[...life.organisms.values()]} />;
}
