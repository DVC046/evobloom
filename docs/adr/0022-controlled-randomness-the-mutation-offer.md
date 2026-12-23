# 0022 · Controlled randomness: the mutation offer

- Status: accepted (2026-12-23) · Supersedes: — · Superseded by: —

## Context

Random offers that repeat one family or bury rare finds make evolution feel like dice.

## Decision

The offer is three distinct mutations, never three of one family; weights by rarity (common 6, uncommon 3, rare 1), by the
biome's family weights, by what the creature fed on, boosted toward an open synergy; a pity counter guarantees an uncommon
or better after four offers without one. It is computed in the simulation from `rng.fork('offer')`.

## Consequences

- Offers are reproducible and testable (distribution tests over many seeds).
- Tuning is data (weights in the biome, rarity weights in rules).
