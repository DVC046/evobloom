# Lane B · World and art

Everything that is seen in the pool: the asset kit and its pipeline, the creature's body and parts, organisms, food,
terrain, the Genesis Node, effects, ambience, icons and pictures, sound recipes, and the Compendium.

**Owns:** `tools/assetkit/**`, `tools/pipeline/**`, `assets/**`, `packages/shared/src/rules/assets.ts`,
`apps/client/src/rendering/effects/**` and `rendering/pool/**`, `docs/game/compendium/**`,
`packages/game-data/data/sounds`. **Shared hubs:** the material library (`apps/client/src/rendering/materials/`, with lane
C: a new slot is agreed first), `apps/client/src/ui/kit/icons.tsx`.

**The one decision that shapes this lane** (ADR 0005): the models of the MVP are **simple low-poly on purpose**; they may all
be replaced by detailed ones later. So spend the time on what stays: silhouette, size, colour meaning, glow, timing, the
contract (id, front, origin, slots, nodes, sockets, clips), and on a Compendium entry from which someone else can make the
detailed version. Do not spend it on ornament. A model that takes more than a session is too detailed.

**Golden rules that bite here:** headless kit (no three.js); deterministic bytes from named `Rng` forks; slots, never colours;
budgets are tests; warnings are shape and motion first, colour second; effects read events and steps, they never decide.

**Models to look at** (read, never edit): `underkeep/tools/assetkit` and `tools/pipeline` (kernel, spec, clips, sheets, manifest)
are what we need: **port them** (M0.B1, M0.B2) and adapt categories, slots and sockets; `verdant_crown` for the sound recipes.

**Verify:** the asset tests, and your eyes: the one sheet per asset, at game distance (64 px), in black and white for an
organism's warning; then in the game on a phone screenshot. At most three pictures per round.

**Docs you keep:** `docs/systems/assets.md`; the Compendium entry in the same commit as the asset (facts line equals the
file); docs/game/11-art-direction.md when a rule of the look changes.

**Talks to:** A for state names, radii and sockets · C for materials, camera and draw calls · the director for the look, at
the gates.
