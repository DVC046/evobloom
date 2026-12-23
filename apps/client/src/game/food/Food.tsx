// The pool's food on screen: one herd per resource, one instance per spot, read from the world's arrays once
// a frame. A bite shakes it and takes its share of the fronds; eaten food without fronds is gone until it
// grows back.
import { useFrame } from '@react-three/fiber';
import { useMemo } from 'react';
import * as THREE from 'three/webgpu';
import type { Life } from '../organisms/life';
import { Meshes, phaseOf } from '../organisms/Organisms';
import { foodSeen, foodShown, nodesGone, restShown } from '../organisms/states';
import type { Session } from '../session';

/** Each spot turned its own way: the golden angle per spot. */
const TURN = 2.399963;

export function FoodSpots({ session, life, still }: { session: Session; life: Life; still: boolean }) {
  const frame = useMemo(() => {
    const { food } = session.world;
    return {
      seconds: 0,
      /** Bites left as last drawn, and when each spot was last bitten (scene seconds). */
      left: food.left.slice(),
      bitten: new Float64Array(food.count).fill(Number.NEGATIVE_INFINITY),
      shown: restShown(),
      place: new THREE.Object3D(),
    };
  }, [session]);
  useFrame((_, dt) => {
    if (!session.paused) frame.seconds += dt;
    const { food } = session.world;
    const { seconds, left, bitten, shown, place } = frame;
    for (let i = 0; i < food.count; i++) {
      const kind = food.kinds[i];
      const herd = kind && life.food.get(kind.id);
      if (!kind || !herd) continue;
      const now = food.left[i] as number;
      if (now < (left[i] as number)) bitten[i] = seconds;
      left[i] = now;
      if (!foodSeen(food, i, herd.nodes)) continue;
      const phase = phaseOf(i);
      foodShown(herd.clips, seconds - (bitten[i] as number), seconds, phase, still, shown);
      place.position.set(food.x[i] as number, 0, food.y[i] as number);
      place.rotation.set(0, i * TURN, 0);
      place.scale.setScalar(kind.radius / herd.radius);
      place.updateMatrix();
      herd.add(place.matrix, shown, still ? 0 : seconds + phase * 10, nodesGone(food, i, herd.nodes));
    }
    for (const herd of life.food.values()) herd.finish();
  });
  return <Meshes herds={[...life.food.values()]} />;
}
