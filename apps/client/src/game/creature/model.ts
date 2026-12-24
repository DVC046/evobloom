// A body's model for the player's creature: its nodes as the glb has them, worn in the canvas's materials,
// and one looping or clamped action per state. Bodies share the contract, so nothing here knows the Blob.
import { MODELS_URL } from '@eb/pipeline/manifest';
import type { MaterialSlot } from '@eb/shared/rules/assets';
import { useCallback } from 'react';
import * as THREE from 'three/webgpu';
import { type MaterialLibrary, useMaterials } from '../../rendering/materials/library';
import { entryOf, loadGlb, loadManifest, useLoaded } from '../../rendering/models';
import { type CreatureState, type Feel, STATES } from './feel';

export interface CreatureModel {
  root: THREE.Object3D;
  /** Half its width at scale 1: the radius it was made for. */
  radius: number;
  /** Its own membrane, so that a flash is its alone; `skin.color` is the creature's colour. */
  skin: THREE.MeshStandardNodeMaterial;
  /** Puts the clips where the feel says, blended by its weights. */
  pose(feel: Feel): void;
  dispose(): void;
}

function meshesOf(root: THREE.Object3D): THREE.Mesh[] {
  const meshes: THREE.Mesh[] = [];
  root.traverse((o) => {
    if (o instanceof THREE.Mesh) meshes.push(o);
  });
  return meshes;
}

export async function loadCreature(
  id: string,
  slots: MaterialLibrary['slots'],
  signal: AbortSignal,
): Promise<CreatureModel> {
  const entry = entryOf(await loadManifest(signal), id);
  const { scene: root, animations } = await loadGlb(`${MODELS_URL}${entry.models[0]?.file}`, signal);
  const meshes = meshesOf(root);
  const skin = slots.membrane.clone();
  for (const mesh of meshes) {
    const named = mesh.material as THREE.Material;
    const slot = named.name as MaterialSlot;
    mesh.material = slot === 'membrane' ? skin : slots[slot];
    // The skin's shadow is the creature's: what lies inside it adds nothing.
    mesh.castShadow = mesh.material === skin;
    named.dispose();
  }
  const mixer = new THREE.AnimationMixer(root);
  const actions = Object.fromEntries(
    STATES.map((state) => {
      const clip = THREE.AnimationClip.findByName(animations, state);
      if (!clip) throw new Error(`the body '${id}' has no clip '${state}'`);
      return [state, mixer.clipAction(clip).play()];
    }),
  ) as Record<CreatureState, THREE.AnimationAction>;
  return {
    root,
    radius: entry.size[0] / 2,
    skin,
    pose(feel) {
      for (const state of STATES) {
        const action = actions[state];
        action.time = feel.clips[state] * action.getClip().duration;
        action.setEffectiveWeight(feel.weights[state]);
      }
      // The feel keeps the time: the mixer only blends.
      mixer.update(0);
    },
    dispose() {
      mixer.stopAllAction();
      mixer.uncacheRoot(root);
      for (const mesh of meshes) mesh.geometry.dispose();
      skin.dispose();
    },
  };
}

const disposeCreature = (model: CreatureModel) => model.dispose();

/** The model of a body's asset, or null while it loads; only inside a GameCanvas. */
export function useCreatureModel(id: string): CreatureModel | null {
  const { slots } = useMaterials();
  const load = useCallback((signal: AbortSignal) => loadCreature(id, slots, signal), [id, slots]);
  return useLoaded(load, disposeCreature);
}
