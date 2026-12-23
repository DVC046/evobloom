// Export to glTF binary on the asset contract (docs/systems/assets.md#the-glb): world units, +Y up, +Z
// front. One scene, named by the id; its top node `root` carries what does not move on its own; each
// declared node is a child at its pivot with its own mesh; each socket an empty child `socket_<name>`,
// turned to its direction (sockets.ts).
// One primitive per material slot, the material named by the slot and nothing else (the client owns the
// look). Positions, flat normals and indices; no compression, no textures. What the asset is rides in
// the root's extras under `eb`. Each clip and each motion is an animation of LINEAR keys on the nodes
// (clips.ts, motion.ts). The bytes depend only on the built asset: a rebuild is byte-identical.

import { MATERIAL_SLOTS, type MaterialSlot } from '@eb/shared/rules/assets';
import { type Buffer, Document, Logger, type Material, type Node, WebIO } from '@gltf-transform/core';
import type { AssetInfo, BuiltAsset, BuiltNode } from './build';
import type { BakedAnimation, Channel, ChannelPath, Quat } from './clips';
import type { Vec3 } from './kernel/vec';
import { type BodySocket, SOCKET_PREFIX, socketRotation } from './sockets';
import { ROOT_NODE } from './spec';

const GENERATOR = 'evobloom assetkit';

function addMesh(
  doc: Document,
  buffer: Buffer,
  name: string,
  node: BuiltNode,
  materials: ReadonlyMap<MaterialSlot, Material>,
) {
  const mesh = doc.createMesh(name);
  const accessor = (type: 'VEC3' | 'SCALAR', array: Float32Array | Uint16Array | Uint32Array) =>
    doc.createAccessor().setType(type).setArray(array).setBuffer(buffer);
  for (const { slot, mesh: part } of node.meshes) {
    const small = part.positions.length / 3 <= 0xffff;
    mesh.addPrimitive(
      doc
        .createPrimitive()
        .setAttribute('POSITION', accessor('VEC3', part.positions))
        .setAttribute('NORMAL', accessor('VEC3', part.normals))
        .setIndices(accessor('SCALAR', small ? Uint16Array.from(part.indices) : part.indices))
        .setMaterial(materials.get(slot) ?? null),
    );
  }
  return mesh;
}

function addAnimation(
  doc: Document,
  buffer: Buffer,
  { name, channels }: BakedAnimation,
  nodes: ReadonlyMap<string, Node>,
) {
  const animation = doc.createAnimation(name);
  for (const { node, path, times, values } of channels) {
    const target = nodes.get(node);
    if (!target) throw new Error(`the animation '${name}' moves '${node}', which has no parts`);
    const keys = (type: 'SCALAR' | 'VEC3' | 'VEC4', array: Float32Array) =>
      doc.createAccessor().setType(type).setArray(array).setBuffer(buffer);
    const sampler = doc
      .createAnimationSampler()
      .setInput(keys('SCALAR', times))
      .setOutput(keys(path === 'rotation' ? 'VEC4' : 'VEC3', values))
      .setInterpolation('LINEAR');
    animation
      .addSampler(sampler)
      .addChannel(doc.createAnimationChannel().setTargetNode(target).setTargetPath(path).setSampler(sampler));
  }
}

/** The glb's bytes. */
export async function toGlb(built: BuiltAsset): Promise<Uint8Array> {
  const { info } = built;
  const doc = new Document().setLogger(new Logger(Logger.Verbosity.WARN));
  doc.getRoot().getAsset().generator = GENERATOR;
  const buffer = doc.createBuffer();
  const materials = new Map(
    info.slots.map((slot) => [slot, doc.createMaterial(slot).setRoughnessFactor(1).setMetallicFactor(0)]),
  );

  const root = doc.createNode(ROOT_NODE).setExtras({ eb: info });
  doc.createScene(info.id).addChild(root);
  const nodes = new Map<string, Node>([[ROOT_NODE, root]]);
  for (const node of built.nodes) {
    if (node.name === null) root.setMesh(addMesh(doc, buffer, info.id, node, materials));
    else {
      const child = doc
        .createNode(node.name)
        .setTranslation(node.pivot)
        .setMesh(addMesh(doc, buffer, `${info.id}/${node.name}`, node, materials));
      nodes.set(node.name, child);
      root.addChild(child);
    }
  }
  for (const [name, { at, dir }] of Object.entries(info.sockets))
    root.addChild(
      doc
        .createNode(`${SOCKET_PREFIX}${name}`)
        .setTranslation(at)
        .setRotation(socketRotation(name as BodySocket, dir)),
    );
  for (const animation of built.animations) addAnimation(doc, buffer, animation, nodes);
  return new WebIO().writeBinary(doc);
}

export interface ReadNode {
  /** null: the root. */
  name: string | null;
  pivot: Vec3;
  slots: MaterialSlot[];
  triangles: number;
}

export interface ReadAsset {
  /** What the file says of itself. */
  info: AssetInfo;
  /** What its nodes and meshes hold, measured. */
  nodes: ReadNode[];
  /** Socket name (without the prefix) → its node's transform. */
  sockets: Record<string, { at: Vec3; rotation: Quat }>;
  slots: MaterialSlot[];
  triangles: number;
  bounds: { min: Vec3; max: Vec3 };
  /** Its animations as the file holds them (LINEAR keys only: anything else is refused). */
  animations: BakedAnimation[];
}

/** One node's mesh: its slots and triangles; grows `min` and `max` by its vertices, at rest. */
function measure(node: Node, min: Vec3, max: Vec3) {
  const slots: MaterialSlot[] = [];
  let triangles = 0;
  const at = node.getWorldTranslation();
  for (const primitive of node.getMesh()?.listPrimitives() ?? []) {
    const slot = primitive.getMaterial()?.getName() as MaterialSlot;
    if (!MATERIAL_SLOTS.includes(slot)) throw new Error(`'${slot}' is not a material slot of the library`);
    slots.push(slot);
    triangles += (primitive.getIndices()?.getCount() ?? 0) / 3;
    const position = primitive.getAttribute('POSITION');
    const p: number[] = [];
    for (let i = 0; i < (position?.getCount() ?? 0); i++) {
      position?.getElement(i, p);
      for (const k of [0, 1, 2] as const) {
        const world = (p[k] as number) + at[k];
        min[k] = Math.min(min[k], world);
        max[k] = Math.max(max[k], world);
      }
    }
  }
  return { slots, triangles };
}

function readAnimations(doc: Document): BakedAnimation[] {
  return doc
    .getRoot()
    .listAnimations()
    .map((animation) => ({
      name: animation.getName(),
      channels: animation.listChannels().map((channel): Channel => {
        const sampler = channel.getSampler();
        if (sampler?.getInterpolation() !== 'LINEAR')
          throw new Error(`the animation '${animation.getName()}' is not LINEAR`);
        return {
          node: channel.getTargetNode()?.getName() ?? '',
          path: channel.getTargetPath() as ChannelPath,
          times: Float32Array.from(sampler.getInput()?.getArray() ?? []),
          values: Float32Array.from(sampler.getOutput()?.getArray() ?? []),
        };
      }),
    }));
}

/** Reads a glb the kit wrote, with gltf-transform: what it says of itself and what it holds. */
export async function readGlb(bytes: Uint8Array): Promise<ReadAsset> {
  const doc = await new WebIO().readBinary(bytes);
  const root = doc.getRoot().listScenes()[0]?.listChildren()[0];
  const info = (root?.getExtras() as { eb?: AssetInfo } | undefined)?.eb;
  if (!root || !info)
    throw new Error('the glb is not one the kit wrote: its top node says nothing of itself');
  const min: Vec3 = [Infinity, Infinity, Infinity];
  const max: Vec3 = [-Infinity, -Infinity, -Infinity];
  const nodes: ReadNode[] = [];
  const sockets: ReadAsset['sockets'] = {};
  if (root.getMesh()) nodes.push({ name: null, pivot: [0, 0, 0], ...measure(root, min, max) });
  for (const child of root.listChildren()) {
    const name = child.getName();
    if (child.getMesh()) nodes.push({ name, pivot: child.getTranslation(), ...measure(child, min, max) });
    else if (name.startsWith(SOCKET_PREFIX))
      sockets[name.slice(SOCKET_PREFIX.length)] = {
        at: child.getTranslation(),
        rotation: child.getRotation(),
      };
  }
  const used = new Set(nodes.flatMap((node) => node.slots));
  return {
    info,
    nodes,
    sockets,
    slots: MATERIAL_SLOTS.filter((slot) => used.has(slot)),
    triangles: nodes.reduce((n, node) => n + node.triangles, 0),
    bounds: { min, max },
    animations: readAnimations(doc),
  };
}
