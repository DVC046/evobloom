# Assets

The in-house asset kit, `tools/assetkit` (`@eb/assetkit`): simple low-poly models made from code, on a contract that a
detailed rework keeps (ADR 0005). Headless and isomorphic: no three.js, no `fs`; files are the pipeline's, `tools/pipeline`. The
contract's numbers live in `packages/shared/src/rules/assets.ts`; what a model must respect, in
[the Compendium](../game/compendium/README.md#the-contract-of-every-model).

Not here yet: a rework's source glb (`import:`, with the first rework).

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
- `sockets` are for a `body` only, `socket` for a `part` only (below).
- `detailed: true` marks a rework: `REWORK_BUDGET`'s triangles, the same count of slots.

## Sockets

A body's `sockets: { top: [0, 0.8, 0], rear: { at: [0, 0.4, -0.45], dir: [0, 0.3, -1] } }`: points with a direction, named from
`BODY_SOCKETS`; a bare point has its usual one (`SOCKET_DIRECTION`: `rear` -Z, `left` +X; `skin` and `core` up), and none turns
a quarter or more from it. A part names its one `socket: 'rear'` and is **modelled in the creature's space for the usual
direction** (a tail reaches to -Z). The node `socket_<name>` has the point and the turn from the usual direction: the
client parents the part to it and is done.

`buildAsset` refuses a part that grows into the body: under a quarter of its length out of its origin (`MIN_OUTWARD`; not
for `skin` and `core`). `fitProblems(body, parts)` (their `info`s) names what keeps parts off a body: a socket it lacks, a
part over 1.1 × the body's size on an axis (`PART_ROOM`), a second part on a socket other than `skin`.

## Ranks

A part shows its mutation's rank by **count**: its nodes `rank_2` and `rank_3` (or `rank_<n>_<anything>`, `nodeRank` in
`@eb/shared/rules/assets`) hold what grows at that rank; every other node is rank I. The model is built whole, at rank III; the client
shrinks a node above the mutation's rank to a point (pool-scene.md#the-creature-and-the-pool), and `placeCreature(…, { rank })` leaves it
out of a scene. A rank node that rides a moving piece has that piece's pivot and keys (the tail's fan on `segment_2`). What each rank adds:
the part's Compendium entry.

## Clips and motion

A **clip** is what the simulation's states play (ADR 0016): `clips: { warn: { jaw: [{ t: 0.6, rotate: [0, 0.4, 0], ease:
'out-back' }] } }`, keys per node (`root`: the whole). `t` runs from 0 to 1 and the client stretches the clip. A key sets
`rotate` ([yaw, pitch, roll] in radians), `translate` (u from the pivot) or `scale`, away from rest; `ease` is how it is
reached: `linear` (default), `step`, `out-back`, `bounce`. Easings are baked to LINEAR keys. Every clip keys all that any of
the asset's clips moves, so each makes a whole pose; `idle: {}` is rest.

A **motion** runs for ever, whatever the state: `motion: { stem: { kind: 'sway', period: 3 } }`, period in seconds.

| Kind | Moves | `amount` (default) | `axis` |
| ---- | ----- | ------------------ | ------ |
| `spin` | turns | turns per period, negative the other way (1) | y |
| `pulse` | grows evenly | share it grows (0.1) | none |
| `bob` | up and down about rest | u (0.05) | y |
| `slide` | out and back | u (0.1) | z |
| `sway` | leans to either side | radians (0.1) | z |

In the glb it is the looping animation `motion/<node>`. A motion and a clip on the same channel of a node are refused.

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
**`socket_<name>`** with its turn (the Blob has both a node and a socket `core`). One primitive per slot per node, the material named by
the slot; positions, flat normals, indices; no textures, no extensions; one animation per clip and motion. The root's extras
carry `eb`: id, category, variant, size, slots, nodes, sockets, clips, motion, stats. `readGlb(bytes)` reads it back and measures it.

## The pipeline

`pnpm assets [--force]` builds every `assets/<category>/<id>/asset.ts` (the folder names the id and category; one
`defineAsset` exported; helpers in `assets/lib/`) to `.build/assets/<id>[.<variant>].<hash>.glb` and writes `manifest.json`.
An asset is skipped when nothing it comes from changed: its folder, `assets/lib/`, the kit, the pipeline, `packages/shared`,
gltf-transform. A refused asset fails the command and keeps its last good build. Nothing built is committed.

**The manifest** (`@eb/pipeline/manifest`, browser-safe): per id its contract and its `models`, one per variant with file,
hash, bytes and triangles. `parseManifest(json)`, then `modelUrl(manifest, id, variant?)` (the first variant by default).

**In the client** (`tools/pipeline/src/vite.ts`): the dev server builds the assets at start and when `assets/` or the kit
changes, serves them at `/models/` and sends the page `eb:assets`; `vite build` builds them and copies them to `/models/`.
Hashed glbs are cached for ever, the manifest never.

## The sheet

`pnpm asset <id>` draws `.build/sheets/<id>.png`: the game view (pitch 60°, lens 24°), the front, the wireframe, the numbers
against the budget with every problem in red, a 64 px thumbnail, and each clip and motion as six moments at 64 px in black
and white. Yellow dashes: the declared size; crosses: sockets; squares: pivots. `kit_sample` works too.

`--variant b` another look · `--view game|front|side|top|wire` one view alone, larger · `--baseline` keeps the picture,
`--diff` compares with it. A software renderer: the same model is the same pixels. Colours are flat, from the
client's material table (client.md#rendering); `glow_danger` is lit only in `warn`, `swell`, `lunge`, `bite`, `burst`.

**A scene**, `assets/scenes/<id>.ts`, is one `defineAsset` that places several assets together by calling their `build`:
`pnpm asset pool_module` draws a 16 × 16 module of the pool kit from the game's angle and the top, with nothing drawn over
it, so the panel's colour inside it is a gap; `pool_modules` (`--view top`), every module side by side with its food; `blob_parts`, the Blob bare and with each part, all six at ranks I, II and III, and all six at every size class (its
radii from the body's data). `assets/scenes/place.ts` puts an asset, or a body with its parts at a rank and a scale, into a scene. A scene has no budget and is never built or served.

## The stills

The mutation cards' pictures (compendium/ui-and-audio.md#mutation-cards), shown until the portrait of the part on
the player's own creature is drawn, and where there is no 3D (pool-scene.md#portraits):
`assets/stills.ts` puts each mutation's part at rank III on the start body, all at one scale (round the body with every part on),
each centred on its own part, drawn from the right and a little behind (yaw 70°, pitch 35°) at 128 px. The body is a pale
white silhouette, what the part changes is in colour, the ground transparent. They are committed in
`kit/pictures/<mutation id>.png` (about 2.5 kB each); `assets/stills.test.ts` fails when one is stale, missing or
left over, and `pnpm -F @eb/assets stills` writes them anew after a part or the body changes.

## The pictures

`assets/pictures.ts`, held like the stills: `pic_biome_pools`, a garden and the Node's
chamber from the game's angle, 480 × 240 (`kit/pictures/biomes/`); each organism's silhouette from its portrait's angle,
a white mask at 128 px (`kit/pictures/organisms/`) that `Silhouette` fills.

## The table

`pnpm gen` writes [compendium/assets.md](../game/compendium/assets.md), committed: every asset as it builds now.

## The tests

`assets/assets.test.ts` builds every asset and variant: contract, budget, equal bytes twice, reads back as built.
It holds each part's `socket` against its mutation's data; from above at 64 px each part must change the Blob's outline (on
`rear`, `front`, `left`, `right`) or its look (on the skin, the core or the top) by 4 % of its pixels; and with all six on, at
each rank, from above and the game's view, each part keeps 80 % of the pixels it shows alone (a pixel is hidden when another part
changes a channel by more than 40: less is a neighbour's edge or a tint through the membrane). Adding parts only hides more, so all six
are the worst of every combination. Of any two organisms, the outlines from above, each framed alike in 64 px (no size, no
colour), share under 75 % of what they cover together (`EB_SHARES=1` prints both tables). `assets/lib/skin.ts` lays pieces on the Blob's skin.
`pnpm -F @eb/pipeline exec vitest run`: the build, the manifest, serving, the sheet. `pnpm -F @eb/assetkit exec vitest run`: the primitives (closed, outward, volume, byte-stable), the transforms, flat normals,
every refusal's sentence, the variants; the sample builds twice to equal bytes (size and hash pinned: a changed pin means
every asset's bytes change) and reads back as built.
