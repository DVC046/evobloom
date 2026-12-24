// What the camera sees this frame: an organism out of view is neither posed nor drawn, so the pool's numbers cost
// nothing past what is on screen. No level of detail: from above, all in view is about equally far.
import * as THREE from 'three/webgpu';

/** Room round each thing (u): the camera may move after the check, and a pose reaches past the radius. */
export const VIEW_MARGIN = 1;

export interface View {
  /** Takes the camera's frustum for this frame. */
  update(camera: THREE.Camera): void;
  /** Is something round of `radius` (u) at (x, z) on the silt in view? */
  sees(x: number, z: number, radius: number): boolean;
}

export function createView(): View {
  const frustum = new THREE.Frustum();
  const matrix = new THREE.Matrix4();
  const sphere = new THREE.Sphere();
  return {
    update(camera) {
      camera.updateMatrixWorld();
      matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
      frustum.setFromProjectionMatrix(matrix, camera.coordinateSystem);
    },
    sees(x, z, radius) {
      sphere.center.set(x, radius, z);
      sphere.radius = radius * 2 + VIEW_MARGIN;
      return frustum.intersectsSphere(sphere);
    },
  };
}
