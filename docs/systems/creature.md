# The creature

`packages/game-core/src/creature` and `move`. The design: docs/game/03-creature.md. Why a circle: ADR 0014. Still to come:
evolution and the offer, stats from mutations (docs/architecture/technical-design.md#the-creature).

## State

`world.creature` (`Creature`), made by `createCreature` from the body's data, at rest in the centre of the start cell;
`createWorld` throws if the body does not fit there.

- `x`, `y` (u), `vx`, `vy` (u per second), `facing` (radians: 0 east, π/2 south), `health`, `mercy`, `safeUntil`, `sizeClass`.
- `biomass` and `energy`: what it ate so far. `diet` and `feedRadius` (u beyond its radius) come from the body.
- `radius`, `speed` (top speed) and `accel` (the most the velocity changes in one step) follow from the size class: change it
  only through `setSizeClass`, which throws on a class the body has not. It does not look at rock: `grow` does.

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

## Feeding

`feed.ts`, in the contacts. Each step the creature takes one bite of every food whose circle meets its reach (`radius +
feedRadius`, the edge included), that is ready (simulation.md#food) and that it may eat. What it may not is passed through.

- **`mayEat(eater, food)`** is the one rule: the food's tag is in the diet, and what has a size class (an organism) is of a
  smaller one. Organisms eat by it too.
- A bite adds its share to `biomass` and `energy` and sends `fed { food, id, tag, biomass, left }`, then
  `energy_collected { amount, total }` when it gave energy, both at the food's place.
- An organism it touches and may eat is absorbed whole: its `yields`, and `eaten { who, by, id, tag, biomass }` in place of `fed`.

## Growth

`creature/grow.ts`, after the effects. With `biomass` at the body's next `growAt` the creature takes the next size class and
sends `grew { sizeClass }` at its place: one class a step, so a great meal grows it over several.

- **Never into rock:** where the larger circle would overlap rock (`fitsAt`) it stays as it is and tries again every step. It
  is not pushed aside, so in a narrow tunnel, or pressed to a wall, it grows once it has swum clear.
- The last class of the body is the ceiling; the schema refuses a body that would pass class 5. Biomass still counts up.

## Health

`damage.ts`. `hurt(world, victim, hit)` is the only way anything (`Living`: the creature, an organism) loses health; it returns
what it took.

- One hit takes at most `MAX_HIT_DAMAGE`, whoever the victim is. After it the victim is safe for its `mercy` steps (the body's
  `invulnerable`): `safeUntil` is the first step it can be hurt again. A hit of 0 does nothing and gives no mercy.
- A hit names the step its warning started (`warned`); one on the player with less than `MIN_WARNING_STEPS` since then throws.
- It sends `damaged { who, by, id, amount, left, angle }` at the victim's place, then `died { who, by, id }` at no health; the
  player's death also ends the run. `who` and `by` are organism indices, the player is `PLAYER` (−1); `id` is the attacker's content id.
- `stun` and `isStunned` work on whatever has a `stunnedUntil`; a shorter stun never cuts a longer one. The creature has none:
  nothing stuns it.

## Modules

`module_entered { place, id, role }` when the centre comes into another module, the start's on the first step included;
`place` is the index in `map.modules`. Every entry counts: coming back sends it again.

## Tests

`creature.test.ts`: 20 random maps × 5,000 steps never inside rock (all sizes, every other run at the schema's top speed),
the slide's speed, the table above, top speed and rest, facing, modules.
`grow.test.ts`: the thresholds, the ceiling, waiting in a tunnel, 30 random tunnel maps × 2,000 steps never inside rock.
