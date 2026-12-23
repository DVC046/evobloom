# 0001 · A web TypeScript stack, not Godot

- Status: accepted (2026-12-23) · Supersedes: — · Superseded by: —

## Context

The concept proposes Godot with GDScript, an optional Node.js backend and MySQL, for Android and iOS first. The director
asked for a browser game first, good on phones and desktops alike, with Android and desktop (Electron) builds later, and
named two of our own web games (Verdant Crown, Underkeep) as the model.

## Decision

TypeScript everywhere: React 19 and three.js (React Three Fiber) in the client, headless packages for the game's rules and
the map generator, Node for tools and tests. The later shells (Capacitor, Electron) wrap the same web build. A server, when
the online modes come (M9), is Node with PostgreSQL.

## Consequences

- One language and one simulation for browser, tests, tools and a later server; ADR 0002 becomes cheap.
- The tooling, the board and the workflow of the earlier projects carry over (ADR 0017, 0020).
- We write our own small simulation, generator and asset kit instead of using an engine's.
- Weak phones are a real limit: performance budgets are part of the design (M0.G1, M5.D2).
