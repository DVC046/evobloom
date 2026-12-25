# M5 · The MVP (mvp)

**Goal:** give it to strangers: the first session teaches itself, the balance holds, sound and looks are finished
simple, every setting and accessibility need is met, it installs and plays offline, it is fast on mid phones, and it
is released as a static site. It ends at **M5.G1, the MVP gate**; chained work stops there.

Re-read at M5.G0 (2026-12-25) against docs/game/15-scope.md#the-mvp: the biome, body, mutations, synergies, organisms, resources,
events, objective and systems are built. Left of the list: sound (B1, C1), installable and offline (D1). A new setting is a field of
`Settings` with a `.catch` default, which old profiles read without a new version; any other change of the profile raises it.

### M5.G0 · Re-read the plan before the last stretch
- lane: G · size: S · needs: M4.C4, M4.D2, M4.B2, M4.A4, M4.D3
- touches: docs/milestones/**, docs/game/**
- read: docs/game/15-scope.md#the-mvp · docs/project/playtest.md
- do: As M2.G0 (for M4.G1). Compare docs/game/15-scope.md with the game and make a card for each gap; ask the director for the
  static host and the domain (M5.D4 does not wait for the answer).
- done when: The docs tests pass, every line of the MVP list is built or has a card, every lane has a free one.

## Lane A

### M5.A1 · The first session teaches: the rules
- lane: A · size: M · needs: M5.G0
- touches: packages/shared/src/schemas/**, packages/game-data/data/lessons/**, packages/game-data/locales/en/content.json,
  packages/game-core/src/lessons.ts, packages/game-core/src/world.ts, packages/host/src/**, tools/validation/src/kinds.ts
- read: docs/game/02-core-loop.md#short-sessions · docs/game/10-design-guidance.md#rules-of-thumb ·
  docs/systems/host.md#a-run-starts-from-the-profile · docs/systems/host.md#the-profile
- do: The kind `lessons` (a condition over events, a text key, what lights up, when it is done); five: swim, eat, grow, evolve,
  beware. They watch a run and never change it. The profile keeps the lessons done (a new version, its migration). The first run is
  gentle: a chosen seed, and a `RunStart` option that lengthens the biome's `calm` (1,200 steps, there already); it is in the
  world's origin and the run file (`run-file.ts`: a new version). Raise `RULES_VERSION` if a hash moves. On screen: M5.C4.
- done when: Each lesson completes in a golden run; a skipped lesson never blocks; a gentle run saved replays to its hash.

### M5.A2 · The balance pass
- lane: A · size: M · needs: M5.G0
- touches: packages/game-data/data/**, packages/game-core/src/balance.slow.test.ts, packages/game-core/src/players/**
- read: docs/game/10-design-guidance.md#what-we-measure · docs/systems/balance.md · docs/project/debt.md
- do: First the pressure: the cautious player should die now and then (0 of 200), its median staying in its band; every player wins 98 %
  or more, so no win rate tells mutations or synergies apart before that. Then no synergy wins more than 1.5× the average. Picks: the
  cautious and greedy players choose by family (they never take some), so only the random one measures the offer: each mutation 10–30 %
  of its choices (2026-12-24: 12–24 %, Electric Membrane 7 %). The objective's second step never shows: 100 energy comes with the
  fifth evolution, so `Evolve 3` passes at once. A first win within three runs is people's to show (M5.G1). Tune data; code only to
  measure. The two debt lines of this card.
- done when: The slow tier asserts the targets; balance.md and the GDD's tables equal the data.

## Lane B

### M5.B1 · Sound recipes and music
- lane: B · size: M · needs: M5.G0
- touches: packages/game-data/data/sounds/**, packages/shared/src/schemas/content.ts, tools/validation/src/kinds.ts
- read: docs/game/12-audio.md · docs/game/compendium/ui-and-audio.md#sounds
- do: The kind `sounds` (oscillators, envelopes, filters, noise, a little randomness per play); every row of the table; two generative
  music pads and the ambience bed as data.
- done when: Every event of the table has its recipe; a page in `?gallery` plays each.

### M5.B2 · The visual polish pass: the pool
- lane: B · size: M · needs: M5.G0
- touches: assets/**, apps/client/src/rendering/pool/**, apps/client/src/rendering/scene/**, apps/client/src/rendering/portrait/**,
  apps/client/src/rendering/effects/caustics.tsx, apps/client/src/game/organisms/**
- read: docs/game/11-art-direction.md · docs/systems/pool-scene.md · docs/project/debt.md
- do: All sheets side by side corrected to one family; light and colour of the pool on phone and desktop. This card's debt lines: the
  Spore Drifter's empty portrait first (the Archive shows it), its pop out of `burst`, the busy caustics. Effects: M5.B3.
- done when: Before and after screenshots of five seeds; all seven organisms have a portrait in the Archive.

### M5.B3 · Effects that read at once, and without colour
- lane: B · size: S · needs: M5.C2
- touches: apps/client/src/rendering/effects/**, apps/client/src/ui/hud/**
- read: docs/game/11-art-direction.md#the-colour-language · docs/game/compendium/effects.md · docs/systems/hud.md · docs/project/debt.md
- do: Split from M5.B2. Effects readable when three happen at once; the colour-blind setting (M5.C2) draws a pattern on every warning.
  This card's debt lines: `fx_discovery`'s short label, the event banner over the choice's middle card on a phone on its side.
- done when: Screenshots with three effects at once and with the patterns, also in greyscale: each danger is told apart. (A
  stranger naming them from a still: M5.G1.)

## Lane C

### M5.C1 · Audio in the game
- lane: C · size: M · needs: M5.B1, M5.C2
- touches: apps/client/src/audio/**, apps/client/src/game/session.ts, apps/client/src/ui/kit/**
- read: docs/systems/settings.md · docs/game/12-audio.md#rules · docs/systems/audio.md · docs/game/compendium/ui-and-audio.md#sounds
- do: Play the recipes with the synthesiser of M5.B1 (a cue by its `on`, never by id): buses (music, effects, ambience) on the volumes and mute of M5.C2, positions from the world (an
  event's three sounds: `eventSoundOf` in `ui/hud/sounds.ts`), ducking under the mutation chime, a click on every kit button;
  nothing before the first touch, a hidden tab and a paused run are silent. Complete `docs/systems/audio.md`.
- done when: An e2e spec sees each event of the table start its sound, none before a touch, none when muted; the warning is louder
  than the music in a rendered mix. (Ten minutes on a phone's speaker: M5.G1.)

### M5.C2 · Settings: sound, picture, text
- lane: C · size: M · needs: M5.G0
- touches: packages/shared/src/schemas/profile.ts, apps/client/src/settings/**, apps/client/src/ui/screens/Settings.tsx,
  apps/client/src/ui/kit/**, apps/client/src/rendering/quality/**, apps/client/src/game/**, packages/game-data/locales/en/ui.json
- read: docs/game/13-ui-ux.md#rules · docs/systems/client.md#settings · docs/systems/client.md#the-kit
- do: Only the language is there. Add: the volumes of music and effects and a mute (kept here, played by M5.C1), graphics quality
  (automatic, or fixed), reduced motion (follows the device, or on), text size, colour-blind patterns (drawn by M5.B3). Seven places
  ask `matchMedia('(prefers-reduced-motion…')` or its CSS on their own: one hook and one attribute instead. The screen in groups,
  since M5.C5, D1 and D3 add theirs.
- done when: Every setting survives a reload; quality, motion and text size change what they say in an e2e spec.

### M5.C3 · Accessibility and the small screen
- lane: C · size: M · needs: M5.C2, M5.C4, M5.C5
- touches: apps/client/src/ui/**, e2e/**
- read: docs/game/13-ui-ux.md#rules · docs/game/14-controls.md#rules · docs/systems/menus.md
- do: Focus order, names for screen readers in menus, contrast, 44 px targets, the largest text on 360 × 640; menus by keyboard alone:
  every screen of 13-ui-ux.md, the pause menu, the lessons and the results too. Met in M5.C2: with the largest text in the
  pseudo-locale the title's name leaves the window at 360 × 640, and its lines touch both edges sideways.
- done when: An automatic accessibility check passes on every screen; screenshots at 360 × 640 with large text.

### M5.C4 · The first session teaches: on screen
- lane: C · size: S · needs: M5.A1
- touches: apps/client/src/ui/hud/**, apps/client/src/game/session.ts, apps/client/src/game/samples.ts,
  packages/game-data/locales/en/ui.json, e2e/specs/**
- read: docs/game/13-ui-ux.md#the-hud · docs/game/14-controls.md#rules · docs/systems/hud.md · docs/systems/lessons.md
- do: M5.A1's lessons in the run: one short line at a time, clear of the thumb and the event banner, what it is about lit up, the hint
  for the device used last (a thumb, keys, a mouse); a way to skip. A new profile's first run is the gentle one; a lesson done is saved
  and never comes back.
- done when: An e2e spec plays a new profile through the lessons by touch and by keys, and its second run shows none; screenshots
  in each layout and in the pseudo-locale.

### M5.C5 · Settings: controls, the profile's file, the pause menu
- lane: C · size: M · needs: M5.C2
- touches: packages/shared/src/schemas/profile.ts, apps/client/src/input/**, apps/client/src/platform/**,
  apps/client/src/ui/screens/Settings.tsx, apps/client/src/ui/hud/Hud.tsx, packages/game-data/locales/en/ui.json
- read: docs/systems/settings.md · docs/game/14-controls.md · docs/systems/input.md · docs/systems/host.md#export-and-import
- do: Split from M5.C2. Controls: the floating stick, follow-finger (built, `touchMode`) or the fixed stick (to build in `input/`), stick
  size, left-handed; vibration (a function of `platform/`, silent where the browser has none). The profile's export and import: the
  file's buttons, a confirmation, each refusal as a text, the imported language adopted. Settings from the pause menu, over the
  paused run without ending it.
- done when: An e2e spec swims with each control, exports a profile and imports it into a fresh one, and changes a setting in a paused
  run that then goes on.

### M5.C6 · A new pool every visit
- lane: C · size: S · needs: M5.G0
- touches: apps/client/src/game/samples.ts, apps/client/src/game/session.test.ts, e2e/**
- read: docs/systems/client.md#the-session · docs/systems/testing.md#the-gamedriver
- do: Every visit's first run is on seed 1 (`seedOf`), so everyone always starts in the same pool (found for M3.G1). Draw a visit's
  first seed outside the simulation (`crypto.getRandomValues`); the next runs go on from it as now. `?seed=` still fixes it, and
  every spec that counts on seed 1 says so.
- done when: Two visits without `?seed=` start on different pools; `pnpm e2e run` and `flow` pass, and a saved run replays.

## Lane D

### M5.D1 · Installable and offline
- lane: D · size: S · needs: M5.G0
- touches: apps/client/public/**, apps/client/src/platform/**, apps/client/vite.config.ts, apps/client/index.html,
  apps/client/src/ui/screens/Settings.tsx, e2e/**
- read: docs/adr/0009-browser-first-then-android-then-desktop.md · docs/architecture/technical-design.md#platforms
- do: The manifest is there with one SVG icon. A service worker that keeps the build and its assets, a quiet notice for a new version
  (never during a run), PNG icons in all sizes (maskable, Apple's), install from Settings (one row there), wake lock during a run.
  The e2e runs on the dev server: this needs a project on the build (`vite preview`).
- done when: On the build, a run plays with the network off after one visit; an update never mixes two versions. (Installed on a real
  Android phone and an iPhone: M5.G1.)

### M5.D2 · Fast on mid phones
- lane: D · size: M · needs: M5.B2, M5.B3
- touches: apps/client/src/rendering/**, apps/client/src/perf/**, apps/client/vite.config.ts, e2e/specs/perf.spec.ts,
  packages/game-core/src/cost.slow.test.ts
- read: docs/systems/performance.md · docs/systems/client.md#what-a-frame-costs · docs/project/debt.md
- do: Shaders prepared before a run (it stands 2.5 s as it opens); the quality steps switch by themselves within M5.C2's setting; what
  loads first; the three.js chunk (443 kB gzipped); an opening budget timed on the build; `cost.slow.test.ts` that does not fail
  beside other work. Slowed 4 times a frame takes 27–40 ms, nearly all of it three's render: fewer draws, cheaper materials.
- done when: On the build: first load under 1.5 MB, the game under 4 MB, compressed; no frame over 200 ms as a run opens on a desktop;
  30 fps with the processor 4 times slower. (60 fps, memory and heat after ten minutes on the reference phone: M5.G1.)

### M5.D3 · Playtest metrics, opt-in
- lane: D · size: M · needs: M5.C2
- touches: apps/client/src/platform/metrics.ts, apps/client/src/ui/screens/Settings.tsx, packages/shared/src/schemas/**,
  apps/collector/**, tools/scripts/**, package.json
- read: docs/architecture/technical-design.md#privacy · docs/game/10-design-guidance.md#what-we-measure
- do: A short list of events (no free text, no personal data), off unless the player opts in with a switch in Settings that lists what
  is sent, sent in batches to `VITE_METRICS_URL`; a tiny collector (`apps/collector`, a tool for the playtest, no server the game
  needs: ADR 0006) that writes them to files without addresses; `pnpm metrics` prints the table of targets with real values.
- done when: Every metric comes out of a simulated week; losing events never disturbs play; nothing leaves the page before the switch.
  (The wording and the data are reviewed before strangers are asked: M5.G1.)

### M5.D4 · Release
- lane: D · size: M · needs: M5.D1
- touches: tools/scripts/release.mjs, .github/workflows/**, package.json, docs/systems/release.md, docs/architecture/technical-design.md
- read: docs/architecture/technical-design.md#release · docs/systems/tooling.md · docs/systems/testing.md#ci
- do: `pnpm release` builds, checks, versions and packs a folder; `pnpm release:serve` serves it locally as a static host would;
  deploying is one step behind an adapter for the host the director picks (a folder copy until then). CI packs a release too, still
  run by hand: M5.G1 turns pushes on. Write `docs/systems/release.md`.
- done when: A release and a rollback on the local static host; the profile of the previous release migrates. Deploying to
  the real host is on M5.G1.

### M5.D5 · Firefox and Safari
- lane: D · size: S · needs: M5.G0
- touches: e2e/playwright.config.ts, e2e/specs/**, tools/scripts/e2e.mjs
- read: docs/systems/testing.md#three-tiers · docs/systems/testing.md#e2e-by-area · docs/architecture/technical-design.md#platforms
- do: Firefox and WebKit projects for the smoke and run specs, outside `--all` (which takes 40 to 60 minutes already); fix what differs.
  Playwright's WebKit is not Safari: what it cannot draw or play here is noted for a real iPhone on M5.G1.
- done when: The run spec passes on both and gives the same hash as Node.

## Gate

### M5.G1 · The MVP gate
- lane: G · size: L · needs: M0.G1, M1.G1, M2.G1, M3.G1, M4.G1, M5.A2, M5.C1, M5.C3, M5.C6, M5.D2, M5.D3, M5.D4, M5.D5
- touches: docs/**, .github/workflows/ci.yml
- read: docs/game/15-scope.md · docs/roadmap-full.md
- do: `pnpm check`, `pnpm e2e --all`, the MVP list line by line; the `mvp` debt decided. **The director:** picks the static host and a
  domain; then its adapter (docs/systems/release.md), the deploy, CI on every push (`ci.yml`). On a real Android phone and an iPhone: installed, a run in flight mode, 60 fps
  and the heat after ten minutes on the reference phone, ten minutes of sound on its speaker, the vibration felt and the fixed stick by thumb (warnings win over music; every
  recipe by ear in `/?gallery`, the six chimes told apart); on the iPhone, sound also after a call and a locked screen, and
  a whole run in Safari: the stick dragged by a thumb, WebGPU, the speed (Playwright's WebKit swam by keys, on WebGL 2: M5.D5). The menus once with TalkBack and VoiceOver; whether the page may pinch-zoom (off:
  docs/systems/menus.md#accessibility). A stranger
  names each danger from a still. The metrics' wording and data reviewed by whoever answers for data protection. Then a closed circle
  of 20 to 50 people for two weeks; the metrics against their aims, a first win within three runs. Do careful people die now and then? No data
  tried killed the cautious scripted player (M5.A2, docs/systems/balance.md#the-balance-pass-m5a2): a size-4 creature is hunted by
  nothing; if they should, the measured lever is the Basic Predator's size class 5. What follows: docs/roadmap-full.md.
- done when: The director says it ships. **Chained work stops here.**
