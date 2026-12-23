# 0015 · One modular creature: a body with parts on sockets

- Status: accepted (2026-12-23) · Supersedes: — · Superseded by: —

## Context

The concept's creature changes visibly with every mutation, and later lineages, hybrids and cosmetics build on it.

## Decision

The creature is one body model with named **sockets** (top, rear, front, left, right, under, skin, core) and one part model
per mutation, placed on its socket. The skin socket may hold several overlays; other sockets hold one part each and the
offer never proposes a second part for a full socket. Size classes scale the whole.

## Consequences

- Any combination of parts renders without a hand-made model.
- A part's rework is independent of the body's.
- Portraits for the Archive are rendered from the same pieces (M4.C5).
