// The manifest the client loads models by (docs/systems/assets.md#the-manifest): one entry per asset id with
// its contract and its hashed files, one per variant. Pure and browser-safe: the client may import it.
import type { AssetCategory, BODY_SOCKETS, MaterialSlot, MotionKind } from '@eb/shared/rules/assets';

type Vec3 = [number, number, number];
type BodySocket = (typeof BODY_SOCKETS)[number];

/** Where the client finds the models: Vite serves `.build/assets` here and copies it into the build. */
export const MODELS_URL = '/models/';
export const MANIFEST_FILE = 'manifest.json';
export const MANIFEST_VERSION = 1;

/** One built glb. */
export interface ModelFile {
  /** Which look it is; null when the asset has no variants. */
  variant: string | null;
  /** `<id>[.<variant>].<hash>.glb`: a new file whenever the bytes change, so it can be cached for ever. */
  file: string;
  /** The first 10 hex digits of the glb's SHA-256. */
  hash: string;
  bytes: number;
  triangles: number;
}

export interface ManifestEntry {
  category: AssetCategory;
  /** [width, height, depth] in world units. */
  size: Vec3;
  slots: MaterialSlot[];
  nodes: Record<string, Vec3>;
  /** Only on a body: where parts grow and which way. The glb's node `socket_<name>` has the transform. */
  sockets: Partial<Record<BodySocket, { at: Vec3; dir: Vec3 }>>;
  /** Only on a part: the socket it grows on. */
  socket?: BodySocket;
  /** Clip names: glTF animations of length 1, stretched by the client. */
  clips: string[];
  /** Node (or `root`) → how it moves for ever: the glTF animation `motion/<node>`. */
  motion: Record<string, { kind: MotionKind; period: number; amount: number; axis: 'x' | 'y' | 'z' }>;
  /** At least one, in the spec's order; every variant keeps the same contract. */
  models: ModelFile[];
}

export interface AssetManifest {
  version: typeof MANIFEST_VERSION;
  /** By id, sorted. */
  assets: Record<string, ManifestEntry>;
}

/** Checks the shape of a fetched manifest; throws a sentence when it is not one. */
export function parseManifest(json: unknown): AssetManifest {
  const m = json as Partial<AssetManifest> | null;
  if (!m || typeof m !== 'object' || m.version !== MANIFEST_VERSION || !m.assets)
    throw new Error(`not an asset manifest of version ${MANIFEST_VERSION}`);
  for (const [id, entry] of Object.entries(m.assets)) {
    const models = Array.isArray(entry?.models) ? entry.models : [];
    if (!models.length || models.some((x) => typeof x?.file !== 'string' || !x.file.startsWith(`${id}.`)))
      throw new Error(`the manifest's entry '${id}' names no file of its own`);
  }
  return m as AssetManifest;
}

/** The URL of an asset's glb (its first variant by default); what the manifest does not know is an error. */
export function modelUrl(manifest: AssetManifest, id: string, variant?: string, base = MODELS_URL): string {
  const entry = Object.hasOwn(manifest.assets, id) ? manifest.assets[id] : undefined;
  if (!entry) throw new Error(`no asset '${id}' in the manifest`);
  const model = variant === undefined ? entry.models[0] : entry.models.find((x) => x.variant === variant);
  if (!model) throw new Error(`the asset '${id}' has no variant '${variant}'`);
  return `${base}${model.file}`;
}
