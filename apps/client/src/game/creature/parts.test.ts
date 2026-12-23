import type { ManifestEntry } from '@eb/pipeline/manifest';
import * as THREE from 'three/webgpu';
import { describe, expect, it } from 'vitest';
import type { MaterialLibrary } from '../../rendering/materials/library';
import { createDrive, type Drive } from './drive';
import { createPart, GROW_SECONDS, mergeByMaterial, PART_LOOPS, PART_ONCE } from './parts';

const named = (slot: string) => Object.assign(new THREE.MeshStandardMaterial(), { name: slot });

/** Shaped like the Absorption Pores: a ring, and six nodes of two meshes each, wall and mouth. */
function pores() {
  const scene = new THREE.Group();
  const root = new THREE.Group();
  root.name = 'root';
  scene.add(root);
  root.add(new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.1, 0.1), named('flesh')));
  for (let i = 1; i <= 6; i++) {
    const pore = new THREE.Group();
    pore.name = `pore_${i}`;
    pore.position.set(i / 10 - 0.35, 0, 0.1);
    pore.add(new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.03, 0.15, 6), named('flesh')));
    pore.add(new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.02, 6), named('glow_bio')));
    root.add(pore);
  }
  const keys = (i: number) =>
    new THREE.VectorKeyframeTrack(`pore_${i}.scale`, [0, 0.5, 1], [1, 1, 1, 1.35, 1.35, 1.35, 1, 1, 1]);
  const drink = new THREE.AnimationClip('drink', 1, [1, 2, 3, 4, 5, 6].map(keys));
  return { scene, animations: [drink] };
}

const slots = Object.fromEntries(
  ['flesh', 'glow_bio', 'shell', 'membrane'].map((s) => [s, named(s)]),
) as unknown as MaterialLibrary['slots'];
const skin = named('membrane');
const entry = { motion: {} } as unknown as ManifestEntry;
const calm: Drive = createDrive();

describe('the parts', () => {
  it('merges thirteen meshes into one per material, and writes where the nodes move', () => {
    const { scene } = pores();
    const merged = mergeByMaterial(scene, (mesh) => slots[(mesh.material as THREE.Material).name as 'flesh']);
    expect(merged.meshes).toHaveLength(2);
    const [flesh] = merged.meshes as [THREE.Mesh];
    const before = new THREE.Box3().setFromBufferAttribute(
      (flesh.geometry.getAttribute('position') as THREE.BufferAttribute).clone(),
    );
    scene.getObjectByName('pore_6')?.scale.setScalar(3);
    merged.write();
    const after = new THREE.Box3().setFromBufferAttribute(
      flesh.geometry.getAttribute('position') as THREE.BufferAttribute,
    );
    expect(after.max.y).toBeGreaterThan(before.max.y);
    merged.dispose();
  });

  it('wears the creature’s skin on its membrane, casts a shadow only there, and ripples as it loops', () => {
    const { scene, animations } = pores();
    scene.add(new THREE.Mesh(new THREE.SphereGeometry(0.5, 6, 4), named('membrane')));
    const part = createPart('absorption_pores', 'front', { scene, animations, entry }, { slots, skin });
    const materials = part.root.children.map((m) => (m as THREE.Mesh).material);
    expect(materials).toEqual(expect.arrayContaining([slots.flesh, slots.glow_bio, skin]));
    expect(part.calls).toBe(3 + 1);

    const flesh = part.root.children.find((m) => (m as THREE.Mesh).material === slots.flesh) as THREE.Mesh;
    const size = () =>
      new THREE.Box3()
        .setFromBufferAttribute(flesh.geometry.getAttribute('position') as THREE.BufferAttribute)
        .getSize(new THREE.Vector3()).y;
    part.pose(0, false, calm);
    expect(part.root.scale.x).toBeLessThan(0.01);
    const rest = size();
    // Half a loop: the pores open wide; the part has grown by then.
    part.pose(
      (PART_LOOPS.drink?.seconds as number) / 2 / (PART_LOOPS.drink?.rate(calm) as number),
      false,
      calm,
    );
    expect(size()).toBeGreaterThan(rest * 1.1);
    part.pose(GROW_SECONDS, false, calm);
    expect(part.root.scale.x).toBeCloseTo(1);
    part.dispose();
  });

  it('draws what grows at rank II and III only from that rank', () => {
    const { scene, animations } = pores();
    const shell = new THREE.Group();
    shell.name = 'rank_3';
    shell.position.set(0, 0.5, 0);
    shell.add(new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.4, 0.1), named('shell')));
    scene.add(shell);
    const part = createPart('absorption_pores', 'front', { scene, animations, entry }, { slots, skin });
    const mesh = part.root.children.find((m) => (m as THREE.Mesh).material === slots.shell) as THREE.Mesh;
    const height = () =>
      new THREE.Box3()
        .setFromBufferAttribute(mesh.geometry.getAttribute('position') as THREE.BufferAttribute)
        .getSize(new THREE.Vector3()).y;
    part.pose(0.3, false, calm);
    expect(height()).toBeLessThan(0.001);
    part.rank(2);
    expect(height()).toBeLessThan(0.001);
    part.rank(3);
    expect(height()).toBeCloseTo(0.4);
    part.pose(0.3, false, calm);
    expect(height()).toBeCloseTo(0.4);
    part.dispose();
  });

  it('stands in a placeholder for a model not made yet, grown at once with reduced motion', () => {
    const part = createPart('camouflage_skin', 'skin', null, { slots, skin });
    expect(part.placeholder).toBe(true);
    expect(part.calls).toBe(1);
    part.pose(0, true, calm);
    expect(part.root.scale.x).toBe(1);
    part.dispose();
  });

  it('turns its loops at the pace the creature sets: the pores drink fast after a meal', () => {
    const turned = (drive: Drive) => {
      const { scene, animations } = pores();
      const part = createPart('absorption_pores', 'front', { scene, animations, entry }, { slots, skin });
      part.pose(0.2, false, drive);
      const node = scene.getObjectByName('pore_1') as THREE.Object3D;
      const scale = node.scale.y;
      part.dispose();
      return scale;
    };
    // A fifth of a second in: at rest the pores have barely opened, just fed they are well on their way.
    expect(turned({ ...calm, fed: 1 })).toBeGreaterThan(turned(calm) + 0.05);
  });

  it('plays a one-off clip on its cue, over the cue’s seconds, and holds the charge until the next', () => {
    const { scene, animations } = pores();
    const swell = (name: string, to: number) =>
      new THREE.AnimationClip(name, 1, [
        new THREE.VectorKeyframeTrack('pore_1.scale', [0, 1], [1, 1, 1, to, to, to]),
      ]);
    animations.push(swell('charge', 2), swell('brace', 0.5));
    const part = createPart('absorption_pores', 'front', { scene, animations, entry }, { slots, skin });
    const pore = () => (scene.getObjectByName('pore_1') as THREE.Object3D).scale.y;
    part.pose(GROW_SECONDS, false, calm);
    part.play('charge', 2);
    part.pose(1, false, calm);
    expect(pore()).toBeCloseTo(1.5, 1);
    part.pose(5, false, calm);
    expect(pore()).toBeCloseTo(2, 1);
    part.play('brace');
    part.pose((PART_ONCE.brace as number) / 2, false, calm);
    expect(pore()).toBeCloseTo(0.75, 1);
    // Done, and not held: the loop is back.
    part.pose(PART_ONCE.brace as number, false, calm);
    expect(pore()).toBeGreaterThan(0.9);
    part.dispose();
  });
});
