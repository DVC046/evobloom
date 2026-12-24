import * as THREE from 'three/webgpu';
import { describe, expect, it } from 'vitest';
import { createView, VIEW_MARGIN } from './view';

describe('the view', () => {
  it('sees what is under the camera and its margin, not what is far off', () => {
    const camera = new THREE.PerspectiveCamera(40, 390 / 844, 0.1, 100);
    camera.position.set(10, 20, 14);
    camera.lookAt(10, 0, 10);
    const view = createView();
    view.update(camera);
    expect(view.sees(10, 10, 0.5)).toBe(true);
    expect(view.sees(40, 10, 0.5)).toBe(false);
    expect(view.sees(10, 60, 0.5)).toBe(false);
    // Its edge: something just past it is still drawn, by its margin.
    let x = 10;
    while (view.sees(x + 0.1, 10, 0)) x += 0.1;
    expect(view.sees(x + VIEW_MARGIN / 2, 10, 0)).toBe(false);
    expect(view.sees(x + VIEW_MARGIN / 2, 10, 1)).toBe(true);
  });
});
