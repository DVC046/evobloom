# 07 · Fairness

Randomness and danger must make interesting decisions, never decide a run by luck. Fair by construction: the data
cannot be unfair, and the tests prove what the data cannot.

## The floors

Written in the schemas (`packages/shared/src/schemas/content.ts`), so unfair data never loads:

| Floor | Value |
| ----- | ----- |
| Warning before a bite or a cloud that hurts | ≥ 30 steps (0.5 s) |
| Warning before an event | ≥ 180 steps (3 s) |
| One hit | ≤ 40 damage (of the Blob's 100) |
| A biter rests | at least as long as it warns |
| After a hit | the body cannot be hurt again for its `invulnerable` steps (45 for the Blob) |

## How danger shows

Warnings are **shape and motion first, colour second** (11-art-direction.md#the-colour-language): fins flare, a jaw
opens, a drifter swells. Then the danger colour lights. A warning off screen shows as an arrow at the screen's edge.
Every danger has a counterplay that the creature has from the start: swim away, swim sideways, leave the reach.

## Controlled randomness

- **The offer** (04-mutations.md#the-offer): three different, family variety, weights, pity, bias the player
  controls by what it eats.
- **The map** (06-generation.md#fairness): a safe start, food at hand, a reachable node.
- **The pool's pressure** (05-ecosystem.md#pressure): calm first, then events with warnings and cooldowns.
- **Everything from the seed**, through named forks (ADR 0002): one system's randomness never shifts another's.

## Tested, not hoped

- The schema refines (the floors).
- Property tests: the generator over thousands of seeds; the offer over ten thousand draws.
- **Scripted players** (M2.A5): headless bots play hundreds of seeds and report how long they live, when they take
  their first damage, how often a run is completed. The bars: the beginner bot completes ≥ 75 % of first runs; 95 %
  of seeds give no damage in the first 20 s.
