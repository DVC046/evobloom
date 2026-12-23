# Assets

The in-house asset kit, `tools/assetkit` (`@eb/assetkit`): simple low-poly models made from code, on a contract that a
detailed rework keeps (ADR 0005). Headless and isomorphic: no three.js, no `fs`; files are the pipeline's (M0.B2). The
contract's numbers live in `packages/shared/src/rules/assets.ts`; what a model must respect, in
[the Compendium](../game/compendium/README.md#the-contract-of-every-model).

Not here yet: clips, motion, the pipeline, sheets and the manifest (M0.B2); parts checked against a body's sockets (M0.B3).

## The kernel

`PolyMesh`: positions and polygon faces, counter-clockwise from outside. Every primitive is closed and welded.

| Primitive | Shape |
| --------- | ----- |
| `blob(r, { height, belly, detail = 2 })` | a squashed sphere on y = 0, its widest point at `belly` (0.4) of its height; 320 triangles |
| `icosphere(r, detail = 1)` | centred; 20 × 4^detail near-equal triangles, no pinched poles |
| `box(size)` · `bevelBox(size, bevel)` | centred; bevelled: 26 faces, 44 triangles |
| `plate(w, d, thickness, bevel?)` | a bevelled slab on y = 0 |
| `prism(outline, height)` | an `[x, z]` outline raised from y = 0; either winding, concave works |
| `lathe(profile, { segments, caps })` | `[radius, y]` points turned around +Y |
| `cylinder(rBottom, rTop, h, segments = 8)` · `cone(r, h, segments)` · `dome(r, { height, segments, rings })` | on y = 0 |

Transforms work in place and chain: `translate`, `scale` (a negative product turns the faces), `rotate(yaw, pitch, roll)`,
`mirror('x')`, `symmetric('x')` (adds its mirror image), `jitter(rng.fork('wear'), amount)` (welded vertices move together,
so it stays closed), `merge(...)`, `ground()`. `toMesh` triangulates with **flat normals**: one plane of light per facet.

## The spec

```ts
export const cell = defineAsset({
  id: 'some_cell',                 // snake_case, never renamed once published
  category: 'organism',            // its budget: ASSET_BUDGET.organism
  size: [0.7, 0.5, 0.7],           // width × height × depth in u
  slots: ['membrane', 'glow_bio'], // every slot it uses, no other
  nodes: { nucleus: [0, 0.2, 0] }, // moving parts and their pivots; `root` is implied
  build({ m, rng, variant }) {
    m.part(blob(0.34, { height: 0.48 }).jitter(rng.fork('skin'), [0.01, 0, 0.01]), { slot: 'membrane' });
    m.part(icosphere(0.1).translate([0, 0.2, 0]), { slot: 'glow_bio', node: 'nucleus' });
  },
});
```

- `tools/assetkit/src/sample.ts` is the whole example (the kit's test asset, not content).
- `rng` is the asset's own stream, `asset/<id>`; every random choice comes from a named fork of it.
- `variants: ['a', 'b']`: looks of one asset on one contract, each built on its own (`buildAsset(asset, { variant })`, the
  first by default) with its own stream `asset/<id>/<variant>`.
- `sockets` are for a `body` only, named from `BODY_SOCKETS`.
- `detailed: true` marks a rework: `REWORK_BUDGET`'s triangles, the same count of slots.

## The checks

`defineAsset` refuses wrong data at once (`AssetSpecError`); `buildAsset` refuses a wrong model (`AssetBuildError`), one
sentence per problem:

- a slot used but not declared, or declared but not used; a node without parts, a part on an unknown node;
- more triangles or slots than the category's budget;
- a model outside its declared size, or under half of it on any axis (`MIN_FILL`); one that would fit turned a quarter is
  told its front is +Z;
- a model that floats: the box is centred on the origin and stands on y = 0. A `part` is different: its origin sits on the
  socket, so only its extent is held to the size, and the model must reach its origin;
- a socket outside the size.

`{ strict: false }` returns the problems with the build instead (for a sheet of what is wrong).

## The glb

`toGlb(built)` gives deterministic bytes (`@gltf-transform/core`): one scene named by the id; its top node `root` with what
does not move on its own; each declared node a child at its pivot, all flat under `root`; each socket an empty child
**`socket_<name>`** (the Blob has both a node and a socket `core`). One primitive per slot per node, the material named by
the slot; positions, flat normals, indices; no textures, no extensions. The root's extras carry `eb`: id, category, variant,
size, slots, nodes, sockets, stats. `readGlb(bytes)` reads it back and measures it.

## The tests

`pnpm -F @eb/assetkit exec vitest run`: the primitives (closed, outward, volume, byte-stable), the transforms, flat normals,
every refusal's sentence, the variants; the sample builds twice to equal bytes (size and hash pinned: a changed pin means
every asset's bytes change) and reads back as built.
