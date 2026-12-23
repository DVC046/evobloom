// The pool kit's models as the pipeline built them (docs/systems/assets.md#the-pipeline): the manifest, then
// one geometry per look and slot. Each canvas loads its own from the browser's cache and frees it when it
// goes: a geometry shared between canvases would keep every renderer that ever drew it.
import { MANIFEST_FILE, type ManifestEntry, MODELS_URL, parseManifest } from '@eb/pipeline/manifest';
import type { MaterialSlot } from '@eb/shared/rules/assets';
import { useEffect, useState } from 'react';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as THREE from 'three/webgpu';

/** What one slot of a model draws. */
export interface Piece {
  slot: MaterialSlot;
  geometry: THREE.BufferGeometry;
}

export interface KitAsset {
  entry: ManifestEntry;
  /** One list of pieces per look, in the manifest's order. */
  looks: Piece[][];
}

const KIT = { silt: 'silt_floor', rock: 'rock_block', frond: 'algae_frond' } as const;
export type PoolKit = Record<keyof typeof KIT, KitAsset>;

async function fetched(url: string, signal: AbortSignal): Promise<Response> {
  const response = await fetch(url, { signal });
  if (!response.ok) throw new Error(`${url}: ${response.status}`);
  return response;
}

async function loadLook(url: string, signal: AbortSignal): Promise<Piece[]> {
  const bytes = await (await fetched(url, signal)).arrayBuffer();
  const { scene } = await new GLTFLoader().parseAsync(bytes, '');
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
  const manifest = parseManifest(await (await fetched(`${MODELS_URL}${MANIFEST_FILE}`, signal)).json());
  const assets = await Promise.all(
    Object.entries(KIT).map(async ([name, id]) => {
      const entry = manifest.assets[id];
      if (!entry) throw new Error(`no asset '${id}' in the manifest`);
      const looks = await Promise.all(entry.models.map((m) => loadLook(`${MODELS_URL}${m.file}`, signal)));
      return [name, { entry, looks }] as const;
    }),
  );
  return Object.fromEntries(assets) as PoolKit;
}

function disposeKit(kit: PoolKit): void {
  for (const { looks } of Object.values(kit)) for (const p of looks.flat()) p.geometry.dispose();
}

/** The kit, or null while it loads. A kit that cannot be loaded is thrown to the canvas's boundary. */
export function usePoolKit(): PoolKit | null {
  const [state, setState] = useState<{ kit: PoolKit | null; error: unknown }>({ kit: null, error: null });
  useEffect(() => {
    const abort = new AbortController();
    let mine: PoolKit | null = null;
    loadPoolKit(abort.signal).then(
      (kit) => {
        if (abort.signal.aborted) return disposeKit(kit);
        mine = kit;
        setState({ kit, error: null });
      },
      (error: unknown) => {
        if (!abort.signal.aborted) setState({ kit: null, error });
      },
    );
    return () => {
      abort.abort();
      if (mine) disposeKit(mine);
    };
  }, []);
  if (state.error) throw state.error;
  return state.kit;
}
