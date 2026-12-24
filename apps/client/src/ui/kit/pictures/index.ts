// The kit's pictures (docs/game/compendium/ui-and-audio.md#mutation-cards): each mutation's part on a
// silhouette of the Blob, a still the asset pipeline renders (`pnpm -F @eb/assets stills`, assets/stills.ts)
// shown until the portrait is drawn (docs/systems/pool-scene.md#portraits). Small enough to be inlined into the bundle.
const STILLS = import.meta.glob<string>('./*.png', { eager: true, query: '?url', import: 'default' });

const byId = new Map(
  Object.entries(STILLS).map(([file, url]) => [file.replace(/^\.\/(.*)\.png$/, '$1'), url]),
);

/** The picture of a mutation's part, by the mutation's id; none for one that has no still yet. */
export function partPicture(mutation: string): string | undefined {
  return byId.get(mutation);
}

export const PICTURE_IDS: readonly string[] = [...byId.keys()].sort();
