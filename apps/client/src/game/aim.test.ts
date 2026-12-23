import * as THREE from 'three/webgpu';
import { describe, expect, it } from 'vitest';
import { poolPoint } from './aim';

describe('the aim through the camera', () => {
  const box = { left: 10, top: 20, width: 400, height: 800 };
  const camera = new THREE.PerspectiveCamera(24, box.width / box.height, 1, 200);
  camera.position.set(5, 30, 7 + 17);
  camera.lookAt(5, 0, 7);
  // The creature a little above the middle, as upright phones have it.
  camera.setViewOffset(box.width, box.height, 0, 64, box.width, box.height);
  camera.updateMatrixWorld();

  it('is the inverse of the picture', () => {
    for (const [x, y, z] of [
      [5, 0, 7],
      [3, 0.5, 9],
      [7.5, 0.7, 2],
    ] as const) {
      const p = new THREE.Vector3(x, y, z).project(camera);
      const px = box.left + ((p.x + 1) / 2) * box.width;
      const py = box.top + ((1 - p.y) / 2) * box.height;
      const at = poolPoint(camera, box, px, py, y);
      expect(at?.x).toBeCloseTo(x, 5);
      expect(at?.y).toBeCloseTo(z, 5);
    }
  });

  it('is nowhere without a canvas', () => {
    expect(poolPoint(camera, { ...box, width: 0 }, 0, 0, 0)).toBeNull();
  });
});
