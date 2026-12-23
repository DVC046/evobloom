// The pool drawn from its layout with the kit: one instanced mesh per look and slot, whatever the map's size.
import { useFrame } from '@react-three/fiber';
import { useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three/webgpu';
import { useMaterials } from '../materials/library';
import type { KitAsset, Piece, PoolKit } from './kit';
import { byLook, type Placed, type PoolLayout, type Slab } from './layout';

const o = new THREE.Object3D();
/** The plain rock's top: under the blocks' tops, so the rim still reads as rocks. */
const SLAB_TOP = 0.8;

function setPlaces(mesh: THREE.InstancedMesh, places: readonly Placed[], lean?: (p: Placed) => number) {
  o.scale.setScalar(1);
  places.forEach((p, i) => {
    o.position.set(p.x, 0, p.z);
    o.rotation.set(0, p.turn, lean?.(p) ?? 0);
    o.updateMatrix();
    mesh.setMatrixAt(i, o.matrix);
  });
  mesh.instanceMatrix.needsUpdate = true;
}

interface BatchProps {
  piece: Piece;
  places: readonly Placed[];
  /** Flat ground takes shadows and throws none. */
  flat?: boolean;
  /** Radians each piece leans at a time in seconds; without it the batch never moves. */
  lean?: (p: Placed, seconds: number) => number;
}

function Batch({ piece, places, flat = false, lean }: BatchProps) {
  const { slots } = useMaterials();
  const mesh = useRef<THREE.InstancedMesh>(null);
  const time = useRef(0);
  useLayoutEffect(() => {
    if (!mesh.current) return;
    setPlaces(mesh.current, places);
    mesh.current.computeBoundingSphere();
  }, [places]);
  useFrame((_, dt) => {
    if (!lean || !mesh.current) return;
    time.current += dt;
    setPlaces(mesh.current, places, (p) => lean(p, time.current));
  });
  return (
    <instancedMesh
      ref={mesh}
      args={[piece.geometry, undefined, places.length]}
      material={slots[piece.slot]}
      castShadow={!flat}
      receiveShadow
    />
  );
}

function Batches({
  asset,
  places,
  ...rest
}: { asset: KitAsset; places: Placed[] } & Omit<BatchProps, 'piece' | 'places'>) {
  const parts = useMemo(() => byLook(places, asset.looks.length), [places, asset]);
  return asset.looks.flatMap((pieces, look) => {
    const some = parts[look];
    if (!some?.length) return [];
    return pieces.map((piece) => <Batch key={piece.geometry.uuid} piece={piece} places={some} {...rest} />);
  });
}

function Slabs({ slabs }: { slabs: readonly Slab[] }) {
  const { slots } = useMaterials();
  const mesh = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => {
    if (!mesh.current) return;
    o.rotation.set(0, 0, 0);
    slabs.forEach((s, i) => {
      o.position.set(s.x, SLAB_TOP / 2, s.z);
      o.scale.set(s.width, SLAB_TOP, s.depth);
      o.updateMatrix();
      mesh.current?.setMatrixAt(i, o.matrix);
    });
    mesh.current.instanceMatrix.needsUpdate = true;
    mesh.current.computeBoundingSphere();
  }, [slabs]);
  return (
    <instancedMesh ref={mesh} args={[undefined, undefined, slabs.length]} material={slots.rock_dark}>
      <boxGeometry />
    </instancedMesh>
  );
}

export function Pool({ kit, layout, still }: { kit: PoolKit; layout: PoolLayout; still: boolean }) {
  const sway = useMemo(() => {
    const motion = kit.frond.entry.motion.stem;
    if (still || !motion) return undefined;
    // Each frond at its own moment of the sway.
    return (p: Placed, seconds: number) =>
      motion.amount * Math.sin(2 * Math.PI * (seconds / motion.period + p.look));
  }, [kit, still]);
  return (
    <>
      <Batches asset={kit.silt} places={layout.silt} flat />
      <Batches asset={kit.rock} places={layout.rock} />
      <Batches asset={kit.frond} places={layout.fronds} lean={sway} />
      <Slabs slabs={layout.slabs} />
    </>
  );
}
