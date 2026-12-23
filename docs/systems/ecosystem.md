# The ecosystem

Attacks are written; card M1.A4 adds the behaviour runner and the organisms, and is the first to call them. Populations, the
director and events follow. Until then: docs/architecture/technical-design.md#the-ecosystem.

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
- **For the caller:** ask `mayEat` first; do not move a biter while `isAttacking` or `isStunned`; add `hashAttack` and the biter's
  `safeUntil` and `stunnedUntil` to the world's hash. Rock between the two is not looked at: the lunge just stops there.
- A stun breaks the attack off into its cooldown, so the next one warns anew.

## Tests

`attack/attack.test.ts`: the phases, the sideways escape, rock, stuns, `hurt`; 120 random chases × 1,500 steps with three biters: no
hit without its own warning, outside the lane shown or in the mercy steps; equal seeds give equal hashes.
