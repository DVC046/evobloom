// Everything alive or edible in a run's pool, loaded once for its world: one herd per organism kind and per
// resource, sized to how many the world holds, and the Genesis Node on the goal. A kind whose model is not
// made yet stands in as a placeholder, so nothing in the pool is ever unseen.

import { mostAlive, type World } from '@eb/game-core';
import { type AssetManifest, MODELS_URL } from '@eb/pipeline/manifest';
import { useCallback } from 'react';
import { type MaterialLibrary, useMaterials } from '../../rendering/materials/library';
import { loadGlb, loadManifest, useLoaded } from '../../rendering/models';
import { type Cutaway, createCutaway } from './cutaway';
import { createFlashSlots } from './flash';
import { createInstanceGlow, type GlowMaterials } from './glow';
import { createHerd, type Herd, placeholderScene } from './herd';

/** The goal's model: the map's goal is where the Genesis Node stands. */
export const GOAL_ASSET = 'genesis_node';

export interface Life {
  /** By organism id. */
  readonly organisms: ReadonlyMap<string, Herd>;
  /** By resource id. */
  readonly food: ReadonlyMap<string, Herd>;
  readonly node: Herd;
  /** The window through the node to the creature. */
  readonly cutaway: Cutaway;
  /** The ids drawn as placeholders. */
  readonly placeholders: readonly string[];
  dispose(): void;
}

interface Want {
  asset: string;
  capacity: number;
  shadows: boolean;
  /** Its materials: the library's, or their like with a flash or a window. */
  slots: MaterialLibrary['slots'];
  glows: GlowMaterials;
  flashes?: boolean;
}

/** More of a kind than can live at once: the dead are drawn while they dissolve. */
const DISSOLVING = 8;

const tally = (ids: readonly string[]) => {
  const counts = new Map<string, number>();
  for (const id of ids) counts.set(id, (counts.get(id) ?? 0) + 1);
  return counts;
};

async function loadHerd(
  manifest: AssetManifest,
  { asset, ...options }: Want,
  signal: AbortSignal,
): Promise<{ herd: Herd; placeholder: boolean }> {
  const entry = Object.hasOwn(manifest.assets, asset) ? manifest.assets[asset] : undefined;
  const file = entry?.models[0]?.file;
  if (!entry || !file) {
    const scene = placeholderScene(options.slots);
    return {
      herd: createHerd({ entry: null, scene, animations: [], ...options }),
      placeholder: true,
    };
  }
  const { scene, animations } = await loadGlb(`${MODELS_URL}${file}`, signal);
  return {
    herd: createHerd({ entry, scene, animations, ...options }),
    placeholder: false,
  };
}

async function loadLife(world: World, slots: MaterialLibrary['slots'], signal: AbortSignal): Promise<Life> {
  const manifest = await loadManifest(signal);
  const glow = createInstanceGlow();
  const flash = createFlashSlots(slots);
  const cutaway = createCutaway({ ...slots, ...glow.slots });
  const plain = { slots, glows: glow.slots };
  const flashing = { slots: flash.slots, glows: glow.slots, flashes: true };
  const windowed = { slots: cutaway.slots, glows: cutaway.slots };
  const organisms = mostAlive(world);
  const food = tally(world.food.kinds.map((k) => k.id));
  const assetOf = (map: ReadonlyMap<string, { asset: string }>, id: string) => map.get(id)?.asset ?? id;
  const herds: Herd[] = [];
  const free = () => {
    for (const owned of [...herds, glow, flash, cutaway]) owned.dispose();
  };
  const load = async (want: Want) => {
    const loaded = await loadHerd(manifest, want, signal);
    herds.push(loaded.herd);
    return loaded;
  };
  try {
    const kinds = [...organisms];
    const foods = [...food];
    const [living, eaten, node] = await Promise.all([
      Promise.all(
        kinds.map(([id, capacity]) =>
          load({
            ...{ asset: assetOf(world.content.organisms, id), capacity: capacity + DISSOLVING },
            ...{ shadows: true, ...flashing },
          }),
        ),
      ),
      Promise.all(
        foods.map(([id, capacity]) =>
          load({ asset: assetOf(world.content.resources, id), capacity, shadows: false, ...plain }),
        ),
      ),
      load({ asset: GOAL_ASSET, capacity: 1, shadows: true, ...windowed }),
    ]);
    const placeholders = [
      ...kinds.filter((_, i) => living[i]?.placeholder).map(([id]) => id),
      ...foods.filter((_, i) => eaten[i]?.placeholder).map(([id]) => id),
      ...(node.placeholder ? [GOAL_ASSET] : []),
    ];
    return {
      organisms: new Map(kinds.map(([id], i) => [id, living[i]?.herd as Herd])),
      food: new Map(foods.map(([id], i) => [id, eaten[i]?.herd as Herd])),
      node: node.herd,
      cutaway,
      placeholders,
      dispose: free,
    };
  } catch (error) {
    // What loaded before the failure goes with it.
    free();
    throw error;
  }
}

const disposeLife = (life: Life) => life.dispose();

/** The pool's life for a world, or null while it loads; only inside a GameCanvas. */
export function useLife(world: World): Life | null {
  const { slots } = useMaterials();
  const load = useCallback((signal: AbortSignal) => loadLife(world, slots, signal), [world, slots]);
  return useLoaded(load, disposeLife);
}
