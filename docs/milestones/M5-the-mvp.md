# M5 · The MVP (mvp)

**Goal:** give it to strangers: the first session teaches itself, the balance holds, sound and looks are finished
simple, every setting and accessibility need is met, it installs and plays offline, it is fast on mid phones, and it
is released as a static site. It ends at **M5.G1, the MVP gate**; chained work stops there.

### M5.G0 · Re-read the plan before the last stretch
- lane: G · size: S · needs: M4.C4, M4.D2, M4.B2, M4.A4, M4.D3
- touches: docs/milestones/**, docs/game/**
- read: docs/game/15-scope.md#the-mvp · docs/project/playtest.md
- do: As M2.G0 (for M4.G1). Compare docs/game/15-scope.md with the game and make a card for each gap; ask the director for the
  static host and the domain (M5.D4 does not wait for the answer).
- done when: The docs tests pass, every line of the MVP list is built or has a card, every lane has a free one.

## Lane A

### M5.A1 · The first session teaches
- lane: A · size: M · needs: M5.G0
- touches: packages/shared/src/schemas/content.ts, packages/game-data/data/lessons/**, packages/game-core/src/lessons.ts,
  tools/validation/src/kinds.ts
- read: docs/game/02-core-loop.md#short-sessions · docs/game/10-design-guidance.md#rules-of-thumb
- do: The kind `lessons` (a condition over events, a text key, what lights up, when it is done); the first run uses a gentle seed and
  a calmer biome setting (`calm`); five lessons: swim, eat, grow, evolve, beware.
- done when: Each lesson completes in a golden run; a skipped lesson never blocks.

### M5.A2 · The balance pass
- lane: A · size: M · needs: M5.G0
- touches: packages/game-data/data/**, packages/game-core/src/balance.slow.test.ts
- read: docs/game/10-design-guidance.md#what-we-measure · docs/systems/simulation.md
- do: With `pnpm balance` and the playtest notes: run length 1–3 minutes (docs/game/02-core-loop.md), first win within three runs for a cautious player, every
  mutation picked in 10–30 % of offers, no synergy winning more than 1.5× the average; the cautious player dies now and then (none died in M3.A6's
  200 seeds: tune the pressure, the medians staying in their bands). Tune data only. The
  objective's second step never shows: 100 energy comes with the fifth evolution, so `Evolve 3` passes at once.
- done when: The slow tier asserts the targets; the GDD tables equal the data.

## Lane B

### M5.B1 · Sound recipes and music
- lane: B · size: M · needs: M5.G0
- touches: packages/game-data/data/sounds/**, packages/shared/src/schemas/content.ts, tools/validation/src/kinds.ts
- read: docs/game/12-audio.md · docs/game/compendium/ui-and-audio.md#sounds
- do: The kind `sounds` (oscillators, envelopes, filters, noise, a little randomness per play); every row of the table; two generative
  music pads and the ambience bed as data.
- done when: Every event of the table has its recipe; a page in `?gallery` plays each.

### M5.B2 · The visual polish pass
- lane: B · size: M · needs: M5.G0
- touches: assets/**, apps/client/src/rendering/**
- read: docs/game/11-art-direction.md · docs/game/compendium/effects.md
- do: All sheets side by side corrected to one family; light and colour of the pool on phone and desktop; effects readable when three
  happen at once; the colour-blind setting's patterns for warnings.
- done when: Before and after screenshots of five seeds; a stranger names each danger from a still picture.

## Lane C

### M5.C1 · Audio in the game
- lane: C · size: M · needs: M5.B1
- touches: apps/client/src/audio/**
- read: docs/game/12-audio.md#rules · docs/architecture/technical-design.md#audio
- do: The synthesiser for recipes, buses (music, effects, ambience), positions from the world (an event's three sounds: `eventSoundOf`
  in `ui/hud/sounds.ts`), ducking under the mutation chime,
  nothing before the first touch, a hidden tab is silent. Write `docs/systems/audio.md`.
- done when: Ten minutes of a run do not annoy; warnings win over music on a phone's speaker.

### M5.C2 · Settings, complete
- lane: C · size: M · needs: M5.G0
- touches: apps/client/src/settings/**, apps/client/src/ui/screens/Settings.tsx, apps/client/src/input/**
- read: docs/game/13-ui-ux.md#rules · docs/systems/client.md#settings · docs/systems/input.md
- do: Sound volumes and mute, graphics quality, reduced motion, text size, colour-blind patterns, controls (stick, follow-finger or
  the fixed stick, still to build in `input/`; stick size, left-handed), vibration, language, export and import of the profile
  (the ops are there, docs/systems/host.md#export-and-import: the file's buttons, a confirmation, the reasons as texts, the imported language adopted);
  Settings also from the pause menu (`ui/hud/Hud.tsx`, left out by M1.C4), over the paused run without ending it.
- done when: Every setting survives a reload and changes what it says in an e2e spec.

### M5.C3 · Accessibility and the small screen
- lane: C · size: M · needs: M5.C2
- touches: apps/client/src/ui/**
- read: docs/game/13-ui-ux.md#rules · docs/game/14-controls.md#rules
- do: Focus order, names for screen readers in menus, contrast, 44 px targets, large text on 360 × 640; menus by keyboard alone.
- done when: An automatic accessibility check passes on every screen; screenshots at 360 × 640 with large text.

## Lane D

### M5.D1 · Installable and offline
- lane: D · size: S · needs: M5.G0
- touches: apps/client/public/**, apps/client/src/platform/**, apps/client/vite.config.ts
- read: docs/adr/0009-browser-first-then-android-then-desktop.md · docs/architecture/technical-design.md#platforms
- do: A service worker that keeps the build and assets, a quiet notice for a new version, icons in all sizes, install from Settings,
  wake lock during a run.
- done when: Installed on Android and iOS; a run plays in flight mode; an update never mixes two versions.

### M5.D2 · Fast on mid phones
- lane: D · size: M · needs: M5.B2
- touches: apps/client/src/rendering/**, apps/client/vite.config.ts, e2e/specs/perf.spec.ts
- read: docs/architecture/technical-design.md#client · docs/systems/client.md
- do: Measure a long run on the reference phone: frame, memory, heat after ten minutes; quality steps that switch by themselves; what
  loads first; shaders prepared before a run. Budgets as tests.
- done when: 60 fps on the reference phone, 30 on a weak one; first load under 1.5 MB, the game under 4 MB, compressed.

### M5.D3 · Playtest metrics, opt-in
- lane: D · size: M · needs: M5.G0
- touches: apps/client/src/platform/metrics.ts, apps/collector/**
- read: docs/architecture/technical-design.md#privacy · docs/game/10-design-guidance.md#what-we-measure
- do: A short list of events (no free text, no personal data), off unless the player opts in, sent in batches to `VITE_METRICS_URL`; a
  tiny collector (`apps/collector`) that writes them to files; `pnpm metrics` prints the table of targets with real values.
- done when: Every metric comes out of a simulated week; losing events never disturbs play.

### M5.D4 · Release
- lane: D · size: M · needs: M5.D1
- touches: tools/scripts/release.mjs, .github/workflows/**, package.json
- read: docs/architecture/technical-design.md#release · docs/systems/tooling.md
- do: `pnpm release` builds, checks, versions and packs a folder; `pnpm release:serve` serves it locally as a static host would;
  deploying is one step behind an adapter for the host the director picks (a folder copy until then); CI on every push.
  Write `docs/systems/release.md`.
- done when: A release and a rollback on the local static host; the profile of the previous release migrates. Deploying to
  the real host is on M5.G1.

### M5.D5 · Firefox and Safari
- lane: D · size: S · needs: M5.G0
- touches: e2e/playwright.config.ts, e2e/specs/**
- read: docs/systems/testing.md#three-tiers · docs/architecture/technical-design.md#platforms
- do: Firefox and WebKit projects for the smoke and run specs; fix what differs.
- done when: The run spec passes on both and gives the same hash as Node.

## Gate

### M5.G1 · The MVP gate
- lane: G · size: L · needs: M0.G1, M1.G1, M2.G1, M3.G1, M4.G1, M5.A1, M5.A2, M5.C1, M5.C3, M5.D2, M5.D3, M5.D4, M5.D5
- touches: docs/**, .github/workflows/ci.yml
- read: docs/game/15-scope.md · docs/roadmap-full.md
- do: `pnpm check`, `pnpm e2e --all`, the MVP list line by line; the deploy to the real host. A closed circle of 20 to 50 people for two weeks; the metrics against
  their aims; the open debt decided. With the director: what follows, from docs/roadmap-full.md.
- done when: The director says it ships. **Chained work stops here.**
