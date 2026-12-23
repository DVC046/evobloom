# 0014 · Circles on a cell grid, no physics engine

- Status: accepted (2026-12-23) · Supersedes: — · Superseded by: —

## Context

Creatures, food and organisms are round; walls are rock cells. Determinism rules out most physics engines.

## Decision

Every body is a circle; terrain is the map's cell grid. Movement accelerates toward the input, slides along rock, never moves
more than a fraction of a cell per step. Contacts are circle against circle through a spatial hash. Squash, wobble and
squish are drawn by the client only.

## Consequences

- Cheap and deterministic for 300 things on a phone.
- Narrow passages are designed in cells and checked by radius.
- No rigid-body play (pushing rocks) in the MVP.
