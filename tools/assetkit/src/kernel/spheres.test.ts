import { describe, expect, it } from 'vitest';
import { hashMesh, toMesh, triangleCount } from './mesh';
import { blob, icosphere } from './spheres';
import { length } from './vec';

describe('the icosphere', () => {
  it.each([
    [0, 20],
    [1, 80],
    [2, 320],
  ])('detail %i: closed, outward, %i triangles, every point on the sphere', (detail, triangles) => {
    const mesh = icosphere(2, detail);
    expect(mesh.isWatertight()).toBe(true);
    expect(mesh.facesPointAwayFrom([0, 0, 0])).toBe(true);
    expect(triangleCount(toMesh(mesh))).toBe(triangles);
    for (const p of mesh.positions) expect(length(p)).toBeCloseTo(2, 12);
    expect(hashMesh(toMesh(icosphere(2, detail)))).toBe(hashMesh(toMesh(mesh)));
  });

  it('nears a sphere with detail, and refuses a detail that is not one', () => {
    expect(icosphere(1, 3).volume() / ((4 / 3) * Math.PI)).toBeGreaterThan(0.98);
    expect(() => icosphere(1, 1.5)).toThrow("an icosphere's detail is a whole number from 0 to 4, not 1.5");
    expect(() => icosphere(1, 9)).toThrow('not 9');
  });
});

describe('the blob', () => {
  it('is closed, stands on the floor and fills exactly its width and height', () => {
    const mesh = blob(0.5, { height: 0.7, belly: 0.3 });
    expect(mesh.isWatertight()).toBe(true);
    expect(mesh.facesPointAwayFrom([0, 0.21, 0])).toBe(true);
    const { min, max } = mesh.bounds();
    [-0.5, 0, -0.5].forEach((v, k) => {
      expect(min[k]).toBeCloseTo(v, 12);
    });
    [0.5, 0.7, 0.5].forEach((v, k) => {
      expect(max[k]).toBeCloseTo(v, 12);
    });
    const widest = mesh.positions.find((p) => p[0] > 0.5 - 1e-9);
    expect(widest?.[1]).toBeCloseTo(0.21, 12);
  });

  it('refuses a belly outside it and too little detail', () => {
    expect(() => blob(1, { belly: 1 })).toThrow("a blob's belly is between 0 and 1, not 1");
    expect(() => blob(1, { detail: 0 })).toThrow('a blob has at least detail 1');
  });
});
