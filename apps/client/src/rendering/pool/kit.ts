// The pool kit's models as the pipeline built them (docs/systems/assets.md#the-pipeline): the manifest, then
// one geometry per look and slot.
import { type ManifestEntry, MODELS_URL } from '@eb/pipeline/manifest';
import type { MaterialSlot } from '@eb/shared/rules/assets';
import * as THREE from 'three/webgpu';
import { entryOf, loadGlb, loadManifest, useLoaded } from '../models';

/** What one slot of a model draws. */
export interface Piece {
  slot: MaterialSlot;
  geometry: THREE.BufferGeometry;
}

export interface KitAsset {
  id: string;
  entry: ManifestEntry;
  /** One list of pieces per look, in the manifest's order. */
  looks: Piece[][];
}

const KIT = {
  silt: 'silt_floor',
  shoal: 'silt_shoal',
  rock: 'rock_block',
  frond: 'algae_frond',
  vent: 'bubble_vent',
} as const;
export type PoolKit = Record<keyof typeof KIT, KitAsset>;

async function loadLook(url: string, signal: AbortSignal): Promise<Piece[]> {
  const { scene } = await loadGlb(url, signal);
  scene.updateMatrixWorld(true);
  const pieces: Piece[] = [];
  scene.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    const material = o.material as THREE.Material;
    // At rest, in the asset's own space: an instance has no nodes.
    pieces.push({ slot: material.name as MaterialSlot, geometry: o.geometry.applyMatrix4(o.matrixWorld) });
    material.dispose();
  });
  return pieces;
}

async function loadPoolKit(signal: AbortSignal): Promise<PoolKit> {
  const manifest = await loadManifest(signal);
  const assets = await Promise.all(
    Object.entries(KIT).map(async ([name, id]) => {
      const entry = entryOf(manifest, id);
      const looks = await Promise.all(entry.models.map((m) => loadLook(`${MODELS_URL}${m.file}`, signal)));
      return [name, { id, entry, looks }] as const;
    }),
  );
  return Object.fromEntries(assets) as PoolKit;
}

function disposeKit(kit: PoolKit): void {
  for (const { looks } of Object.values(kit)) for (const p of looks.flat()) p.geometry.dispose();
}

/** The kit, or null while it loads. */
export const usePoolKit = (): PoolKit | null => useLoaded(loadPoolKit, disposeKit);
