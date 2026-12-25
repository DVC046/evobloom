import * as THREE from 'three/webgpu';
import { describe, expect, it } from 'vitest';
import { piecesOf, revealAll } from './Prepare';

describe('preparing a scene', () => {
  it('shows every object to the compiler, then puts each back as it was', () => {
    const root = new THREE.Group();
    const hidden = new THREE.Mesh();
    hidden.visible = false;
    const culled = new THREE.Mesh();
    const plain = new THREE.Mesh();
    plain.frustumCulled = false;
    root.add(hidden, culled, plain);
    const restore = revealAll(root);
    for (const o of [root, hidden, culled, plain]) {
      expect(o.visible).toBe(true);
      expect(o.frustumCulled).toBe(false);
    }
    restore();
    expect([hidden.visible, hidden.frustumCulled]).toEqual([false, true]);
    expect([culled.visible, culled.frustumCulled]).toEqual([true, true]);
    expect([plain.visible, plain.frustumCulled]).toEqual([true, false]);
  });

  it('compiles the scene by its children, and the meshes of one that holds lights one by one', () => {
    const scene = new THREE.Scene();
    const pool = new THREE.Group();
    pool.add(new THREE.Mesh(), new THREE.Mesh());
    const lit = new THREE.Group();
    const lamp = new THREE.PointLight();
    const floor = new THREE.Mesh();
    const inner = new THREE.Group();
    const stone = new THREE.Mesh();
    inner.add(stone);
    lit.add(lamp, floor, inner);
    scene.add(pool, lit);
    expect(piecesOf(scene)).toEqual([pool, floor, stone]);
  });
});
