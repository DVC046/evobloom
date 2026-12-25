// The pool drawn from its layout with the kit: one instanced mesh per look and slot, filled with the pieces round
// the view, so neither draw calls nor triangles grow with the map.
import { useFrame } from '@react-three/fiber';
import { useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three/webgpu';
import type { Focus } from '../camera/view';
import { useMaterials } from '../materials/library';
import type { KitAsset, Piece, PoolKit } from './kit';
import { byLook, type Patch, type Placed, type PoolLayout, patchFor, type Slab, within } from './layout';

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
  mesh.count = places.length;
  mesh.instanceMatrix.needsUpdate = true;
}

interface BatchProps {
  /** Its asset, look and slot: what `window.__game.perf.draws()` calls it. */
  name: string;
  piece: Piece;
  places: readonly Placed[];
  focus: Focus;
  /** Flat ground takes shadows and throws none. */
  flat?: boolean;
  /** Radians each piece leans at a time in seconds; without it the batch never moves. */
  lean?: (p: Placed, seconds: number) => number;
}

function Batch({ name, piece, places, focus, flat = false, lean }: BatchProps) {
  const { slots } = useMaterials();
  const mesh = useRef<THREE.InstancedMesh>(null);
  const time = useRef(0);
  const drawn = useRef<{ of: readonly Placed[]; patch: Patch; places: Placed[] } | null>(null);
  // After the camera, which is mounted before the pool and moves the focus.
  useFrame((_, dt) => {
    if (!mesh.current) return;
    time.current += dt;
    const had = drawn.current?.of === places ? drawn.current : null;
    const patch = patchFor(had?.patch ?? null, focus);
    const now = had?.patch === patch ? had : { of: places, patch, places: within(places, patch) };
    drawn.current = now;
    if (lean) setPlaces(mesh.current, now.places, (p) => lean(p, time.current));
    else if (now !== had) setPlaces(mesh.current, now.places);
  });
  return (
    <instancedMesh
      ref={mesh}
      name={name}
      args={[piece.geometry, undefined, places.length]}
      material={slots[piece.slot]}
      castShadow={!flat}
      receiveShadow
      // What it holds is round the view already; a sphere round it would be out of date.
      frustumCulled={false}
    />
  );
}

function Batches({
  asset,
  places,
  ...rest
}: { asset: KitAsset; places: Placed[] } & Omit<BatchProps, 'name' | 'piece' | 'places'>) {
  const parts = useMemo(() => byLook(places, asset.looks.length), [places, asset]);
  return asset.looks.flatMap((pieces, look) => {
    const some = parts[look];
    if (!some?.length) return [];
    return pieces.map((piece) => (
      <Batch
        key={piece.geometry.uuid}
        name={`${asset.id} ${look} ${piece.slot}`}
        piece={piece}
        places={some}
        {...rest}
      />
    ));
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

interface PoolProps {
  kit: PoolKit;
  layout: PoolLayout;
  focus: Focus;
  still: boolean;
}

export function Pool({ kit, layout, focus, still }: PoolProps) {
  const sway = useMemo(() => {
    const motion = kit.frond.entry.motion.stem;
    if (still || !motion) return undefined;
    // Each frond at its own moment of the sway.
    return (p: Placed, seconds: number) =>
      motion.amount * Math.sin(2 * Math.PI * (seconds / motion.period + p.look));
  }, [kit, still]);
  return (
    <>
      <Batches asset={kit.silt} places={layout.silt} focus={focus} flat />
      <Batches asset={kit.shoal} places={layout.shoals} focus={focus} flat />
      <Batches asset={kit.rock} places={layout.rock} focus={focus} />
      <Batches asset={kit.frond} places={layout.fronds} focus={focus} lean={sway} />
      <Batches asset={kit.vent} places={layout.vents} focus={focus} />
      <Slabs slabs={layout.slabs} />
    </>
  );
}
