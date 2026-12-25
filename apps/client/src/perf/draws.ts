// What a frame draws, thing by thing, for an agent (`window.__game.perf.draws()`, docs/systems/performance.md): every
// mesh the last frame could draw, grouped by its name or its parent's, with its instances and whether it throws a
// shadow (then it is drawn twice). The probe counts the calls; this says where they come from.
import type { Object3D } from 'three';

export interface DrawGroup {
  name: string;
  meshes: number;
  instances: number;
  shadows: number;
}

let scene: Object3D | null = null;

/** The canvas's scene, set by the frame probe. */
export function watchScene(root: Object3D | null): void {
  scene = root;
}

type Drawn = Object3D & {
  isMesh?: boolean;
  isInstancedMesh?: boolean;
  count?: number;
  geometry?: { name?: string; index?: { count: number } | null };
  material?: { name?: string; type?: string } | readonly { name?: string; type?: string }[];
};

/** A mesh's name, else its geometry's and material's, else its parent's. */
function nameOf(o: Drawn, path: string): string {
  if (o.name) return o.name;
  const m = Array.isArray(o.material) ? o.material[0] : o.material;
  const parts = [o.geometry?.name, (m as { name?: string } | undefined)?.name].filter(Boolean);
  return parts.length ? parts.join(' · ') : path;
}

/** The visible meshes of the scene now, grouped and sorted by how many there are. */
export function drawGroups(root: Object3D | null = scene): DrawGroup[] {
  const groups = new Map<string, DrawGroup>();
  const visit = (o: Drawn, path: string) => {
    if (!o.visible) return;
    const here = nameOf(o, path);
    if (o.isMesh && !(o.isInstancedMesh && o.count === 0)) {
      const g = groups.get(here) ?? { name: here, meshes: 0, instances: 0, shadows: 0 };
      g.meshes++;
      g.instances += o.isInstancedMesh ? (o.count ?? 0) : 1;
      if (o.castShadow) g.shadows++;
      groups.set(here, g);
    }
    for (const c of o.children) visit(c as Drawn, here);
  };
  if (root) visit(root as Drawn, '(scene)');
  return [...groups.values()].sort((a, b) => b.meshes - a.meshes);
}
