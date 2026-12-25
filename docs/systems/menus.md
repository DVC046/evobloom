# The menus

The screens round a run, `apps/client/src/ui/screens/`: what each holds is docs/game/13-ui-ux.md#screens; the shell, the
flow store and the results are client.md. All but the title and Settings are lazy chunks, since they read the content.

**The way.** The title plays at once or opens `main`; the main screen opens the Archive, Research, Collection and Biomes, which go back to it, as do
the results. Escape is the back button. Each screen reads `currentProfile()` as it opens and shows the profile that `changeProfile` answers with.

**The keys.** `app/focus.ts`: a screen come back to gives the focus to the door it was left by (`doorTo`, `useDoorBack`), else the shell takes it, so Tab
begins at the top. A single choice (`OptionGroup`) is one stop of Tab, the arrows choose. A question takes the focus and Escape takes it back first.
A view with nothing to press is itself a stop, so that the arrows scroll it. Words for a screen reader alone: `.eb-spoken`.

**Main**, `main/`: the result's stage (pool-scene.md#the-result-stage, outcome `quit`: the creature alone) with `shownOf(profile)`: the
favourite, else the newest species, else the bare body.

**Collection**, `collection/`: one `View` at a time (the list, one species, the list to pick from, two side by side), a step back
by `backFrom`; the keys go on from the card they came by. The favourite comes first, then the newest. `parts.ts` also makes the portrait of a species
(`portraitOf`) and the ranks two of them have (`compare`). `SpeciesName.tsx` is the name field here and on the results.

**Biomes**, `biomes/`: the content's `available` biomes with their picture, then `LOCKED_BIOMES` (`ui/kit/pictures/biomes.tsx`), those to come: only an outline and a name (`ui.biomes.<id>`), no
content. When a biome's data arrives, take it out of `LOCKED_BIOMES`; its outline is found by its id, its picture comes from `assets/pictures.ts`.

**Archive**, `archive/`: four tabs (`TABS`), the food that is a discovery with the organisms; a hidden synergy is there once found. A found entry
opens to its portrait, biomes, facts and relations (`relationsOf`: what eats what by `mayEat`, what leans the offer, what grows together, what an
event brings), naming only what was found; the rest show their silhouette (organisms) or a dim icon, and their clue. With Field Notes bought
(`preciseIn`, by the node's kind) `notesOf` adds where and when, from the content alone: the module roles densest in the marker of its home
(game-core's `HOMES`) or spot, the events that bring it, an event's first second, the research that opens a mutation. It opens from the main
screen and the results, and goes back to the main screen.

**Research**, `research/`: a node is bought on a second press; the starting adaptation is chosen in its node, first once bought.

`pnpm e2e collection --all` (main, collection, biomes), `pnpm e2e archive --all` and `pnpm e2e research --all`.

## Accessibility

`pnpm e2e a11y --all` (`a11y.spec.ts`, `fixtures/a11y.ts`) goes through every menu and a run by the keyboard alone, and `accessible(page, where)`
checks each screen: axe's rules, targets of 44 px, no words cut or out of the window. Again with the largest text, in English and in the pseudo-locale,
at 360 × 640 on the phone. A new screen joins its way there. `enter(id)` tabs to a control, wants its focus ring and presses it;
`giveProfile` with `RICH` (`fixtures/profile.ts`) fills every screen.

Two of axe's rules are off, on purpose: `meta-viewport` (the page does not pinch-zoom, since the same fingers steer; the text size is a setting) and
`page-has-heading-one`. axe cannot measure text over a gradient or the pool: `ui/kit/contrast.test.ts` holds the tokens' contrast.
