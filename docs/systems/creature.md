# The creature

`packages/game-core/src/creature`, `move`, `effects` and `evolve`. The design: docs/game/03-creature.md. Why a circle: ADR 0014.

## State

`world.creature` (`Creature`), made by `createCreature` from the body's data, at rest in the centre of the start cell;
`createWorld` throws if the body does not fit there.

- `x`, `y` (u), `vx`, `vy` (u per second), `facing` (radians: 0 east, π/2 south), `health`, `mercy`, `safeUntil`, `sizeClass`.
- `biomass` and `energy`: what it ate so far. `diet` comes from the body.
- `mutations`: what it grew (`Grown`: the mutation and its rank), changed only by `mutate`.
- `radius` follows from the size class, the numbers of #stats from that and the mutations: change the class only
  through `setSizeClass`, which throws on a class the body has not. It does not look at rock: `grow` does.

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

## Stats

`effects/stats.ts`. `derive` sets every number that follows from the body, the size class and the mutations, when one of them
changes and never every step: `speed` (top speed), `accel` (the most the velocity changes in one step), `maxHealth`,
`feedRadius` (u beyond its radius), `noticedAt` (the `detection` stat: how far a hunter notices it in plain sight), `growth`
(biomass gained for each one eaten), `armor`; and the `burst`, `magnet`, `regen`, `pulse` (with its mutation's id) and `camouflage`
it plays, of two of a kind the one grown last.

- `stat` effects: everything added first, then everything multiplied, never below 0. More `speed` leaves `accel` as it is.
- A rank replaces the effects of the one before (`effectsOf`). A `maxHealth` that rises gives the difference as health.
- `PLAYED` lists the effect kinds that do something so far (all but `diet`). A new kind joins it with its system.
- `detection`, what the hunt reads (ecosystem.md#behaviours), is `noticedAt` as it swims; camouflage changes it by the step.

## The burst

`effects/burst.ts`, in `swim`. A move wanted at least `angle` away from `heading` throws the creature that way at `boost` × its top
speed at once, and that stays its top speed for `steps`; the next burst starts `cooldown` steps after this one did.

`heading` follows the wanted direction by 1.5° a step, so a turn spread over a few steps counts and a slow curve does not. Under a
quarter of its top speed the creature sets off, it does not turn.

## The magnet

`effects/magnet.ts`, in the effects. What the creature may eat, within `radius` of its edge and with open water between, drifts
to it at `pull` u/s, along rock and never into it, until it is in reach. That is the pool's food and organisms whose food tag is
not `organism` (the Nutrient Cell), these not out of their territory.

## The effects' line

`effects/effects.ts`, `playEffects` in the effects, after the contacts: the magnet, the pulse, the charges, regeneration, camouflage, in that order.

## Regeneration

`effects/regen.ts`. From `after` steps since the last hit (the step `safeUntil − 1 − mercy`), then every `every` steps, the
creature gets `amount` health, never past `maxHealth`, and sends `healed { amount, left }`. A new hit starts the count again;
nothing comes to the dead.

## The pulse

`effects/pulse.ts`. The first pulse goes off `every` steps after the effects' line first sees it (`pulseAt`, 0 until then), the
next `every` steps after each. `charge` steps before, it sends `pulse_charging { id, radius, steps }`; then `pulse_fired { id,
radius, touched }`, `radius` counted from its centre (its own and the effect's). Every living organism that circle touches, with
open water between, is stunned for `stun` steps (`stun`, which breaks its attack off: ecosystem.md#attacks); one of a smaller size
class is also hurt by `damage` (`hurt`, by `PLAYER` and the mutation's id, its warning the charge). A rank keeps the rhythm.

## Camouflage

`effects/camouflage.ts`, `conceal`, the last of the line: it sets `detection` for the hunts of the next step. Swimming it is
`noticedAt × detection`; still (under `STILL`, a tenth of its top speed) `noticedAt × still`; for `revealOnFeed` steps from one in
which it fed (`fed`, or `eaten` by it) `noticedAt` in full (`revealUntil`). A hunter whose prey is no longer within it lets go.

## Synergies

`synergy.ts`, `content.synergies`. `mutate` turns on each whose `needs` are all met (`newlyOn`), each by another mutation, by
id or by tag, at any rank; it stays on (`creature.synergies`) and sends `synergy_on { id }` after `mutated`. `derive` adds its `adds` to the
mutations' effects. `completesSynergy(world, mutation)` is what the offer leans towards. The effects made for them:

- `regen_sooner`: the `after` of `regen` times `share`. `feed_unseen`: camouflage's `revealOnFeed` is 0.
- `pulse_on_food`: food of the tag eaten whole starts the pulse's charge in that step, unless it is charging already.
- `burst_charge` (`effects/charge.ts`): a burst leaves a charge where it starts, `charge_left { id, radius, steps }`. The first
  organism that hunts the creature (`prey`) and touches it, with open water between, is hurt, larger ones too: `charge_fired { id, radius, who }`.

## Evolution

`evolve/evolve.ts`, after the growth. With `energy` at the body's next `evolveAt` an offer opens: `world.offer` holds its cards
and `evolution_ready { evolution, cards }` is sent. The run then waits: `step` changes nothing but empties the events, until a
frame's `choose` names a card. That frame is a step of its own: `mutated { id, rank }`, then the systems. Frames that only waited
may be in the log or not, the run is the same. Two thresholds crossed at once are two offers in a row.

## The offer

`evolve/offer.ts`, its numbers in `@eb/shared/rules/offer`. Up to three different mutations from `world.pool` (`candidates`), from the
stream `offer`, each at the rank it would reach; never one at its highest rank, with an effect not in `PLAYED`, of weight 0 or
whose part's socket holds another's (the skin holds several, ADR 0015). The run's first is of the start pool's commons.

- **Weight** (`offerWeight`): rarity (6, 3, 1) × the biome's `familyWeights` (1 when left out) × 2 for the family of `world.bias`
  × 2 for one that would complete a synergy the creature half has (`completesSynergy`, #synergies).
- **Families:** the last card is never of the one family the others share; two cards when nothing else is left.
- **Pity:** `world.pity` counts offers in a row without an uncommon or rare; at 4 the next draws one of those first (when one is
  left) and puts it at a place the stream picks.
- **Bias:** feeding on a food or organism with `bias` sets `world.bias`; `noteOffer` spends it and counts pity when an offer opens.

Fewer than three when no more are left; with none the threshold passes. `offer.test.ts` checks 100,000 seeded offers on the real
data against odds worked out apart (within 1 %) and that pity fires by the fifth offer.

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
- **Never where it could not leave** (`creature/way-out.ts`): it also waits where the larger circle has no way to the goal, as in
  a chamber with a mouth of 2 u. `createWorld` works out `waysOut`, a `Reach` from the goal for every larger radius
  (worldgen.md#reachability), once a map; the step only looks up the four points round the creature. It may refuse a place
  that has a way, never the reverse. `waysOut` follows from the map, so it is not hashed.
  The four sizes of a 64 × 48 u pool take 12.6 ms on the desktop (`way-out.slow.test.ts`, which also plays long runs to their end).
- The last class of the body is the ceiling; the schema refuses a body that would pass class 5. Biomass still counts up.

## Health

`damage.ts`. `hurt(world, victim, hit)` is the only way anything (`Living`: the creature, an organism) loses health; it returns
what it took.

- One hit takes at most `MAX_HIT_DAMAGE` less the victim's `armor`, whoever the victim is. After it the victim is safe for its `mercy` steps (the body's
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
`evolve/evolve.test.ts`: the wait, a choice replayed, the offer's rules and weights, each stat alone, the burst's edges, the magnet. `synergy.test.ts`: each synergy of the data, on and off.
`effects/effects.test.ts`: regeneration's first step, rhythm, reset and ceiling; the pulse's charge, rhythm, reach on either
side, rock, stun for all and damage for the smaller; camouflage's three distances, the reveal's steps, a hunter that notices and
loses a still creature at its share.
`evolve/ranks.test.ts`, on the real data: every rank of every mutation derives the stats and effects its data lists and replaces
the one before; runs on six seeds take all of them through the offer to their last rank, no card past it, then thresholds pass.
