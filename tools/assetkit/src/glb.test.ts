import { Document, WebIO } from '@gltf-transform/core';
import { describe, expect, it } from 'vitest';
import { buildAsset } from './build';
import { readGlb, toGlb } from './glb';
import { sample } from './sample';

describe('the glb', () => {
  it('is byte-identical for two builds of the same spec', async () => {
    const a = await toGlb(buildAsset(sample));
    const b = await toGlb(buildAsset(sample));
    expect(a).toEqual(b);
    // Pinned: a change in the kit's output or in gltf-transform shows here, and changes every
    // asset's bytes.
    let hash = 0x811c9dc5;
    for (const byte of a) hash = Math.imul(hash ^ byte, 0x01000193) >>> 0;
    expect([a.byteLength, hash]).toMatchInlineSnapshot(`
      [
        50928,
        4274184043,
      ]
    `);
  });

  it('loads with gltf-transform: what it says of itself is what it holds', async () => {
    const built = buildAsset(sample);
    const read = await readGlb(await toGlb(built));
    expect(read.info).toEqual(built.info);
    expect(read.slots).toEqual(built.info.slots);
    expect(read.triangles).toBe(built.info.stats.triangles);
    expect(read.nodes.map((n) => [n.name, n.pivot, n.slots])).toEqual(
      built.nodes.map((n) => [n.name, n.pivot, n.meshes.map((x) => x.slot)]),
    );
    expect(Object.entries(read.sockets).map(([name, { at }]) => [name, at])).toEqual(
      Object.entries(sample.sockets).map(([name, { at }]) => [name, at]),
    );
    for (const k of [0, 1, 2]) {
      expect(read.bounds.min[k]).toBeCloseTo(built.info.stats.bounds.min[k] as number, 4);
      expect(read.bounds.max[k]).toBeCloseTo(built.info.stats.bounds.max[k] as number, 4);
    }
  });

  it('names its nodes, sockets and materials for the client; no textures, no extensions', async () => {
    const root = (await new WebIO().readBinary(await toGlb(buildAsset(sample)))).getRoot();
    const top = root.listScenes()[0]?.listChildren() ?? [];
    expect(root.listScenes()[0]?.getName()).toBe('kit_sample');
    expect(top.map((n) => n.getName())).toEqual(['root']);
    expect(top[0]?.listChildren().map((n) => n.getName())).toEqual([
      'core',
      'eyes',
      'socket_top',
      'socket_rear',
      'socket_core',
    ]);
    expect(root.listMaterials().map((m) => m.getName())).toEqual(['membrane', 'core', 'shell', 'eye']);
    expect(root.listTextures()).toEqual([]);
    expect(root.listExtensionsUsed()).toEqual([]);
    for (const mesh of root.listMeshes())
      for (const primitive of mesh.listPrimitives())
        expect(primitive.listSemantics().sort()).toEqual(['NORMAL', 'POSITION']);
  });

  it('refuses to read a glb the kit did not write', async () => {
    const doc = new Document();
    doc.createScene('x').addChild(doc.createNode('root'));
    await expect(readGlb(await new WebIO().writeBinary(doc))).rejects.toThrow('not one the kit wrote');
  });
});
