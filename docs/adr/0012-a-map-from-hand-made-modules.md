# 0012 · The map: a seeded cell grid from hand-made modules

- Status: accepted (2026-12-23) · Supersedes: — · Superseded by: —

## Context

The concept asks for maps built from modular chunks with procedural variation, readable and fair, with a start and a goal.

## Decision

`packages/worldgen` assembles a grid of 16 × 16 modules (data, `modules/*.json`) from a seed: roles placed by weight, rotated
and mirrored, doors that meet opened and the rest sealed, spots and homes from the legend. Checks (reachability by radius,
start safety, goal reachable) run on every map; a failed map retries a sub-seed.

## Consequences

- Designers write modules as text grids; the generator cannot make an unreadable cave.
- A module is validated alone (doors, legend) and in thousands of seeds (M3.A5).
- New biomes are new modules and weights, not new code.
