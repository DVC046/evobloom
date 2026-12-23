# Debt

Detail that does not fit a task card (every open item has one: workflow.md#open-items-go-to-a-card). One line per open issue, deleted
when fixed: `- [<the card that fixes it>] what, where, how bad` (tag `mvp` if the MVP gate must not
ship with it).


- [M3.D2] A run file (`packages/shared/src/schemas/run-file.ts`) keeps no `RunStart`: a run recorded with `?unlock=all` (later, with
  research) replays in `pnpm play` and e2e's `replay` on the bare pool and diverges. Fresh-profile runs are unaffected.
- [M3.C1] Organisms only stunned by the pulse (not hurt) do not flash (compendium/effects.md#mutations); the hurt ones show `fx_hurt`.
- [M5.D2] The three.js chunk is 1,632 kB (443 kB gzipped), over Vite's 1,500 kB warning; it was so before the run came (M0.C3).
- [M5.D2] A run's first frames compile its shaders on screen: the picture stands for 0.5–0.8 s after about 7 steps, on a desktop
  (`/?play=first_pool`, tablet project; the same before and after M0.C4).
- [M2.D4] `pnpm e2e --all` after the M2.D4 fixes (2026-12-23, a busy machine, 42 min): 274 passed, 8 failed. Its own: the mutations' run missed
  `fx_heal` in 16 legs (tablet; webgl2 also `fx_discharge`): no bite healed over, so the legs need a bite on purpose; `effects` "every feedback
  effect" had no result within 120 s (phone): the predator did not come. Outside the card's touches, under load: `run` "end to end" stopped
  5.7 u from the goal (phone, tablet), "leaks nothing" no step within 30 s (phone), "swims, turns and stops" filmed 39 of 40 (small; the film
  now measures the canvas each frame, which may be the cause); `input` "floating stick" found no marker in 5 s (sideways).
- [M2.D4] Under load, one tap on a card once took it at once (the e2e driver saw the choice gone after its first tap, about 1 in
  10 offers); the client's choice wants two (`MutationChoice`'s `pick`). Not reproduced by hand; look before M2.G1.
- [M2.D4] `pnpm e2e --all` (M3.G0, a busy machine): `input` "the marker follows a held finger" failed again (small). Why: the marker steers in
  full (`-127,0`) only while far from the finger, then slows to `0,0` as it arrives; a page slow to be read sees only that. The finger was held.
- [M2.D4] `pnpm e2e --all` (M3.G0): `effects` "every feedback effect" had no result within its 60 s on phone, tablet and desktop; `life` "a hurt organism
  flashes" filmed 23 frames of 24 (small). All pass alone on those projects.
- [M2.D4] On M3.B4's mended first pool, with M2.D4's driver fix merged: the effects spec's run with the mutations passed 1 of 2 (phone, one worker). The
  miss ended without `fx_heal` and `fx_discharge`: no bite healed, no charge met. The moved rocks may make it likelier (not measured against the old map).
  10 offers); the client's choice wants two (`MutationChoice`'s `pick`). Likely the driver: it read a taken card's offer a step late and
  pressed again (fixed in M2.D4); look again before M2.G1.
