# The menus

The screens round a run, `apps/client/src/ui/screens/`: what each holds is docs/game/13-ui-ux.md#screens; the shell, the
flow store and the results are client.md. All but the title and Settings are lazy chunks, since they read the content.

**The way.** The title plays at once or opens `main`; the main screen opens Research, Collection and Biomes, which go back to it, as do
the results. Escape is the back button. Each screen reads `currentProfile()` as it opens and shows the profile that `changeProfile` answers with.

**Main**, `main/`: the result's stage (pool-scene.md#the-result-stage, outcome `quit`: the creature alone) with `shownOf(profile)`: the
favourite, else the newest species, else the bare body. The Archive's door is closed until M4.C2 (`DOORS`).

**Collection**, `collection/`: one `View` at a time (the list, one species, the list to pick from, two side by side), a step back
by `backFrom`; the keys go on from the card they came by. The favourite comes first, then the newest. `parts.ts` also makes the portrait of a species
(`portraitOf`) and the ranks two of them have (`compare`). `SpeciesName.tsx` is the name field here and on the results.

**Biomes**, `biomes/`: the content's `available` biomes with their picture, then `LOCKED_BIOMES` (`ui/kit/pictures/biomes.tsx`), those to come: only an outline and a name (`ui.biomes.<id>`), no
content. When a biome's data arrives, take it out of `LOCKED_BIOMES`; its outline is found by its id, its picture comes from `assets/pictures.ts`.

**Research**, `research/`: a node is bought on a second press; the starting adaptation is chosen in its node, first once bought.

`pnpm e2e collection --all` (main, collection, biomes) and `pnpm e2e research --all`.
