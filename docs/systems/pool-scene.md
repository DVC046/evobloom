# The pool on screen

What a run draws in the canvas of client.md: the creature, the pool round it, and all that lives and grows there.

## The creature and the pool

**The creature**, `src/game/creature/` (ADR 0016): drawn only, it reads `view` and never writes to the world.

- `feel.ts`: `FEEL` is the one table to tune (turn, stretch, lean, breath, stroke, blend); `feelStep` moves the numbers once a
  frame, the same at any frame rate; `shapeOf` keeps the volume. Reduced motion only turns and fades between clips.
- `model.ts` loads the body's `asset`, dresses its nodes in the material slots and poses the clips. `stateOf` picks the clip:
  `idle`, `swim`, `dissolve` when the run ended `died`. `startAct` plays `feed`, `hurt` or `evolve` once.
- `parts.ts` (ADR 0015): each grown mutation's `part.asset` by the manifest, hung on the body's `socket_<name>` and grown in over
  `GROW_SECONDS`; a model not made yet (or one that fails to load) is a placeholder, a small ball in `flesh`. `mergeByMaterial`
  makes one mesh per material of the glb: the glb stays a template posed by its clips and motions, and its few hundred vertices are
  written where the nodes put them once a frame. So the pores cost 2 draw calls, not 13. Membrane meshes wear the creature's `skin`
  (they flash with it) and alone cast a shadow. `PART_LOOPS` loop for ever (`beat`, `drink`); `brace` plays when the creature is
  hurt. A part's `rank_<n>` nodes (assets.md#ranks) are shrunk to a point until its mutation reaches rank n (`Part.rank`, from
  `Grown.rank`). `shown.ts` gives the dev handle `creature()`: the draw calls of the body and of each part.

**The pool**, `src/rendering/pool/`: `layout.ts` places the kit's pieces on a `PoolMap` as plain data (the same map always looks the
same; fronds never on a marked cell; `RIM` rows of rock round the map, plain slabs behind), `kit.ts` loads its models
(`rendering/models.ts`: any glb by the manifest, freed with its canvas), `Pool.tsx` draws one instanced mesh per look and slot.

## Organisms and food

`src/game/organisms/` and `src/game/food/` draw what lives and grows in the pool, read from the world by reference once a frame.

- `life.ts`: `useLife(world)` loads one **herd** per organism kind and per resource, sized to how many the world holds, and the
  Genesis Node on the map's goal (`GOAL_ASSET`). A model not made yet is a placeholder: a low ball in `flesh`.
- `herd.ts`: one instanced mesh per node and slot of a model, so draw calls grow with the kinds, never the numbers. The glb stays a
  template: posed for each instance by its clips and motions, each mesh's place written into the instance. Eyes and lights cast no shadow.
- `glow.ts`: the glow slots again, lit by the instance's own `instanceGlow` attribute instead of the library's one level per slot:
  one hunter's warning lights that hunter only. `flash.ts` does the same for a hit: the body turns to the danger colour by its own
  `instanceFlash` and fades over `BODY.hurt.flash`, like the creature's.
- `states.ts` picks the clip by the world's state, by the contract's names, never by id: `swim` (or `drift`) at ease; `warn` stretched
  to the data's `warn` steps, its `glow_danger` from 0.45 to full; `lunge` by how far along its reach; `bite` over `BITE_STEPS`; the danger
  dark again over `COOL_SECONDS`; `stunned`; the dead `dissolve`, then go. Loops last `LOOP_SECONDS`; reduced motion holds them, never a warning.
- Food: a bite plays `bitten` and hides its share of the model's nodes (the algae's fronds, in order); eaten food keeps its stump, or
  is gone until it grows back when it has no nodes.
- The Genesis Node (`GenesisNode.tsx`): `dormant`; `waking` by the hold's share once the last step comes up, eased, closing when the
  creature leaves the light; `awake` once the run is won. `cutaway.ts` leaves out what of it stands between the camera and the
  creature, in a circle a little wider than its body, whatever the model or its pose.

`pnpm e2e life` shoots the pool with its life (`e2e-life-start`), a predator halfway through its warning (`e2e-life-warning`), the creature
behind the closed node (`e2e-life-node`) and a film of a bitten hunter (`e2e-life-hurt`).
