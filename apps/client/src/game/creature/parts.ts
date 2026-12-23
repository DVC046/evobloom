// The creature's parts (ADR 0015, docs/systems/client.md#the-session): one model per grown mutation, hung on
// the body's socket node `socket_<name>`, grown in when the mutation is taken. A part's meshes are merged by
// material, one draw call each however many nodes move: the glb stays a template, posed by its clips and
// motions, and once a frame its few hundred vertices are written where its nodes put them. Membrane meshes
// wear the creature's own `skin`, so they flash with it. A part whose model is not made yet is a placeholder.
// Its `rank_<n>` nodes (docs/systems/assets.md#ranks) are shrunk to nothing until the mutation reaches rank n.
// Its clips follow the creature by their contract names (drive.ts): loops at the pace it sets, one-offs on its cues.
import type { Grown } from '@eb/game-core';
import type { AssetManifest, ManifestEntry } from '@eb/pipeline/manifest';
import { MODELS_URL } from '@eb/pipeline/manifest';
import { type MaterialSlot, nodeRank } from '@eb/shared/rules/assets';
import type { Socket } from '@eb/shared/schemas';
import * as THREE from 'three/webgpu';
import type { MaterialLibrary } from '../../rendering/materials/library';
import { loadGlb, loadManifest } from '../../rendering/models';
import type { Drive } from './drive';
import type { CreatureStats } from './shown';

/** A clip a part loops while it is grown: one loop's seconds at pace 1, and the pace the creature sets. */
interface Loop {
  readonly seconds: number;
  readonly rate: (drive: Drive) => number;
}

/** The loops, by the contract's clip names. */
export const PART_LOOPS: Readonly<Record<string, Loop>> = {
  // The tail beats slowly at rest and fast at top speed.
  beat: { seconds: 0.9, rate: (d) => 0.35 + 1.15 * d.pace },
  // The pores ripple softly, and drink fast after a meal.
  drink: { seconds: 1.8, rate: (d) => 0.5 + 2.5 * d.fed },
  // The patches drift only as the veil rises.
  fade: { seconds: 5, rate: (d) => d.veil },
};
/** Clips a part plays once on the creature's cues (drive.ts), by name, and their seconds when a cue gives none. */
export const PART_ONCE: Readonly<Record<string, number>> = {
  brace: 0.45,
  mend: 0.8,
  charge: 1,
  discharge: 0.5,
  burst: 0.5,
};
/** One-offs held at their end until the next plays: the pulse's charge waits for its discharge. */
const HELD: ReadonlySet<string> = new Set(['charge']);
/** The most draw calls one part may cost (three slots and the skin's shadow), and a creature with all six. */
export const PART_CALLS = 4;
export const CREATURE_CALLS = 24;
/** How long a new part takes to grow in. */
export const GROW_SECONDS = 0.6;
/** How small a node grown above the part's rank is drawn. */
const HIDDEN_SCALE = 1e-4;
/** The placeholder's radius, in the body's units. */
const PLACEHOLDER_RADIUS = 0.12;

/** Overshoots a little and settles, like the kit's squish. */
function outBack(t: number): number {
  const c = 1.7;
  const u = t - 1;
  return 1 + (c + 1) * u * u * u + c * u * u;
}

interface Piece {
  source: THREE.Mesh;
  positions: Float32Array;
  normals: Float32Array;
  /** Its first vertex in the batch. */
  at: number;
}

/** The meshes of a template merged by material, and how to write its pose into them. */
export interface Merged {
  readonly meshes: readonly THREE.Mesh[];
  /** Writes where the template's nodes are now into the merged vertices. */
  write(): void;
  dispose(): void;
}

function copyOf(attribute: THREE.BufferAttribute | THREE.InterleavedBufferAttribute): Float32Array {
  const out = new Float32Array(attribute.count * 3);
  for (let i = 0; i < attribute.count; i++) {
    out[i * 3] = attribute.getX(i);
    out[i * 3 + 1] = attribute.getY(i);
    out[i * 3 + 2] = attribute.getZ(i);
  }
  return out;
}

/**
 * One mesh per material of `template`'s meshes (`materialOf` dresses each), in the template's own space.
 * The template is never drawn; pose it, then `write`.
 */
export function mergeByMaterial(
  template: THREE.Object3D,
  materialOf: (mesh: THREE.Mesh) => THREE.Material,
): Merged {
  const groups = new Map<THREE.Material, THREE.Mesh[]>();
  template.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    const material = materialOf(o);
    groups.set(material, [...(groups.get(material) ?? []), o]);
  });
  const batches = [...groups].map(([material, sources]) => {
    let count = 0;
    const pieces: Piece[] = sources.map((source) => {
      const geometry = source.geometry as THREE.BufferGeometry;
      const position = geometry.getAttribute('position');
      const normal = geometry.getAttribute('normal');
      const piece = { source, positions: copyOf(position), normals: copyOf(normal), at: count };
      count += position.count;
      return piece;
    });
    const indices: number[] = [];
    for (const { source, at, positions } of pieces) {
      const index = (source.geometry as THREE.BufferGeometry).getIndex();
      const n = index ? index.count : positions.length / 3;
      for (let i = 0; i < n; i++) indices.push(at + (index ? index.getX(i) : i));
    }
    const geometry = new THREE.BufferGeometry();
    const position = new THREE.BufferAttribute(new Float32Array(count * 3), 3).setUsage(
      THREE.DynamicDrawUsage,
    );
    const normal = new THREE.BufferAttribute(new Float32Array(count * 3), 3).setUsage(THREE.DynamicDrawUsage);
    geometry.setAttribute('position', position);
    geometry.setAttribute('normal', normal);
    geometry.setIndex(indices);
    const mesh = new THREE.Mesh(geometry, material);
    // It moves under its socket and is never far from the creature the camera follows.
    mesh.frustumCulled = false;
    return { mesh, pieces, position, normal };
  });

  const v = new THREE.Vector3();
  const turn = new THREE.Matrix3();
  const merged: Merged = {
    meshes: batches.map((b) => b.mesh),
    write() {
      template.updateMatrixWorld(true);
      for (const { pieces, position, normal } of batches) {
        const p = position.array as Float32Array;
        const n = normal.array as Float32Array;
        for (const { source, positions, normals, at } of pieces) {
          turn.getNormalMatrix(source.matrixWorld);
          for (let i = 0; i < positions.length; i += 3) {
            v.fromArray(positions, i)
              .applyMatrix4(source.matrixWorld)
              .toArray(p, at * 3 + i);
            v.fromArray(normals, i)
              .applyMatrix3(turn)
              .normalize()
              .toArray(n, at * 3 + i);
          }
        }
        position.needsUpdate = true;
        normal.needsUpdate = true;
      }
    },
    dispose() {
      for (const { mesh } of batches) mesh.geometry.dispose();
    },
  };
  merged.write();
  return merged;
}

/** One grown part on screen. */
export interface Part {
  readonly asset: string;
  readonly socket: Socket;
  /** Hang it on the socket: the merged meshes, scaled as it grows in. */
  readonly root: THREE.Group;
  readonly placeholder: boolean;
  /** Draw calls it costs, its shadow included. */
  readonly calls: number;
  /** Moves it on by `seconds` (0 holds it) as `drive` says; `still` is reduced motion: grown at once, loops held. */
  pose(seconds: number, still: boolean, drive: Drive): void;
  /** Plays a one-off clip it may have (`PART_ONCE`), over `seconds` or the clip's own. */
  play(clip: string, seconds?: number): void;
  /** Shows what grows up to its mutation's `rank`, and hides what grows above it. */
  rank(rank: number): void;
  dispose(): void;
}

interface Dress {
  slots: MaterialLibrary['slots'];
  /** The creature's own membrane. */
  skin: THREE.Material;
}

function dressed(mesh: THREE.Mesh, { slots, skin }: Dress): THREE.Material {
  const slot = (mesh.material as THREE.Material).name as MaterialSlot;
  if (slot === 'membrane') return skin;
  return Object.hasOwn(slots, slot) ? slots[slot] : slots.flesh;
}

/** A part from its glb (null for a placeholder): merged, its clips and motions ready to play. */
export function createPart(
  asset: string,
  socket: Socket,
  gltf: { scene: THREE.Object3D; animations: THREE.AnimationClip[]; entry: ManifestEntry } | null,
  dress: Dress,
): Part {
  const template =
    gltf?.scene ?? new THREE.Mesh(new THREE.IcosahedronGeometry(PLACEHOLDER_RADIUS, 0), dress.slots.flesh);
  const ranked: { node: THREE.Object3D; from: number }[] = [];
  template.traverse((node) => {
    const from = nodeRank(node.name);
    if (from > 1) ranked.push({ node, from });
  });
  let shownRank = 1;
  /** After the clips have posed the nodes: a node above the rank is a point (not 0, so normals stay sound). */
  const hideAbove = () => {
    for (const { node, from } of ranked) if (from > shownRank) node.scale.setScalar(HIDDEN_SCALE);
  };
  hideAbove();
  const animations = gltf?.animations ?? [];
  const originals = new Set<THREE.Material>();
  const merged = mergeByMaterial(template, (mesh) => {
    originals.add(mesh.material as THREE.Material);
    return gltf ? dressed(mesh, dress) : dress.slots.flesh;
  });
  // The skin's shadow is the creature's: a part casts one only where it is skin.
  for (const mesh of merged.meshes) mesh.castShadow = mesh.material === dress.skin;
  const root = new THREE.Group();
  root.add(...merged.meshes);

  const mixer = new THREE.AnimationMixer(template);
  const clip = (name: string) => THREE.AnimationClip.findByName(animations, name);
  const loops = Object.entries(PART_LOOPS).flatMap(([name, { seconds, rate }]) => {
    const found = clip(name);
    return found ? [{ action: mixer.clipAction(found).play(), seconds, rate, turn: 0 }] : [];
  });
  const steady = () => 1;
  const motions = Object.entries(gltf?.entry.motion ?? {}).flatMap(([node, { period }]) => {
    const found = clip(`motion/${node}`);
    return found ? [{ action: mixer.clipAction(found).play(), seconds: period, rate: steady, turn: 0 }] : [];
  });
  const onces = new Map(
    Object.keys(PART_ONCE).flatMap((name) => {
      const found = clip(name);
      return found ? [[name, mixer.clipAction(found).play().setEffectiveWeight(0)] as const] : [];
    }),
  );
  /** The one-off playing or last played; how far it has played, 0 to 1 (1 when done). */
  let once: { action: THREE.AnimationAction; seconds: number; held: boolean } | null = null;
  let played = 1;
  let age = 0;
  const moves = loops.length > 0 || motions.length > 0 || onces.size > 0;

  const at = (action: THREE.AnimationAction, share: number) => {
    action.time = (share - Math.floor(share)) * action.getClip().duration;
  };

  return {
    asset,
    socket,
    root,
    placeholder: gltf === null,
    calls: merged.meshes.length + merged.meshes.filter((m) => m.castShadow).length,
    pose(seconds, still, drive) {
      age += seconds;
      const grown = still ? 1 : Math.min(1, age / GROW_SECONDS);
      root.scale.setScalar(Math.max(1e-3, still ? 1 : outBack(grown)));
      if (!moves || (still && played >= 1)) return;
      const step = still ? 0 : seconds;
      if (once) played = Math.min(1, played + seconds / once.seconds);
      const acting = once !== null && (played < 1 || once.held);
      for (const loop of [...loops, ...motions]) {
        loop.turn += (step * Math.max(0, loop.rate(drive))) / loop.seconds;
        at(loop.action, loop.turn);
      }
      for (const { action } of loops) action.setEffectiveWeight(acting ? 0 : 1);
      if (once) {
        once.action.setEffectiveWeight(acting ? 1 : 0);
        at(once.action, Math.min(played, 0.999));
      }
      mixer.update(0);
      hideAbove();
      merged.write();
    },
    rank(rank) {
      if (rank === shownRank) return;
      shownRank = rank;
      for (const { node, from } of ranked) node.scale.setScalar(from > rank ? HIDDEN_SCALE : 1);
      mixer.update(0);
      hideAbove();
      merged.write();
    },
    play(name, seconds) {
      const action = onces.get(name);
      if (!action) return;
      if (once && once.action !== action) once.action.setEffectiveWeight(0);
      const own = PART_ONCE[name] ?? 1;
      once = { action, seconds: Math.max(1e-3, seconds ?? own), held: HELD.has(name) };
      played = 0;
    },
    dispose() {
      mixer.stopAllAction();
      mixer.uncacheRoot(template);
      merged.dispose();
      template.traverse((o) => {
        if (o instanceof THREE.Mesh) (o.geometry as THREE.BufferGeometry).dispose();
      });
      // The glb's own materials only named the slots.
      if (gltf) for (const m of originals) m.dispose();
    },
  };
}

/** The parts of one creature's model, following its grown mutations. */
export interface Parts {
  /** Grown so far, in the order they came. */
  readonly grown: readonly Part[];
  /** Loads what is new in `mutations`, and moves every part on by `seconds` as `drive` says. */
  update(mutations: readonly Grown[], seconds: number, still: boolean, drive: Drive): void;
  play(clip: string, seconds?: number): void;
  dispose(): void;
}

/** `root`: the body's model, with its `socket_<name>` nodes. */
export function createParts(root: THREE.Object3D, dress: Dress): Parts {
  const abort = new AbortController();
  let manifest: Promise<AssetManifest> | null = null;
  const asked = new Set<string>();
  const grown: Part[] = [];

  async function model(asset: string): Promise<Parameters<typeof createPart>[2]> {
    manifest ??= loadManifest(abort.signal);
    const m = await manifest;
    const entry = Object.hasOwn(m.assets, asset) ? m.assets[asset] : undefined;
    const file = entry?.models[0]?.file;
    if (!entry || !file) return null;
    const { scene, animations } = await loadGlb(`${MODELS_URL}${file}`, abort.signal);
    return { scene, animations, entry };
  }

  /** Whatever fails to load is a placeholder: a part the world has is never unseen. */
  async function load(asset: string, socket: Socket): Promise<void> {
    const gltf = await model(asset).catch(() => null);
    if (abort.signal.aborted) return;
    const part = createPart(asset, socket, gltf, dress);
    (root.getObjectByName(`socket_${socket}`) ?? root).add(part.root);
    grown.push(part);
  }

  return {
    grown,
    update(mutations, seconds, still, drive) {
      for (const { mutation, rank } of mutations) {
        const { asset, socket } = mutation.part;
        const part = grown.find((p) => p.asset === asset);
        if (part) part.rank(rank);
        if (asked.has(asset)) continue;
        asked.add(asset);
        void load(asset, socket);
      }
      for (const part of grown) part.pose(seconds, still, drive);
    },
    play(clip, seconds) {
      for (const part of grown) part.play(clip, seconds);
    },
    dispose() {
      abort.abort();
      for (const part of grown) {
        part.root.removeFromParent();
        part.dispose();
      }
      grown.length = 0;
    },
  };
}

/** Draw calls of what hangs under `root`: a call a mesh, and one more for each shadow it casts. */
export function callsOf(root: THREE.Object3D): number {
  let calls = 0;
  root.traverseVisible((o) => {
    if (o instanceof THREE.Mesh) calls += o.castShadow ? 2 : 1;
  });
  return calls;
}

/** What the creature costs: the model under `root` with its `parts`. */
export function statsOf(root: THREE.Object3D, parts: Parts): CreatureStats {
  const grown = parts.grown.map(({ asset, calls, placeholder }) => ({ asset, calls, placeholder }));
  const calls = callsOf(root);
  const body = calls - grown.reduce((sum, p) => sum + p.calls, 0);
  return { calls, body, budget: CREATURE_CALLS, partBudget: PART_CALLS, parts: grown };
}
