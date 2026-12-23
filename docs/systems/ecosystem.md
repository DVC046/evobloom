# The ecosystem

Who lives in a pool, what each does, how it moves and bites. Respawns, the other organisms, the director and events
follow (M3.A2, A3, A6); until then: docs/architecture/technical-design.md#the-ecosystem.

## Organisms

`organisms/organism.ts`. `world.organisms` holds a `Dweller` for each; its `who` is its index for the whole run, and the dead stay in
the list at no health. `kind` is its data; as food it is `nutrient` when its role is, else `organism`. A `Dweller` with an `attack`
in its data is a `Biter` (`isBiter`). Who is born comes last (`mostAlive(world)`: how
many of each kind there can be, for whoever makes room). `livingAt(world, who)` gives the creature or an organism, null when it is dead.

## Who lives in a pool

`organisms/populate.ts`, once, in `createWorld`: a number between `min` and `max` of each of the biome's populations, round their
homes in turn, clear of rock. Each draws from its own fork.

- By role: `nutrient` at `organism` homes, `hunter` and `predator` at dens of their kind. The other roles wait for M3.A2 (`HOMES`).
- **A map without such dens** (the first pool): biters take `organism` homes at least `CLEAR_OF_BITERS` (12 u) from the start and the
  goal. Without one, none lives there.
- Nobody comes back yet: an eaten organism is gone, but what divides fills its place.

## Behaviours

`behaviours/behaviours.ts`. In `behave`, each organism does the first behaviour of its data that applies: it sets `wantX`, `wantY`.
Stunned or attacking, it chooses nothing. A new kind is one entry in `BEHAVIOURS`. Biters choose every step, the others every sixth
(`isTurnOf`) and keep to it in between. Who looks for organisms asks `world.crowd` (simulation.md#what-is-near).

| Kind | Applies | Does |
| ---- | ------- | ---- |
| `hunt` | with a prey it `mayEat`, in the radius (the creature also within its `detection`, less when camouflaged: creature.md#camouflage), in its territory, water between when first seen | chases; attacks from half its reach. Not while it rests from a bite; after `giveUp` steps it leaves off as long |
| `territory` | from 0.8 of the radius until back within 0.4 | returns to its den |
| `flee` | with anything in the radius that `mayEat` it, in sight (the creature: within its `detection` too) | top speed away from all of them, the nearest counting most; along rock, not into it (`openWay`) |
| `seek_food` | with food of its diet in the radius, in sight: a resource, or an organism if it does not bite | swims there and keeps to that one (`aim`) while it lasts; stays at a resource |
| `school` | with others of its kind in the radius, no rock before their middle | half speed: their way, toward their middle, 4 radii apart. It heeds some 8 of them a step |
| `divide` | every `every` steps (the first at random within them), under `cap` alive of its kind, with room beside | a new organism two radii away, `divided`; the halves part |
| `wander`, `drift` | always | swims on along `heading`, turning now and then: half speed, or `speed` |

## Eating each other

`forage` (feed.ts), by the player's rule (`mayEat`: a smaller class, a matching diet): what does not bite absorbs whole what it touches,
with `eaten { by }`, looking every sixth step; a biter kills by its attack only. Who has `seek_food` also takes bites of resources.

## Moving

`organisms/move.ts`: the creature's `steer` and `moveCircle`, 20 steps to top speed. Organisms pass through each other.

- **A territory's edge is as hard as rock:** a move beyond it is not made, and no lunge starts whose lane would end outside.
  It is the owner's centre that stays within the radius: its body and bite reach a little farther.
- **Never stuck:** 30 steps under half the speed it wants, and it turns back for 60 steps; nothing draws it for 240.

## Attacks

`packages/game-core/src/attack/attack.ts`. An organism whose data has an `attack` is a `Biter`, with its state in `Attack`:

| Phase | Lasts | Does |
| ----- | ----- | ---- |
| `idle` | until `startAttack` | — |
| `warn` | `warn` steps, at least `MIN_WARNING_STEPS` | stands still |
| `lunge` | until it touches its prey, the lane ends or rock stops it | goes along the lane at `lunge` u/s, at most `MAX_MOVE` a step |
| `bite` | `BITE_STEPS` | hurts on its first step, if it touches |
| `cooldown` | `cooldown` steps | rests; it may swim |

- **The lane is the reach:** the biter's own circle carried `reach` u straight ahead from where the warning began. It is fixed then,
  and the biter hits only by touch from inside it. So swimming sideways out of the lane escapes as well as swimming away.
- `startAttack(world, biter, prey)` starts only from `idle`, not stunned, with the prey within `reach` between their edges. It sends
  `warning_started { who, id, angle, radius, reach, steps }` at the biter's place: all it takes to draw the lane.
- `stepAttack(world, biter, prey)` runs once a step for every biter; `prey` is null when it is gone, and the lunge misses.
- **For the caller:** ask `mayEat` first; do not move a biter while `isAttacking` or `isStunned`. Rock between the two is not looked at: the lunge just stops there.
- A stun breaks the attack off into its cooldown, so the next one warns anew.

## Tests

`attack/attack.test.ts`: the phases, the sideways escape, rock, stuns, `hurt`; 120 random chases × 1,500 steps with three biters: no
hit without its own warning, outside the lane shown or in the mercy steps; equal seeds give equal hashes.

`behaviours/behaviours.test.ts`: `flee`, `school`, `divide`, eating each other, the crowd. `organisms/organisms.test.ts`: homes, each behaviour, meals; 40 random pools (`random-pool.ts`) where nobody is stuck, in rock or out of its
territory. `organisms.slow.test.ts`: 1,000 of a minute each, every second one with
cells, swimmers and grazers as well. The golden run `living_pool_wander` has all three kinds.
