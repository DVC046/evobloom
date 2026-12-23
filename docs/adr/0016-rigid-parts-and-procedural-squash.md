# 0016 · Rigid parts, named clips and procedural squash

- Status: accepted (2026-12-23) · Supersedes: — · Superseded by: —

## Context

Skinned animation is costly to build and rework; the creature must still feel soft and alive.

## Decision

Models are rigid named nodes with small named clips (keyframes on nodes, normalized length) that the simulation's states
select and the data's durations stretch. Softness (squash and stretch with speed, wobble after turns, the idle breath) is
procedural in the client.

## Consequences

- Clips are part of the contract; a rework keeps their names.
- The feel is tuned in code with numbers, not re-animated.
