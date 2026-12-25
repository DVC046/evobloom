# Technical design

How EvoBloom is built. Decisions and their reasons: `docs/adr/`. How each part works in detail, once it exists:
`docs/systems/`. This file is read by section.

## The shape

```text
 apps/client ──── the browser: rendering, input, interface, sound
     │  session (steps the simulation, 60 a second)
     ├── packages/game-core   the simulation: creature, ecosystem, events  ┐
     ├── packages/worldgen    a map from modules and a seed                │ headless, deterministic,
     ├── packages/shared      schemas, rules, Rng, math                    │ the same code everywhere
     ├── packages/game-data   content, texts                               ┘
     └── packages/host        MemoryHost | BrowserHost   → the profile on the device
```

The one idea that carries the rest: **a run is (rules version, content, seed, input log)**. From these the same code
computes the same map, the same ecosystem and the same run in the browser, in Node for tests and tools, and later on a
server that checks a daily challenge (ADR 0002). There is no server before the MVP (ADR 0006): the profile lives on the
device behind the host seam, so one can be added without touching the game.

## Packages

| Package | Holds | May import |
| ------- | ----- | ---------- |
| `shared` | Zod schemas, pure rules, `Rng`, math, canonical JSON, the asset contract | — |
| `i18n` | Messages, plurals, fallback, fonts per script | — |
| `game-data` | `data/<kind>/*.json`, locales, the generated registry | shared, i18n |
| `worldgen` | Modules → a map: placement, doors, reachability, spots, fairness checks | shared |
| `game-core` | The world, the step, the creature, mutations, organisms, events, the objective, scripted players | shared, worldgen |
| `host` | The `Host` interface, `MemoryHost`, `BrowserHost`, the profile and its migrations | shared |

- Packages are headless: no React, DOM, three or `node:fs` (Biome refuses it).
- `worldgen` and `game-core` do not import `game-data`: content reaches them as an argument (`Content`), so tests use
  small content of their own and an old run can be replayed with its own content. Tests that check the real data import it as
  a dev dependency (`worldgen.test.ts`, `evolve/ranks.test.ts`).
- **No code in the simulation or the generator names a content id** (ADR 0013; a test checks): rules match kinds, tags,
  roles and families, so a new organism or mutation is data only.
- Each package exports its source; nothing is built in development.

## The simulation

`packages/game-core`, 60 steps a second, no wall clock.

```ts
const map = assembleMap({ biome, modules, seed });     // worldgen
const world = createWorld({ map, content, seed, start }); // start: research unlocks, a starting adaptation
step(world, frame);                                     // one InputFrame; world.events afterwards
hashWorld(world);                                       // equal runs have equal hashes
```

- **State** is typed arrays for organisms and food (a pool holds up to ~300 things) and a small object for the creature, in
  stable order. Systems run in one fixed list in `step.ts`: input → creature movement → behaviours → organism movement →
  contacts (feeding, bites, spores) → mutations' effects → growth and evolution → events (the director) → spawns and regrowth
  → the objective → events out.
- **Numbers:** floats with only `+ − × ÷ sqrt` and our own `dsin`, `dcos`, `datan2` (`shared/math`): the same bits in every
  engine. `Math.random`, `Math.sin` and the clock are refused by a test.
- **Randomness** from named forks of the seed: `rng.fork('offer')`, `rng.fork('spawn:algae')`, `rng.fork('organism:17')`.
  Adding one never shifts another.
- **Input:** `InputFrame { x, y: −127..127, buttons }` (a direction and its strength; buttons: pause, quit, and later an active
  ability). The log stores runs of equal frames; a ten-minute run is a few kilobytes.
- **Pausing:** the mutation choice stops the steps; the choice enters the log as a frame (`choose: 0..2`), so a replay asks
  nothing.
- **Events out:** `fed`, `grew`, `energy_collected`, `evolution_ready`, `mutated`, `damaged`, `warning_started`, `bitten`,
  `pulse_fired`, `spore_burst`, `discovered`, `module_entered`, `event_warned`, `event_started`, `event_ended`,
  `objective_step`, `died`, `run_ended`, each with its step and place. Rendering, sound, the HUD and the results read events
  and state; they never write.
- **The cost:** a step of a full pool is to take under 0.5 ms on a mid phone (measured so far: docs/systems/simulation.md#the-cost; M3.D1 measures a full pool).

## The map

`packages/worldgen` (ADR 0012; design: docs/game/06-generation.md).

- A **module** is a 16 × 16 cell grid of characters (`MapModule.cells`, the legend in `CELL_LEGEND`): floor, rock, shallow,
  spawn spots for nutrient, algae, crystal and rare matter, the start, the goal, organism homes. Doors sit at cells 6–9 of an
  edge; a module lists its doors and its **role** (start, basin, tunnels, garden, territory, crystal, chamber, goal).
- `generateMap({ biome, modules, radii, seed })` chooses a layout for `assembleMap`: `cols × rows` modules (the
  MVP: 4 × 3, 64 × 48 u), the start and the goal far apart, the rest by the modules' weights, rotated and mirrored; doors that meet open, unmatched doors are sealed with rock.
- **Checks, not hopes:** every floor cell that matters is reachable by the largest creature radius that must pass
  (reachability by radius on the cell grid); the goal is reachable from the start; the start is safe
  and has food at hand (the numbers: docs/game/06-generation.md#fairness). A failed map is retried with the next sub-seed (up to 32), then a fixed safe layout. Thousands of
  seeds are tested by a slow test (M3.A5).
- The result is a `PoolMap`: the cell grid, spots by kind, homes, the start, the goal, the module of every cell. The client
  draws it with instances; the simulation collides against it.

## The creature

ADR 0015 (one modular creature), docs/game/03-creature.md.

- A **body** (`bodies/*.json`) gives health, speed, acceleration, radius and growth thresholds by size class, the evolve
  thresholds, the diet. The Primitive Blob is the only body of the MVP.
- **Mutations** (`mutations/*.json`) carry effects as primitives (`stat`, `burst_on_turn`, `magnet`, `regen`, `pulse`,
  `camouflage`, `diet`) and a part on a socket. Ranks repeat the effect with stronger numbers. The simulation sums them
  into the creature's derived stats once per change, not every step.
- **Movement** is a circle on the cell grid (ADR 0014): acceleration toward the input, a maximum speed, sliding along rock,
  a maximum move per step that never tunnels. Facing follows velocity. No physics engine.
- **Feeding:** contact with food smaller than the creature's class that matches its diet; a bite takes a step count; biomass
  grows the size class, energy fills evolution. **The offer** (ADR 0022) is computed when evolution is ready, from
  `rng.fork('offer')`, the creature's state, the biome's weights, the last food's bias and the pity counter.

## The ecosystem

docs/game/05-ecosystem.md.

- An organism runs the first **behaviour** in its list that applies (wander, drift, flee, seek_food, hunt, territory,
  school, divide), each with parameters in data. A spatial hash (cells of 4 u) answers "what is near" in fixed order.
- **Attacks** have a warning of at least 30 steps (`MIN_WARNING_STEPS`, refined in the schema), a reach, a lunge, a
  cooldown; damage is capped by `MAX_HIT_DAMAGE`. The warning is state the client draws.
- **Populations** keep each organism between its min and max: spawns at homes out of the creature's sight.
- **The director** starts events (`events/*.json`) by weight after `earliest`, never two at once, each warned at least 180
  steps ahead; it raises pressure over the run (M3.A6).

## The host seam

`packages/host` (ADR 0006, 0023). The client never touches storage directly; it asks a `Host`:

| Op | Carries | Answer |
| -- | ------- | ------ |
| `load` | — | the profile (archive, research, Insight, species, settings), migrated to the current version |
| `saveSettings` | the settings | the new profile, and whether it was saved |
| `finishRun` | the run summary: seed, rules version, outcome, discoveries | the new profile, what the run gained |
| `research` | a node | the new profile, or why not |
| `renameSpecies`, `favourite`, `chooseAdaptation` | an id, a name | the new profile |
| `exportProfile`, `importProfile` | — / a file | a file / the new profile or problems |

- Insight is computed by a shared rule from the summary; the host stores, it does not invent.
- `MemoryHost` for tests and `?fresh`; `BrowserHost` keeps the profile in IndexedDB and localStorage, with a
  version number; every version has a migration and a test (docs/systems/host.md).
- Later hosts behind the same interface: a Capacitor host (Android files and backup), an Electron host (a file in the user
  folder), a remote host for cloud saves and the daily ecosystem (M9).

## Client

`apps/client`: Vite, React 19, React Three Fiber on `WebGPURenderer` with the WebGL 2 fallback (ADR 0007), zustand.

- **Shell:** the flow store names the screen; the screen class store names the layout (ADR 0008). three.js loads lazily
  with the first canvas.
- **Session** (`game/session.ts`): owns the world, the accumulator and the input log. It steps at 60 Hz; rendering
  interpolates between the last two states. A hidden tab pauses the run. After a long frame it catches up at most 5 steps
  and then drops time rather than stuttering.
- **Rendering** reads the world by reference in `useFrame`; React state changes only when something is added or removed.
  Instancing for terrain, food and organisms of a kind; one material per slot (TSL), glow slots driven by uniforms.
- **The creature** is one body model with part models on its sockets; squash and stretch, wobble and breath are procedural
  in the client (ADR 0016).
- **HUD** reads a small projection of the world written ten times a second and on events, never the world itself.
- **Input** (`input/`): devices → `InputState` → one `InputFrame` per step (docs/game/14-controls.md, ADR 0004, 0010).
- **Text** only through `t()`; colours only from the tokens and `rendering/palette.ts`.

## Platforms

One web build (ADR 0009). `apps/client/src/platform/` is the only place that knows where it runs: `platform.ts` (web,
android, ios, desktop), storage, haptics, share, safe areas, back button, wake lock. Shells come after the MVP and add
native parts behind those functions: **Android** with Capacitor (M6), **desktop** with Electron (M7; its preload sets
`window.evobloomDesktop`). The web build is installable as a PWA and plays offline (M5.D1).

Browsers: the last two versions of Chrome, Edge, Safari and Firefox, and Safari on iOS from 17. WebGPU where present, else
WebGL 2. Reference phone for budgets: a mid Android of 2023 (docs/project/playable.md names the one used).

## Assets

`tools/assetkit` (headless geometry from code), `tools/pipeline` (Node: build, sheets, manifest),
`assets/<category>/<id>/asset.ts`. Both are ported from underkeep and adapted (lane B brief).

- `defineAsset({ id, category, size, slots, nodes, sockets, clips, variants, build })` → a `.glb` of deterministic bytes:
  positions, normals, one primitive per slot, no textures in the simple stage.
- `pnpm assets` builds all into `.build/assets/<id>.<hash>.glb` with `manifest.json`; Vite serves them and the client
  loads by id. Nothing generated is committed.
- `pnpm asset <id>` writes one sheet: game view, front, wireframe, numbers against the budget.
- A **rework** puts a `source/*.glb` beside the spec (Git LFS) and `import:` instead of `build`; the pipeline fits, checks
  and compresses it (meshopt, KTX2). Same id, same contract (ADR 0005, docs/game/compendium/README.md).
- Budgets are tests (`packages/shared/src/rules/assets.ts`).

## Audio

Sound recipes are data (`sounds/*.json`, M5.B1) played by a small Web Audio synthesiser in the client
(`apps/client/src/audio/`), positioned by the world (pan and distance), with buses for music, effects and ambience. Nothing
plays before the first touch. A recipe can be replaced by a recorded file behind the same id.

## Testing

| Tier | What |
| ---- | ---- |
| Unit and rules | Vitest beside the code; invariants and pinned values |
| Determinism | Equal runs, equal hashes; **golden runs** (seed + log → hash) checked in Node and in the browser |
| Generation | Every module valid; slow: thousands of seeds pass the fairness checks |
| Scripted players | Slow tier: profiles (cautious, greedy, random) finish runs within expected bands (`pnpm balance`) |
| Content and repository | Schemas, references, texts, budgets, cards, ADRs, the Compendium |
| End to end | Playwright per screen: phone, small, sideways, tablet, desktop, and WebGL 2; screenshots |

How each is run: docs/systems/testing.md.

## Release

A static site: the build of `apps/client` with its assets, served from any static host with HTTPS (the director picks it at
M5.G1). `pnpm release` checks, builds and packs a folder with a version, `release:deploy` puts it live or rolls back (docs/systems/release.md); CI runs the checks on every push from the MVP gate
on. A release never breaks a profile: the host's migrations run first, and a golden run from each previous rules
version still replays with its own content.

## Privacy

No account, no server, no tracking in the MVP. The profile stays on the device; export and import are files the player
holds. Playtest metrics (M5.D3) are opt-in, anonymous (a random id per install), sent only to `VITE_METRICS_URL` when it is
set, and list what they send in Settings (docs/systems/metrics.md).
