# Roadmap

Milestones end playable, tested and documented. Each has task cards in `docs/milestones/`; the live state is
**`pnpm work`** (claims and done records, never edited here). How several people work at once:
docs/project/collaboration.md.

## The MVP (M0–M5)

| Milestone | Goal | Proof at its gate |
| --------- | ---- | ----------------- |
| **M0 Foundation** | The Blob swims a pool on phone and desktop | The simulation, the map, the asset kit, the canvas and input meet; a log replays to the same hash in browser and Node |
| **M1 The first mutation** | Is it fun to start primitive and become something else? | Food, growth, a hunter and a predator that warn, a choice of three, a run that ends; the director says "fun" |
| **M2 Evolution** | Evolving feels like discovering | Six mutations with ranks, the controlled offer, synergies, movement by mutation, scripted players |
| **M3 The living pool** | Every run different, every danger fair | Seven organisms, events with warnings, maps from modules by seed, fairness over thousands of seeds |
| **M4 The archive** | A reason to come back | Discoveries, Insight and research, species and names, results, Archive, collection |
| **M5 The MVP** | Give it to strangers | Lessons, balance, sound, polish, settings, offline, speed, release; **M5.G1: the MVP gate** |

━━━━━━━━━━━━━━━━━━━━━━━━━━━━ **the MVP boundary** ━━━━━━━━━━━━━━━━━━━━━━━━━━━━

## The full release (M6+), in outline

Android shell · desktop shell (Electron) · Crystal Reaches and the detailed asset rework · online (Daily Ecosystem, cloud
saves) · deeper evolution · public launch · living game: docs/roadmap-full.md. No cards yet; each starts with a planning card.

## How the work flows

Four lanes in parallel (**A** rules and simulation · **B** world and art · **C** client and feel · **D** platform;
`docs/lanes/`). A card is free when its needs are done and nobody holds it; a gate (`G`) closes a milestone, a planning
card (`M<n>.G0`) opens the next. Sizes (S ≈ 60k · M ≈ 150k · L ≈ 250k tokens) bound a session.

## Critical path to the MVP

The step and the map (M0.A1, A2) → the Blob swims (A3) → the session (C3) → food, damage, organisms, the offer → title, run,
result (M1.C4) → **M1.G1** → the offer and scripted players (M2.A3, A5) → maps by seed and fairness (M3.A4, A5) → the archive
and research (M4) → lessons, release (M5) → M5.G1. **Fun first:** if the director says M1 is not fun, its fixes come first; a verdict still
awaited holds nothing back.

## Decisions that shape the plan

The director, 2026-12-23: one adaptive browser build first (phone and desktop alike), Android then desktop (Electron)
after the MVP · simple low-poly in-house assets now, detailed redesigns and prompts kept in the Compendium · several
developers at once on `main` with claims. Taken in the setup: web TypeScript instead of Godot, no server before the MVP,
one research currency (docs/game/concept/README.md).

## What needs the director

Playing at each gate (open on the gate cards; no card waits on it), on a real phone · a static host and a domain
(deployed at M5.G1) · later the look of the rework, store accounts, prices.
