// Models by the manifest (docs/systems/assets.md#the-manifest): fetched, parsed, and held by the component
// that asked. Each canvas loads its own from the browser's cache and frees it when it goes: a geometry
// shared between canvases would keep every renderer that ever drew it.
import {
  type AssetManifest,
  MANIFEST_FILE,
  type ManifestEntry,
  MODELS_URL,
  parseManifest,
} from '@eb/pipeline/manifest';
import { useEffect, useState } from 'react';
import { type GLTF, GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

async function fetched(url: string, signal: AbortSignal): Promise<Response> {
  const response = await fetch(url, { signal });
  if (!response.ok) throw new Error(`${url}: ${response.status}`);
  return response;
}

export async function loadManifest(signal: AbortSignal): Promise<AssetManifest> {
  return parseManifest(await (await fetched(`${MODELS_URL}${MANIFEST_FILE}`, signal)).json());
}

export function entryOf(manifest: AssetManifest, id: string): ManifestEntry {
  const entry = Object.hasOwn(manifest.assets, id) ? manifest.assets[id] : undefined;
  if (!entry) throw new Error(`no asset '${id}' in the manifest`);
  return entry;
}

/** One built glb; `url` as the manifest's `modelUrl` gives it. */
export async function loadGlb(url: string, signal: AbortSignal): Promise<GLTF> {
  return new GLTFLoader().parseAsync(await (await fetched(url, signal)).arrayBuffer(), '');
}

/**
 * What `load` brings, or null until then; disposed when the component goes. A failure is thrown to the
 * canvas's boundary. `load` and `dispose` must keep their identity: a new `load` loads again.
 */
export function useLoaded<T>(
  load: (signal: AbortSignal) => Promise<T>,
  dispose: (value: T) => void,
): T | null {
  const [state, setState] = useState<{ value: T | null; error: unknown }>({ value: null, error: null });
  useEffect(() => {
    const abort = new AbortController();
    let mine: { value: T } | null = null;
    load(abort.signal).then(
      (value) => {
        if (abort.signal.aborted) return dispose(value);
        mine = { value };
        setState({ value, error: null });
      },
      (error: unknown) => {
        if (!abort.signal.aborted) setState({ value: null, error });
      },
    );
    return () => {
      abort.abort();
      if (mine) dispose(mine.value);
    };
  }, [load, dispose]);
  if (state.error) throw state.error;
  return state.value;
}
