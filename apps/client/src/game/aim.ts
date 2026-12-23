// Where a place in the window lies in the pool: through the camera onto the level of the creature's middle
// (docs/systems/input.md#using-it).
import * as THREE from 'three/webgpu';
import type { Vec } from '../input/controls';

/** The canvas in the window, in client pixels. */
export interface CanvasBox {
  left: number;
  top: number;
  width: number;
  height: number;
}

const ray = new THREE.Raycaster();
const ndc = new THREE.Vector2();
const level = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const hit = new THREE.Vector3();

/** The point `height` u above the floor under a client pixel, x east and y south; null when it sees none. */
export function poolPoint(
  camera: THREE.Camera,
  box: CanvasBox,
  clientX: number,
  clientY: number,
  height: number,
): Vec | null {
  if (box.width <= 0 || box.height <= 0) return null;
  ndc.set(((clientX - box.left) / box.width) * 2 - 1, 1 - ((clientY - box.top) / box.height) * 2);
  ray.setFromCamera(ndc, camera);
  level.constant = -height;
  return ray.ray.intersectPlane(level, hit) ? { x: hit.x, y: hit.z } : null;
}
