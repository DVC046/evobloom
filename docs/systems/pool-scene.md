# The pool on screen

What a run draws in the canvas of client.md: the creature, the pool round it, and all that lives and grows there.

## The creature and the pool

**The creature**, `src/game/creature/` (ADR 0016): drawn only, it reads `view` and never writes to the world.

- `feel.ts`: `FEEL` is the one table to tune (turn, stretch, lean, breath, stroke, blend); `feelStep` moves the numbers once a
  frame, the same at any frame rate; `shapeOf` keeps the volume. Reduced motion only turns and fades between clips.
  **By its build** (`FEEL.build`, `tuneOf`): the creature's derived stats, never a mutation's id, set factors of the plain feel,
  every frame from `world.creature`; the sheet derives them from its parts. A burst past top speed also stretches it by `past`
  per share beyond. Filmed beside the bare body: `pnpm e2e creature -g "own way"` (`creatures-feel-left`, `-right`).

  | Stat (part) | stretch, squash | lean | sway rate · damping | turn lag | breath depth · length |
  | ----------- | --------------- | ---- | ------------------- | -------- | --------------------- |
  | armour 10, in proportion below (plates) | × 0.5 | × 0.55 | × 0.75 · × 1.8 | × 1.8 | × 0.6 · × 1.4 |
  | burst (tail) | × 1.25, + 0.3 past top speed | | | | |
  | magnet (pores) | | | | | × 1.5 · |
  | regen (cells) | | | | | · × 0.7 |
  | pulse (electric membrane) | | | × 1.45 · × 0.75 | | |
  | camouflage (skin) | | × 0.8 | | | × 0.5 · |
- `model.ts` loads the body's `asset`, dresses its nodes in the material slots and poses the clips. `stateOf` picks the clip:
  `idle`, `swim`, `dissolve` when the run ended `died`. `startAct` plays `feed`, `hurt` or `evolve` once.
- `parts.ts` (ADR 0015): each grown mutation's `part.asset` by the manifest, hung on the body's `socket_<name>` and grown in over
  `GROW_SECONDS`; a model not made yet (or one that fails to load) is a placeholder, a small ball in `flesh`. `mergeByMaterial`
  makes one mesh per material of the glb: the glb stays a template posed by its clips and motions, and its few hundred vertices are
  written where the nodes put them once a frame. So the pores cost 2 draw calls, not 13. Membrane meshes wear the creature's `skin`
  (they flash with it) and alone cast a shadow. Two skin parts (the plates, camouflage's patches) hang on `socket_skin` together. A
  part's `rank_<n>` nodes (assets.md#ranks) are shrunk to a point until its mutation reaches rank n (`Part.rank`, from
  `Grown.rank`). Budgets: `PART_CALLS` (4: three slots and the skin's shadow) a part, `CREATURE_CALLS` (24) with all six; the
  Blob costs 7 and the six parts 16. `shown.ts` gives the dev handle `creature()`: the draw calls of the body, of each part, and
  both budgets.
- `drive.ts`: the parts' clips follow the creature by the contract's clip names, never a mutation's id. `PART_LOOPS` loop at a
  pace the `Drive` sets: `beat` (the tail) with the share of top speed, `drink` (the pores) fast for `FED_SECONDS` after a meal,
  `fade` (camouflage's patches) only as the veil rises. `PART_ONCE` play on cues: `brace` when hurt, `mend` on a heal, `charge`
  over the pulse's charging steps (held until `discharge` on `pulse_fired`), `burst` for as long as a burst lasts (`burstWatch`:
  a burst has no event). A one-off sets the part's loops aside while it plays.
- `/?creatures=<page>&rank=<1–3>` (development; `CreatureSheet.tsx`, `sheet.ts`): every set of the six parts on the body, eight a
  page (8 pages, the fewest parts first), at that rank, swimming in place through a scripted round of `SCRIPT` (a meal, a hit, a
  heal, the pulse, a burst; speed and veil rise and fall). The creature with the most parts tells the dev handle its cost; the
  stage's `data-ready` is true once every part is on. `pnpm e2e creature` shoots each page at rank I and III, and still.

**The pool**, `src/rendering/pool/`: `layout.ts` places the kit's pieces on a `PoolMap` as plain data (the same map always looks the
same; a shoal on every shallow cell; fronds beside rocks and vents in their corners, never on a marked cell; `RIM` rows of rock round the map, plain slabs behind), `kit.ts` loads its models
(`rendering/models.ts`: any glb by the manifest, freed with its canvas), `Pool.tsx` draws one instanced mesh per look and slot,
filled with the pieces round the view (`patchFor`, again after 2 u): the cost does not grow with the map.

## Organisms and food

`src/game/organisms/` and `src/game/food/` draw what lives and grows in the pool, read from the world by reference once a frame.

- `life.ts`: `useLife(world)` loads one **herd** per organism kind and per resource, sized to the most of each that can live at
  once (game-core's `mostAlive`: as many as now, the population's `max`, what events bring, a divider's `cap`) and 8 dissolving, and the
  Genesis Node on the map's goal (`GOAL_ASSET`). A model not made yet is a placeholder: a low ball in `flesh`.
- `herd.ts`: one instanced mesh per node and slot of a model, so draw calls grow with the kinds, never the numbers. The glb stays a
  template: posed for each instance by its clips and motions, each mesh's place written into the instance. Eyes and lights cast no shadow.
  A herd with nothing in view draws nothing.
- `view.ts`: the camera's frustum, once a frame; an organism out of it (with a margin of 1 u) is neither posed nor drawn. No level of
  detail: from above, all in view is about equally far.
- `glow.ts`: the glow slots again, lit by the instance's own `instanceGlow` attribute instead of the library's one level per slot:
  one hunter's warning lights that hunter only. `flash.ts` does the same for a hit: the body turns to the danger colour by its own
  `instanceFlash` and fades over `BODY.hurt.flash`, like the creature's. A new stun flashes the same, hurt or not (the pulse).
- `states.ts` picks the clip by the world's state, by the contract's names, never by id: `swim` (or `drift`) at ease; `warn` stretched
  to the data's `warn` steps, its `glow_danger` from 0.45 to full; `lunge` by how far along its reach; `bite` over `BITE_STEPS`; the danger
  dark again over `COOL_SECONDS`; `stunned`; `flee` while it asks for over ¾ of its top speed (wandering and schooling ask for half);
  `shimmer` for 0.8 s in every 4 at ease, its glow swelling; what bursts on touch `swell`s over its `onTouch.warn` steps (lit like a
  warning, and the effects' `fx_warn` follows it: `warningIn`), then `burst`s in `BURST_SECONDS`, holds flat while its cloud lasts and `regrow`s over its last `REGROW_SECONDS` (at most half the
  cloud), its danger going dark, so it never pops back;
  the dead `dissolve`, or without the clip (the four smaller kinds) shrink away over the same `DISSOLVE_SECONDS`, then go. Loops last
  `LOOP_SECONDS`; reduced motion holds them and leaves out the shimmer, never a warning.
- A `divided` event (`Organisms.tsx`): the cell that divided plays `divide` over `DIVIDE_SECONDS`, turned so that its bud is drawn out
  toward the new half, which is hidden until then.
- Food: a bite plays `bitten` and hides its share of the model's nodes (the algae's fronds, in order); eaten food keeps its stump, or
  is gone until it grows back when it has no nodes.
- The Genesis Node (`GenesisNode.tsx`): `dormant`; `waking` by the hold's share once the last step comes up, eased, closing when the
  creature leaves the light; `awake` once the run is won. `cutaway.ts` leaves out what of it stands between the camera and the
  creature, in a circle a little wider than its body, whatever the model or its pose.

`pnpm e2e life` shoots the pool with its life (`e2e-life-start`), a predator halfway through its warning (`e2e-life-warning`), the creature
behind the closed node (`e2e-life-node`), a film of a bitten hunter (`e2e-life-hurt`) and, at step 1200, the pool's most crowded place
within the draw budget (`e2e-life-crowd`).

## The result stage

`rendering/stage/` (M4.B1): the result screen's own lazy canvas (`StageCanvas`, `data-ready` once every part is on). The run's
creature, the body at its size class with the parts it grew (`RunResult.mutations[].id`), idles and turns on the silt; the camera
stands at a pitch of 28° (a portrait, not the game's map) and holds a sphere round what shows (`layout.ts`: `heldOf`,
`distanceOf`, any window shape); fog fades the silt into the water, so there is no edge. **Won:** the Genesis Node behind it plays
`awake` (a 6 s loop), its core's lamp lit. **Died:** 22 `glow_bio` motes leave the body, spiral up and shrink away (`moteAt`), the
core's lamp dim and green. **Quit:** the creature alone. Reduced motion holds it still. `pnpm e2e stage --all` shoots
`e2e-stage-goal` and `e2e-stage-died` from a sample result handed to the flow store. The results screen (`ui/screens/results/`) shows it.

## Portraits

`rendering/portrait/`: still pictures of a creature or of any model, 192 px on a transparent ground, for cards and lists.

- **Ask** with `usePortraits(specs, after?)`: a url each, undefined until drawn and for good without 3D, so show a still, an icon or a
  silhouette meanwhile. `spec.ts`: `creaturePortrait(body, mutations, sizeClass, { colour, offered })` (`offered` is grown and the
  picture close to it), or `{ kind: 'model', asset }` for an organism, a resource, the Node. No three.js is needed to ask.
- **The studio** (`studio.ts`) draws each picture once and keeps the 128 asked for last, as data urls: nobody frees them. It opens the
  drawer when needed and closes it after 20 idle seconds, since a phone has few WebGL contexts.
- **The drawer** (`drawer.ts`, in the three chunk): one renderer, white light, each model loaded once and its shaders compiled together
  (`compileAsync`), a creature put together for its picture and taken apart. Sixteen pictures share a sheet, read back once: a read waits for the
  graphics card. It draws some 12 ms at a time. A new colour: a line in its `COLOURS`.
  three leaves out of a frame a mesh whose shader another model's `compileAsync` is still building (a pipeline is shared, and each
  waits only for those it began): a picture is drawn again, 16 ms later and up to 60 times, until its draw calls reach one per mesh
  in view plus the empty frame's. Without it the Spore Drifter and the Basic Predator came out empty in the Archive (M5.B2).
- **The mutation cards** show the kit's still, then, 0.7 s after they rise, the part on the creature as it is.
- **Two renderers live at once** here: a renderer frees only its own copy of a texture (`releaseTextures`), never `texture.dispose()`.

`/?portraits` (development) draws fifty, timed; `pnpm e2e portrait`. On the desktop here fifty take 0.1–0.3 s with their models there,
0.7–1.3 s the first time; with the processor slowed four times 0.7–1.2 s and 2.5–3.2 s. A real phone: M4.G1.
