# M0 · Foundation (mvp)

**Goal:** the Primitive Blob swims through a seeded pool on a phone and on a desktop, in the real renderer, from the
real simulation, with a recorded log that replays to the same result.
**Order:** the bootstrap (D0a → D0b → D0c) is done. A1, A2, B1, C1, D1 and D2 are free at once.

## Bootstrap

### M0.D0a · The repository and the tooling
- lane: D · size: L · needs: —
- touches: package.json, tools/**, .githooks/**, .github/**, .claude/**
- read: docs/adr/0017-trunk-based-parallel-work.md · docs/adr/0020-tooling.md
- do: The workspace, the board, sync, quick, quiet, the pre-push hook, generation, validation, CI, the skills.
- done when: `pnpm check:fast` runs on an empty workspace and `pnpm work` prints the board.

### M0.D0b · The design documents and the cards
- lane: D · size: L · needs: M0.D0a
- touches: docs/**, CLAUDE.md
- read: docs/game/concept/README.md
- do: The GDD, the Compendium with redesigns and prompts, the technical design, the ADRs, the lanes and
  the cards up to the MVP; a summary of what follows it.
- done when: The docs tests pass and `pnpm work next` offers a card in every lane.

### M0.D0c · The skeletons: schemas, content, client, e2e
- lane: D · size: L · needs: M0.D0a
- touches: packages/**, apps/**, e2e/**
- read: docs/architecture/technical-design.md#the-shape
- do: Content schemas with the MVP's data (body, mutations, organisms, resources, events, biome, modules, objective), the
  adaptive client shell with the kit, the title pool, settings and gallery, empty worldgen, game-core and host, e2e on five
  screens and WebGL 2.
- done when: `pnpm check` and `pnpm e2e --all` are green and the title was looked at on every screen.

## Lane A

### M0.A1 · The world and the 60 Hz step
- lane: A · size: M · needs: M0.D0c
- touches: packages/game-core/src/world.ts, packages/game-core/src/step.ts, packages/game-core/src/input.ts,
  packages/game-core/src/events.ts, packages/game-core/src/hash.ts, packages/game-core/src/index.ts
- read: docs/lanes/A-rules-and-simulation.md · docs/architecture/technical-design.md#the-simulation ·
  docs/adr/0002-a-deterministic-60-hz-simulation.md · docs/adr/0004-one-input-boundary.md
- do: `createWorld({ map, content, seed, start })`, `step(world, frame)` with the ordered system list (empty systems),
  `InputFrame` with its limits and quantizing helpers, the event buffer, `hashWorld`, `RULES_VERSION`, the `Content` type
  the simulation needs. Use a hand-written map in tests until A2 lands. Write `docs/systems/simulation.md`.
- done when: Equal seeds and frames give equal hashes over 10,000 steps, a different frame changes the hash, and the pinned
  golden hash is in a test.

### M0.A2 · The map: cells, modules, a hand-made pool
- lane: A · size: M · needs: M0.D0c
- touches: packages/worldgen/src/**
- read: docs/lanes/A-rules-and-simulation.md · docs/architecture/technical-design.md#the-map ·
  docs/game/06-generation.md · docs/adr/0012-a-map-from-hand-made-modules.md · docs/systems/simulation.md#the-world
- do: The `PoolMap` (cells, spots, homes, start, goal, module per cell); `assembleMap` for a **fixed** layout of modules with
  rotation and mirroring, doors that meet and sealed ones; reachability by radius; problems instead of throws. The sample
  "first pool" (start, basin, garden, goal) in `samples.ts`. Write `docs/systems/worldgen.md`.
- done when: All rotations and mirrors of every module are tested, the sample joins its modules, a half-met door is sealed and
  reported, and a printed map of the sample is in a snapshot.

### M0.A3 · The Blob swims
- lane: A · size: M · needs: M0.A1, M0.A2
- touches: packages/game-core/src/move/**, packages/game-core/src/creature/**
- read: docs/lanes/A-rules-and-simulation.md · docs/game/03-creature.md#movement ·
  docs/adr/0014-circles-on-a-cell-grid.md
- do: The creature from the body's data (health, speed, acceleration in steps, radius by class). Circle against rock cells
  with sliding and a maximum move per step; acceleration toward the input; facing from velocity. `module_entered` events.
  A passage narrower than the body is not passed.
- done when: Property tests: never inside rock from any start and any input for 5,000 steps; diagonal into a wall slides at the
  right speed; a two-cell gap is passed up to class 3 (1.9 u wide) and refused from class 4; the golden
  hash is updated.

### M0.A4 · The input log, the runner and the cost
- lane: A · size: S · needs: M0.A1, M0.A2
- touches: packages/game-core/src/log.ts, packages/game-core/src/run.ts, packages/game-core/src/cost.slow.test.ts
- read: docs/architecture/technical-design.md#the-simulation · docs/adr/0002-a-deterministic-60-hz-simulation.md
- do: `encodeLog` and `decodeLog` (runs of equal frames, bounded, strict on bad data), `run({ map, content, seed, log })` to the
  end state, golden runs as files (map sample, seed, log, hash). A slow test that measures the cost of a step.
- done when: A log played step by step and one replayed by `run` give one hash; malformed and oversized logs are refused; the
  cost per step is in docs/systems/simulation.md against the aim (0.5 ms on a mid phone).

## Lane B

### M0.B1 · The asset kit, ported
- lane: B · size: M · needs: M0.D0c
- touches: tools/assetkit/**
- read: docs/lanes/B-world-and-art.md · docs/architecture/technical-design.md#assets ·
  docs/adr/0005-simple-low-poly-assets-on-a-lasting-contract.md · docs/game/11-art-direction.md#the-material-slots
- do: Port underkeep's `tools/assetkit` (kernel, primitives, transform, merge, mirror, jitter from a named `Rng`, flat normals,
  `defineAsset` with checks, deterministic glb with named nodes) and adapt it to our categories, slots, sockets and budgets
  (`packages/shared/src/rules/assets.ts`); add the icosphere and the blob (a squashed sphere) primitives. Write
  `docs/systems/assets.md`.
- done when: A sample asset builds twice to equal bytes and loads with gltf-transform; wrong slots, sizes, sockets and budgets
  are refused with a clear sentence.

### M0.B2 · The asset pipeline, ported: build, sheet, manifest
- lane: B · size: M · needs: M0.B1
- touches: tools/pipeline/**, tools/assetkit/src/**, apps/client/vite.config.ts, package.json, tools/validation/src/generate.ts
- read: docs/architecture/technical-design.md#assets · docs/systems/tooling.md#commands
- do: Port underkeep's `tools/pipeline`: `pnpm assets` (all to `.build/assets` with hashes and a typed manifest, unchanged ones
  skipped), `pnpm asset <id>` (one sheet: game view at the game's angle, front, wireframe, numbers; `--diff`), assets served by
  Vite and copied into the build; clips and declared motion (spin, pulse, bob, slide, sway). The generated table
  `docs/game/compendium/assets.md` through `pnpm gen`.
- done when: Changing one spec rebuilds only it, the client can fetch it by the manifest, and a sheet was looked at.

### M0.B3 · Sockets and the modular creature
- lane: B · size: S · needs: M0.B1
- touches: tools/assetkit/src/sockets.ts, tools/assetkit/src/sockets.test.ts
- read: docs/adr/0015-one-modular-creature.md · docs/game/compendium/README.md#the-contract-of-every-model
- do: Sockets as named points with a direction on a body spec; a part spec names its socket; the kit checks that a part's origin
  and size fit, and exports sockets as empty named nodes the client can find. A test body with two test parts.
- done when: A part on a missing socket and an oversized part are refused; the exported nodes are read back with their
  transforms.

### M0.B4 · The Primitive Blob and the pool kit, simple
- lane: B · size: M · needs: M0.B2, M0.B3
- touches: assets/body/**, assets/terrain/**, assets/prop/**, assets/scenes/**, tools/pipeline/src/**
- read: docs/game/compendium/creature.md#the-primitive-blob · docs/game/compendium/pool.md#silt-floor ·
  docs/game/compendium/pool.md#rock-block · docs/game/compendium/pool.md#algae-frond
- do: `primitive_blob` with all nodes, sockets and clips; `silt_floor` (3 variants), `rock_block` (3 variants), `algae_frond`,
  built as the "Now" of their entries. For the module's sheet, port underkeep's scenes (`assets/scenes/<id>.ts`, several assets
  placed together, `pnpm asset <scene>`; its `discover.ts`, `sheet.ts`, `buildOf`), which M0.B2 left out.
- done when: The asset tests pass within budget, a sheet of a 16 × 16 module built from the pieces has no gaps, and the Blob is
  recognised from above at 64 px.

## Lane C

### M0.C1 · The game canvas, the materials and the camera
- lane: C · size: M · needs: M0.D0c
- touches: apps/client/src/rendering/materials/**, apps/client/src/rendering/camera/**, apps/client/src/game/GameCanvas.tsx
- read: docs/lanes/C-client-and-feel.md · docs/architecture/technical-design.md#client ·
  docs/game/11-art-direction.md#camera · docs/game/11-art-direction.md#light · docs/adr/0007-webgpu-renderer-and-tsl.md
- do: One lazy canvas; the material library, one TSL material per slot, glow slots by uniform, the membrane's fresnel rim; the
  light from the surface; the top-down follow camera with zoom by size class and layout; pixel ratio that falls when frames
  run long; `?perf`. The title uses the same library. The asset sheets' stand-in slot colours
  (`tools/pipeline/src/looks.ts`) then come from the library's.
- done when: A field of boxes and spheres on both backends looks as section "Light" says, on phone and desktop screenshots,
  within the draw-call budget; the frame time is in docs/systems/client.md.

### M0.C2 · Input: one thumb, mouse and keys
- lane: C · size: M · needs: M0.A1
- touches: apps/client/src/input/**
- read: docs/game/14-controls.md · docs/adr/0004-one-input-boundary.md ·
  docs/adr/0010-touch-mouse-and-keyboard-from-day-one.md
- do: `InputState` and one `InputFrame` per step; the floating stick that appears under the thumb and the follow-finger option;
  WASD and arrows by `event.code`; the mouse held to steer toward the cursor; the last used device is known; browser gestures
  off over the game; lost focus releases everything. Write `docs/systems/input.md`.
- done when: Unit tests drive each device to the same frames; an e2e spec moves a test marker by touch, by mouse and by keys.

### M0.C3 · The session: swim the pool
- lane: C · size: M · needs: M0.A3, M0.B4, M0.C1, M0.C2
- touches: apps/client/src/game/**, apps/client/src/rendering/pool/**, apps/client/src/app/flow.ts, apps/client/src/main.tsx
- read: docs/architecture/technical-design.md#client · docs/systems/client.md · docs/systems/input.md
- do: The session owns the world, the accumulator and the log; steps at 60 Hz, interpolates, catches up at most five steps,
  pauses in a hidden tab. The map drawn with the pool kit by instances; the Blob as a sphere until C4. Screen `run` with
  `?play=<sample>` in development; `window.__game` gains the world's projection and the log.
  `PlayArea` under the HUD; the `aim` for mouse and follow-finger from the camera.
- done when: The sample pool is swum end to end by touch and by keys on a real phone; leaving and re-entering leaks nothing;
  screenshots for phone, sideways and desktop.

### M0.C4 · The Blob on screen
- lane: C · size: S · needs: M0.B4, M0.C3
- touches: apps/client/src/game/creature/**
- read: docs/adr/0016-rigid-parts-and-procedural-squash.md · docs/game/compendium/creature.md#the-primitive-blob ·
  docs/game/11-art-direction.md#motion
- do: The Blob's model plays the clip of its state; squash and stretch with speed (volume kept), a wobble after a turn, the
  idle breath, all procedural; facing turns quickly but not instantly (drawn only). Tuning values in one table.
- done when: Swimming, stopping and turning look alive in a recorded sequence on the phone project, and the simulation is
  untouched.

## Lane D

### M0.D1 · The host seam and the profile
- lane: D · size: M · needs: M0.D0c
- touches: packages/host/src/**, packages/shared/src/schemas/profile.ts, apps/client/src/platform/host.ts
- read: docs/lanes/D-platform.md · docs/architecture/technical-design.md#the-host-seam ·
  docs/adr/0006-local-first-no-server-before-the-mvp.md · docs/adr/0023-a-versioned-profile-behind-the-host-seam.md
- do: The `Host` interface (`load` now; the other ops typed and stubbed), `Profile` v1 (settings, an empty archive, Insight 0)
  with a migration chain, `MemoryHost`, `BrowserHost` on IndexedDB with a localStorage fallback; settings move behind it.
  `?fresh` starts a memory profile. Write `docs/systems/host.md`.
- done when: Tests cover a new profile, a migrated old one, a corrupt one (reported, kept aside, never silently reset) and full
  storage; the settings survive a reload in the smoke spec.

### M0.D2 · A phone on the desk
- lane: D · size: S · needs: M0.D0c
- touches: tools/scripts/dev-phone.mjs, package.json, docs/project/setup.md
- read: docs/systems/tooling.md · docs/project/setup.md
- do: `pnpm dev:phone`: Vite on the local network for this slot's port, a QR code of the address in the terminal, a note when
  the firewall blocks it; port underkeep's script and adapt it. A section in setup.md for iPhone and Android.
- done when: A real phone opens the title from the QR code on Windows and macOS, and setup.md says what to do when it does not.

### M0.D3 · The GameDriver plays
- lane: D · size: S · needs: M0.C3, M0.A4
- touches: e2e/fixtures/**, e2e/specs/swim.spec.ts
- read: docs/systems/testing.md#the-gamedriver · docs/systems/testing.md#the-dev-handle
- do: `game.play(sample, seed)`, `game.swimTo(cell)` through real touch or keys by project, `game.state()`, `game.log()`; waits on
  steps, never on time. A spec that crosses the sample pool and replays its log in Node to the same hash.
- done when: The swim spec passes on all six projects, and browser and Node agree on the hash.

## Gate

### M0.G1 · Gate: swim it on a phone
- lane: G · size: S · needs: M0.A4, M0.C4, M0.D1, M0.D2, M0.D3
- touches: docs/project/**
- read: docs/roadmap.md · docs/project/playable.md
- do: **The machine half ran on 2026-12-23** (playtest.md; frame times: client.md#what-a-frame-costs): every picture looked at, logs
  rotated, two tests that failed on a busy machine went to M1.D3 and M2.D3. **Left, for the director on real phones:**
  (1) On this computer stop `pnpm dev`, then `pnpm dev:phone "?play=first_pool&perf"`; scan the code with an iPhone and an Android phone on
  the same Wi-Fi. If the page does not open: setup.md#a-phone (this PC's firewall blocks Node; Android by USB needs no change to it).
  (2) Swim from the start to the green light and back for two minutes. Note the phone's model, browser, and the top line's fps, ms and
  renderer: at rest, swimming, and near the predator.
  (3) Say whether the stick follows the thumb: too slow, too twitchy, in the way? (`CONTROLS` is then tuned.) Swim it on a desktop too.
  (4) Name the reference phone (playable.md). Then the `CHECK` lines of playtest.md, and step 1 once from a Mac.
  Whoever holds the card writes it all in playtest.md and in client.md's table, and makes a card if it is under 60 a second.
- done when: All green, 60 frames a second on the reference phone (or a card that gets there), the director has swum it.
