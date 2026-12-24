// The kit's pictures (docs/game/compendium/ui-and-audio.md#pictures), rendered by the asset pipeline
// (`pnpm -F @eb/assets stills`: assets/stills.ts, assets/pictures.ts) and committed here:
// - `<mutation id>.png`: each mutation's part on a silhouette of the Blob, shown until the portrait is drawn
//   (docs/systems/pool-scene.md#portraits); small enough to be inlined into the bundle;
// - `biomes/<biome id>.png`: an open biome's picture (`pic_biome_pools`), a render of its modules from above;
// - `organisms/<organism id>.png`: an organism's silhouette (`pic_archive_empty`), a mask `Silhouette` fills.
const url = (files: Record<string, string>) =>
  new Map(Object.entries(files).map(([file, at]) => [file.replace(/^.*\/(.*)\.png$/, '$1'), at]));
const STILLS = url(import.meta.glob<string>('./*.png', { eager: true, query: '?url', import: 'default' }));
const BIOMES = url(
  import.meta.glob<string>('./biomes/*.png', { eager: true, query: '?url', import: 'default' }),
);
const ORGANISMS = url(
  import.meta.glob<string>('./organisms/*.png', { eager: true, query: '?url', import: 'default' }),
);

/** The picture of a mutation's part, by the mutation's id; none for one that has no still yet. */
export function partPicture(mutation: string): string | undefined {
  return STILLS.get(mutation);
}

/** An open biome's picture, by the biome's id; a biome to come has only its outline (`BiomeShape`). */
export function biomePicture(biome: string): string | undefined {
  return BIOMES.get(biome);
}

/** The mask of an organism's silhouette, by the organism's id. */
export function organismMask(organism: string): string | undefined {
  return ORGANISMS.get(organism);
}

export const PICTURE_IDS: readonly string[] = [...STILLS.keys()].sort();
export const BIOME_PICTURE_IDS: readonly string[] = [...BIOMES.keys()].sort();
export const SILHOUETTE_IDS: readonly string[] = [...ORGANISMS.keys()].sort();
