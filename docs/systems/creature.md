# The creature

`packages/game-core/src/creature` and `move`. The design: docs/game/03-creature.md. Why a circle: ADR 0014. Still to come:
feeding, growth, evolution and the offer, stats from mutations (docs/architecture/technical-design.md#the-creature).

## State

`world.creature` (`Creature`), made by `createCreature` from the body's data, at rest in the centre of the start cell;
`createWorld` throws if the body does not fit there.

- `x`, `y` (u), `vx`, `vy` (u per second), `facing` (radians: 0 east, π/2 south), `health`, `sizeClass`.
- `radius`, `speed` (top speed) and `accel` (the most the velocity changes in one step) follow from the size class: change it
  only through `setSizeClass`, which throws on a class the body has not. It does not look at rock: a caller that grows the
  creature checks `fitsAt` first.

## Swimming

`swim` is the creature's line in `SYSTEMS`:

1. The velocity goes toward `moveVector(input) × speed` by at most `accel`: `body.accel` steps from rest to top speed and
   back, twice that to turn round.
2. `moveCircle` moves it against the rock.
3. `facing` follows the velocity left after the rock; under 0.05 u/s it stays. It turns at once; the client smooths it.

## Rock

`move/circle.ts`, for everything round that moves (`Mover`). Off the map is rock.

- **One step moves at most** `MAX_MOVE` (0.25 u, so 15 u/s) or half the radius, whichever is less: nothing tunnels.
- **Sliding:** the circle is pushed out of the deepest contact, again until it is clear, and loses the speed that went into
  the rock. Along a wall it keeps the part of its speed that goes along it; it rounds corners; seams between cells never catch.
- **Never inside:** a move with no clear place after eight pushes is not made, and the speed is lost.
- **Passages:** a body passes a gap no narrower than itself. An overlap under `TOUCH` (1e-6 u) is touching, so an exact fit
  passes, as worldgen's reachability says. In whole cells:

| Gap | Passed by classes |
| --- | ----------------- |
| 1 u | 1 |
| 2 u | 1–3 |
| 3 u | 1–4 |
| 4 u | 1–5 |

## Modules

`module_entered { place, id, role }` when the centre comes into another module, the start's on the first step included;
`place` is the index in `map.modules`. Every entry counts: coming back sends it again.

## Tests

`creature.test.ts`: 20 random maps × 5,000 steps never inside rock (all sizes, every other run at the schema's top speed),
the slide's speed, the table above, top speed and rest, facing, modules.
