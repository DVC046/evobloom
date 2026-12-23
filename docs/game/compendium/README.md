# Compendium: every asset, now and later

One entry per asset. The game ships to the MVP with **simple low-poly models from code**; this is where their detailed
versions are already designed, so a rework can start from any entry without asking.

| File | Holds |
| ---- | ----- |
| [creature.md](creature.md) | The Primitive Blob and the parts its mutations grow |
| [organisms.md](organisms.md) | The seven organisms of the Primordial Pools |
| [pool.md](pool.md) | Food, terrain, the Genesis Node, props |
| [effects.md](effects.md) | Feeding, growth, the mutation moment, warnings, damage, events |
| [ui-and-audio.md](ui-and-audio.md) | Icons, pictures, sounds |
| [assets.md](assets.md) | Generated (from M0.B2): every asset as it builds now |

## An entry

- **The facts line:** id, category, size, material slots, nodes, sockets and clips. This is the **contract**: the game
  depends on it, and no rework changes it.
- **Now:** how the simple version is built in `assets/<category>/<id>/asset.ts`.
- **Redesign:** what the detailed version should be: forms, materials, motion, one detail with charm.
- **Image prompt:** for an image tool, to find or show the look.
- **3D prompt:** for a text-to-3D or image-to-3D tool; at most 2,000 characters.

`tools/validation` checks that every body, mutation part, organism and resource in the game data has a complete entry.
An asset's spec repeats none of this: it links its entry.

## The contract of every model

- World units (u): a map cell is 1 u. +Y up, **+Z is the front**, the origin at the centre of the footprint on the
  floor (swimmers: at the centre of the body's lowest point).
- **The body and its parts are modelled at size class 1** (the Blob's radius 0.5 u); the client scales the whole
  creature to its size class. Parts fit their **socket** (ADR 0015): a socket is a named point and direction on the
  body; a part's origin sits on it.
- Organisms are modelled at the radius their data gives; resources at theirs.
- Parts that move are separate **named nodes** with their pivot at the joint. Clips carry the names in the facts line; the
  simulation decides when they play, their length follows the data (ADR 0016).
- Materials are slots (docs/game/11-art-direction.md#the-material-slots), never colours.
- Budgets: `ASSET_BUDGET` for the simple version, `REWORK_BUDGET` for the detailed one.

| Category | Now: triangles / slots | Rework: triangles / texture |
| -------- | ---------------------- | --------------------------- |
| body | 800 / 4 | 8,000 / 1024 |
| part | 240 / 3 | 2,000 / 512 |
| organism | 700 / 4 | 5,000 / 1024 |
| resource | 120 / 2 | 600 / 256 |
| terrain | 200 / 2 | 1,200 / 1024 |
| structure | 1,500 / 4 | 10,000 / 2048 |
| prop | 200 / 2 | 1,000 / 512 |

## The style lines

Add them to every prompt, so everything belongs to one world. They are written once, here.

**Image style line**

> Stylized microscopic alien ecosystem, soft rounded organic shapes, translucent glowing membranes, bioluminescent
> cyan-green and warm yellow accents, small biomechanical details grown into living bodies, deep teal water with
> floating motes and soft light from the surface, seen from 60 degrees above, strong readable silhouette, friendly and
> mysterious, clean uncluttered design, no text, no watermark.

**3D style line**

> Stylized game asset for a top-down mobile creature game. Soft rounded simplified forms readable from 60 degrees above
> at small size. Translucent membrane where noted with an inner glow, matte hand-painted base colours with gentle
> gradients, no photorealism, no fine noise. Single object, centred, facing forward, no base, no background, clean closed
> geometry, quad-friendly topology, separate meshes for the named moving parts.

**Avoid (negative prompt):** photorealistic, gore, horror, slimy realism, insects, bacteria photographs, many sharp
spikes, dense surface detail, text, logos, several objects, cropped.

## Reworking an asset

1. Read its entry. Make two or three images with the image prompt; the director picks one.
2. Make the model (a 3D tool with the 3D prompt and the picked image, or by hand). Check the licence of the tool's output;
   note the tool and date in the entry.
3. Fit it to the contract: size, front, origin, sockets, named nodes, clip names, slots. `pnpm asset <id> --diff`
   compares it with the present one at game distance (M0.B2).
4. Keep the source in `assets/<category>/<id>/source/` (Git LFS) and record it in the entry.
5. Run the asset checks and look at it in the game, on a phone. The game code does not change.

Order that pays best: the Primitive Blob and its six parts (the main character), the Genesis Node, the hunters and the
predator, the other organisms, the terrain family, then food and props. Never rework half a family: a detailed tail on
a plain blob looks like a mistake.
