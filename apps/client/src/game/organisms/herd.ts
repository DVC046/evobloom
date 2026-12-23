// A herd: every instance of one model in a run, drawn as one instanced mesh per node and slot
// (docs/systems/pool-scene.md#organisms-and-food). The glb stays a template: posed for each instance in turn by
// its clips and motions, and each mesh's place written into that instance's matrix. Draw calls grow with
// the kinds, never with the numbers.
import type { ManifestEntry } from '@eb/pipeline/manifest';
import type { MaterialSlot } from '@eb/shared/rules/assets';
import * as THREE from 'three/webgpu';
import type { MaterialLibrary } from '../../rendering/materials/library';
import { GLOW_REST } from '../../rendering/materials/looks';
import { FLASH_ATTRIBUTE } from './flash';
import { GLOW_ATTRIBUTE, type GlowMaterials, isGlowSlot } from './glow';
import type { Shown } from './states';

interface Piece {
  /** The template's mesh: posed, never drawn. */
  template: THREE.Mesh;
  /** Its node's index in the contract's `nodes`; -1 on the root. */
  node: number;
  drawn: THREE.InstancedMesh;
  /** Its glow slot's level at rest, and each instance's level; null when it does not glow. */
  rest: number;
  glow: THREE.InstancedBufferAttribute | null;
  /** Each instance's flash; null on lights, and in a herd that does not flash. */
  flash: THREE.InstancedBufferAttribute | null;
}

export interface Herd {
  /** The clips its model has, by the contract's names. */
  readonly clips: readonly string[];
  /** Its contract's nodes, in their order. */
  readonly nodes: number;
  /** Half its width at scale 1: the radius it was made for. */
  readonly radius: number;
  /** What a scene mounts. */
  readonly meshes: readonly THREE.InstancedMesh[];
  /** Instances drawn this frame so far. */
  count: number;
  /**
   * Draws one more instance: posed as `shown` (motions at `seconds`), placed by `place`, its first `gone`
   * nodes hidden, its body flashing by `flash` (0 to 1) if its herd `flashes`.
   */
  add(place: THREE.Matrix4, shown: Shown, seconds: number, gone?: number, flash?: number): void;
  /** Ends the frame: what was not added is not drawn. */
  finish(): void;
  dispose(): void;
}

const HIDDEN = new THREE.Matrix4().makeScale(0, 0, 0);
const SHADOWLESS: ReadonlySet<MaterialSlot> = new Set(['eye', 'eye_dark']);
const m = new THREE.Matrix4();

interface Options {
  /** The asset's manifest entry, or null for the placeholder. */
  entry: ManifestEntry | null;
  /** The glb's scene and animations; for the placeholder, a scene of its own. */
  scene: THREE.Object3D;
  animations: readonly THREE.AnimationClip[];
  capacity: number;
  slots: MaterialLibrary['slots'];
  glows: GlowMaterials;
  shadows: boolean;
  /** `slots` are flash slots (flash.ts): its geometries carry their attribute. */
  flashes?: boolean;
}

/** The node a mesh hangs on: the nearest ancestor (or itself) the contract names. */
function nodeOf(mesh: THREE.Object3D, names: readonly string[]): number {
  for (let o: THREE.Object3D | null = mesh; o; o = o.parent) {
    const index = names.indexOf(o.name);
    if (index >= 0) return index;
  }
  return -1;
}

export function createHerd(options: Options): Herd {
  const { entry, scene, animations, capacity, slots, glows, shadows, flashes = false } = options;
  const names = entry ? Object.keys(entry.nodes) : [];
  const pieces: Piece[] = [];
  scene.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    const named = o.material as THREE.Material;
    const slot = named.name as MaterialSlot;
    if (named !== slots[slot]) named.dispose();
    const glowing = isGlowSlot(slot);
    const glow = glowing ? new THREE.InstancedBufferAttribute(new Float32Array(capacity), 1) : null;
    if (glow) o.geometry.setAttribute(GLOW_ATTRIBUTE, glow);
    const flash =
      flashes && !glowing ? new THREE.InstancedBufferAttribute(new Float32Array(capacity), 1) : null;
    if (flash) o.geometry.setAttribute(FLASH_ATTRIBUTE, flash);
    const drawn = new THREE.InstancedMesh(o.geometry, glowing ? glows[slot] : slots[slot], capacity);
    // Eyes and lights sit on the body: their shadows would add draw calls and nothing to see.
    drawn.castShadow = shadows && !glowing && !SHADOWLESS.has(slot);
    drawn.receiveShadow = true;
    // Its instances move every frame: a bounding sphere would be stale at once.
    drawn.frustumCulled = false;
    drawn.count = 0;
    const rest = glowing ? GLOW_REST[slot] : 0;
    pieces.push({ template: o, node: nodeOf(o, names), drawn, rest, glow, flash });
  });

  const mixer = new THREE.AnimationMixer(scene);
  const clips = entry?.clips ?? [];
  const actions = new Map<string, THREE.AnimationAction>();
  for (const name of clips) {
    const clip = THREE.AnimationClip.findByName(animations as THREE.AnimationClip[], name);
    if (clip) actions.set(name, mixer.clipAction(clip).play());
  }
  const motions = Object.entries(entry?.motion ?? {}).flatMap(([node, { period }]) => {
    const clip = THREE.AnimationClip.findByName(animations as THREE.AnimationClip[], `motion/${node}`);
    return clip ? [{ action: mixer.clipAction(clip).play(), period }] : [];
  });
  /** The pose last set: instances in the same pose share it. */
  let posed = { clip: null as string | null, share: Number.NaN, seconds: Number.NaN };

  function pose(shown: Shown, seconds: number): void {
    const moves = motions.length > 0;
    if (posed.clip === shown.clip && posed.share === shown.share && (!moves || posed.seconds === seconds))
      return;
    posed = { clip: shown.clip, share: shown.share, seconds };
    for (const [name, action] of actions) {
      const on = name === shown.clip;
      action.setEffectiveWeight(on ? 1 : 0);
      if (on) action.time = shown.share * action.getClip().duration;
    }
    for (const { action, period } of motions) {
      const turn = seconds / period;
      action.time = (turn - Math.floor(turn)) * action.getClip().duration;
    }
    mixer.update(0);
    scene.updateMatrixWorld(true);
  }

  const herd: Herd = {
    clips: [...actions.keys()],
    nodes: names.length,
    radius: entry ? entry.size[0] / 2 : 1,
    meshes: pieces.map((p) => p.drawn),
    count: 0,
    add(place, shown, seconds, gone = 0, flash = 0) {
      const i = herd.count;
      if (i >= capacity) return;
      herd.count++;
      pose(shown, seconds);
      for (const p of pieces) {
        if (p.node >= 0 && p.node < gone) p.drawn.setMatrixAt(i, HIDDEN);
        else p.drawn.setMatrixAt(i, m.multiplyMatrices(place, p.template.matrixWorld));
        if (p.glow) p.glow.setX(i, p.rest + (1 - p.rest) * shown.alert);
        if (p.flash) p.flash.setX(i, flash);
      }
    },
    finish() {
      for (const p of pieces) {
        p.drawn.count = herd.count;
        p.drawn.visible = herd.count > 0;
        p.drawn.instanceMatrix.needsUpdate = true;
        if (p.glow) p.glow.needsUpdate = true;
        if (p.flash) p.flash.needsUpdate = true;
      }
      herd.count = 0;
    },
    dispose() {
      mixer.stopAllAction();
      mixer.uncacheRoot(scene);
      for (const p of pieces) {
        p.drawn.dispose();
        p.template.geometry.dispose();
      }
    },
  };
  return herd;
}

/** A stand-in for a model not made yet: a low ball on the silt, in `flesh`. */
export function placeholderScene(slots: MaterialLibrary['slots']): THREE.Object3D {
  const ball = new THREE.Mesh(
    new THREE.IcosahedronGeometry(1, 0).scale(1, 0.8, 1).translate(0, 0.8, 0),
    slots.flesh,
  );
  const scene = new THREE.Group();
  scene.add(ball);
  scene.updateMatrixWorld(true);
  return scene;
}
