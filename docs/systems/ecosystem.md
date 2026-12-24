# The ecosystem

Who lives in a pool, what each does, how it moves and bites, and the events that change it. Pressure over a run
follows (M3.A6).

## Organisms

`organisms/organism.ts`. `world.organisms` holds a `Dweller` for each; its `who` is its index for the whole run, and the dead stay in
the list at no health. `kind` is its data; as food it is `nutrient` when its role is, else `organism`. A `Dweller` with an `attack`
in its data is a `Biter` (`isBiter`). Who is born comes last (`mostAlive(world)`: how
many of each kind there can be, its population's `max` or its divide cap, for whoever makes room). `livingAt(world, who)` gives the creature or an organism, null when it is dead.

## Who lives in a pool

`organisms/populate.ts`, once, in `createWorld`: a number between `min` and `max` of each of the biome's populations, round their
homes in turn, clear of rock. Each draws from its own fork.

- By role (`HOMES`): `hunter` and `predator` at dens of their kind, every other role at `organism` homes. What `appearsWhen` an event
  does not begin in the pool: its event brings it (#events).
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

## Events

`events/director.ts`, the `director` line of the step; its state is `world.director`. One event at a time:

| Phase | Lasts | Sends |
| ----- | ----- | ----- |
| rest | the biome's `calm` and up to `FIRST_WITHIN` (600) steps before the first; `REST` (300 to 900) between two | |
| warned | the event's `warn` (≥ 180 by the schema) | `event_warned { id, steps }` |
| begun | its `duration` | `event_started { id, steps }` |
| over | its `cooldown`, counted from its end | `event_ended { id }` |

- Drawn by `weight` among those past `earliest` and their cooldown, from the stream `director`. **Where** is chosen with the warning
  (`events/plan.ts`, one entry in `PLANS` for each kind of effect): the event's place points there, and `world.director.now.places`
  has every place. An event with no place in this pool now is not drawn, and is asked again after 300 steps.
- **Bloom:** `count` of its resource over one module, only where the smallest body can come.
- **Surge:** `perSpot` in the cells round every spot of its resource; in a pool without one (1 in 100) round `SURGE_PLACES` (5) places of
  one module. The place it points to is the nearest.
- Their food lies in places kept after the spots (simulation.md#food); what is not eaten goes with the event.
- **Migration:** `count` enter at an edge of the pool, `OUT_OF_SIGHT` when warned, and cross to the edge farthest along the way
  (`organisms/way.ts`: cells to go, for their radius); both ends 12 u clear of the start and the goal. They have no den and no territory;
  only prey draws them off their way.
- **Guests:** whoever's `appearsWhen` names the event comes at its beginning, `min` to `max` of its population, drawn. What an event brought
  `visits`; once it is over, or its way ends, it `leaves`: gone (no event) as soon as it is out of sight. Refills do not count guests.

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

`events/director.test.ts`: 12 random runs and 4 pools by seed on the real data, no event without its warning, two at once or out of its time;
each kind's places, guests, and migrants across 6 pools. The golden run `lively_pool_events` has all three.

`attack/attack.test.ts`: the phases, the sideways escape, rock, stuns, `hurt`; 120 random chases × 1,500 steps with three biters: no
hit without its own warning, outside the lane shown or in the mercy steps; equal seeds give equal hashes.

`organisms/spores.test.ts`: the swelling, the burst, a hit each second, the escape, half speed, organisms in the cloud.
`organisms/spawn.test.ts`: every role's home, the refill out of sight, no home in sight. `populations.slow.test.ts`: 3 pools by seed
× 20 minutes, a creature nobody can hurt swimming at random: every population under its `min` at most one refill at a time and
< 5 % of the seconds (< 15 % while a migration's predators are about: they eat small hunters), never over its `max` (or divide cap). The golden runs `living_pool_whole` (every role) and `living_pool_spores`
(a drifter set off and escaped; `run.test.ts` checks each role) play the `living` content of `golden/fixture.ts`.

`behaviours/behaviours.test.ts`: `flee`, `school`, `divide`, eating each other, the crowd. `organisms/organisms.test.ts`: homes, each behaviour, meals; 40 random pools (`random-pool.ts`) where nobody is stuck, in rock or out of its
territory. `organisms.slow.test.ts`: 1,000 of a minute each, every second one with
cells, swimmers and grazers as well. The golden run `living_pool_wander` has all three kinds.
