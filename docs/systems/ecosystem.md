# The ecosystem

Who lives in a pool, what each does, how it moves and bites. The director and events
follow (M3.A3, A6); until then: docs/architecture/technical-design.md#the-ecosystem.

## Organisms

`organisms/organism.ts`. `world.organisms` holds a `Dweller` for each; its `who` is its index for the whole run, and the dead stay in
the list at no health. `kind` is its data; as food it is `nutrient` when its role is, else `organism`. A `Dweller` with an `attack`
in its data is a `Biter` (`isBiter`). Who is born comes last (`mostAlive(world)`: how
many of each kind there can be, its population's `max` or its divide cap, for whoever makes room). `livingAt(world, who)` gives the creature or an organism, null when it is dead.

## Who lives in a pool

`organisms/populate.ts`, once, in `createWorld`: a number between `min` and `max` of each of the biome's populations, round their
homes in turn, clear of rock. Each draws from its own fork.

- By role (`HOMES`): `hunter` and `predator` at dens of their kind, every other role at `organism` homes. What `appearsWhen` an event
  does not begin in the pool: its event brings it (`spawnOrganism`, M3.A3).
- **What hurts stays clear of the start and the goal:** a biter on a map without its dens (the first pool) takes any home at least
  `CLEAR_OF_BITERS` (12 u) from both (`elsewhere`); what bursts on touch lives only at homes that far (and begins within 1.5 u of
  one). Without one, none lives there.

## Populations

`organisms/spawn.ts`, in the `spawns` line of the step. Every `REFILL_EVERY` (300) steps each population under its `min` is
brought back to it; spawns never go past it, so a population stays within its band but for what divides (to its own cap).

- `spawnOrganism(world, kind)` places one at a home of its kind at least `OUT_OF_SIGHT` (22 u) from the creature, beyond the view of
  every layout at size class 5, drawn from its stream `spawn:<id>`; a biter whose dens are all in sight takes `elsewhere`. Null when no
  home has room: it waits for the next refill. Events call it too.
- The new one comes last in `world.organisms`; no event: the client sees the list grow, as with `divided`.

## Spore clouds

`organisms/spores.ts`, in `moveOrganisms`, for whatever has an `onTouch` of kind `spore_cloud` (rules read the data, not the id):

| Phase | Lasts | Does |
| ----- | ----- | ---- |
| ready | until the creature touches it | drifts |
| swelling | `warn` steps (≥ `MIN_WARNING_STEPS`) | holds still; `warning_started` with `reach` 0 and the cloud's `radius` |
| cloud | `duration` steps | holds still; `spore_burst { who, id, radius, steps }`; whoever touches the cloud swims at `slow` of its speed and takes `damage` on its first step and every `CLOUD_HURTS_EVERY` (60) after |

- The creature and organisms alike are slowed and hurt (a hunter chasing into it pays too); nothing with an `onTouch` is.
- The hit is by the drifter, warned from the touch, so `hurt` holds the warning floor. Eaten or killed while swelling: no cloud.
- Ready again the step its cloud is gone; a creature still touching it sets it off anew.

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

`organisms/spores.test.ts`: the swelling, the burst, a hit each second, the escape, half speed, organisms in the cloud.
`organisms/spawn.test.ts`: every role's home, the refill out of sight, no home in sight. `populations.slow.test.ts`: 3 pools by seed
× 20 minutes, a creature nobody can hurt swimming at random: every population under its `min` at most one refill at a time and
< 5 % of the seconds, never over its `max` (or divide cap). The golden runs `living_pool_whole` (every role) and `living_pool_spores`
(a drifter set off and escaped; `run.test.ts` checks each role) play the `living` content of `golden/fixture.ts`.

`behaviours/behaviours.test.ts`: `flee`, `school`, `divide`, eating each other, the crowd. `organisms/organisms.test.ts`: homes, each behaviour, meals; 40 random pools (`random-pool.ts`) where nobody is stuck, in rock or out of its
territory. `organisms.slow.test.ts`: 1,000 of a minute each, every second one with
cells, swimmers and grazers as well. The golden run `living_pool_wander` has all three kinds.
