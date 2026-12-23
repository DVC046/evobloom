// The reaches and homes over the pool, one draw call, seen through everything. Mounted after what steps the session.
import { mostAlive } from '@eb/game-core';
import { useFrame } from '@react-three/fiber';
import { useEffect, useRef } from 'react';
import * as THREE from 'three/webgpu';
import type { Session } from '../game/session';
import { drawLife, Lines } from './lines';
import { useDevView } from './view';

/** Just over the floor (u). */
const HEIGHT = 0.05;

function drawing(organisms: number) {
  const lines = new Lines(organisms);
  const ends = lines.colors.length;
  const places = new THREE.BufferAttribute(new Float32Array(ends * 3), 3).setUsage(THREE.DynamicDrawUsage);
  const colors = new THREE.BufferAttribute(new Float32Array(ends * 3), 3).setUsage(THREE.DynamicDrawUsage);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', places);
  geometry.setAttribute('color', colors);
  const material = new THREE.LineBasicNodeMaterial({ vertexColors: true, depthTest: false, fog: false });
  material.transparent = true;
  const mesh = new THREE.LineSegments(geometry, material);
  mesh.frustumCulled = false;
  mesh.renderOrder = 2;
  const color = new THREE.Color();
  return {
    mesh,
    draw(session: Session) {
      const show = useDevView.getState();
      drawLife(lines, session.world, (who, out) => session.organismAt(who, out), show);
      mesh.visible = lines.count > 0;
      if (!mesh.visible) return;
      for (let i = 0; i < lines.count; i++) {
        places.setXYZ(i, lines.places[i * 2] as number, HEIGHT, lines.places[i * 2 + 1] as number);
        color.setHex(lines.colors[i] as number);
        colors.setXYZ(i, color.r, color.g, color.b);
      }
      geometry.setDrawRange(0, lines.count);
      places.needsUpdate = true;
      colors.needsUpdate = true;
    },
    dispose() {
      mesh.removeFromParent();
      geometry.dispose();
      material.dispose();
    },
  };
}

export default function DevLines({ session }: { session: Session }) {
  const group = useRef<THREE.Group>(null);
  const drawn = useRef<ReturnType<typeof drawing>>(null);
  // Made where it is freed, as the effects are.
  useEffect(() => {
    const made = drawing([...mostAlive(session.world).values()].reduce((sum, most) => sum + most, 0));
    made.mesh.visible = false;
    group.current?.add(made.mesh);
    drawn.current = made;
    return () => {
      drawn.current = null;
      made.dispose();
    };
  }, [session]);
  useFrame(() => drawn.current?.draw(session));
  return <group ref={group} />;
}
