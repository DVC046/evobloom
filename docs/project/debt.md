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
- [M2.D4] `pnpm e2e --all` (M2.D3, the machine at 100 % CPU from other sessions, 37 min): `hud` "a meal fills the ring and the
  objective" ran out of its 60 s on the tablet project. Flaky under load only, not looked into.
- [M2.D4] `pnpm e2e --all` (M2.D3): `input` "the marker follows a held finger when asked to" (tablet) read the marker going back
  to "0,0" instead of "-127,0" within 5 s: under load the held finger seems to have let go or its moves come late.
- [M2.D4] The effects spec's run with the mutations (seed 51, `?unlock=all`) passed 4 of 5 on the phone at 100 % CPU; the one
  failure came after its first leg by the den and was not read. The discharge needs the predator to follow into a charge.
- [M2.D4] Under load, one tap on a card once took it at once (the e2e driver saw the choice gone after its first tap, about 1 in
  10 offers); the client's choice wants two (`MutationChoice`'s `pick`). Not reproduced by hand; look before M2.G1.
- [M2.D4] `pnpm e2e --all` (M3.G0, a busy machine): `input` "the marker follows a held finger" failed again (small). Why: the marker steers in
  full (`-127,0`) only while far from the finger, then slows to `0,0` as it arrives; a page slow to be read sees only that. The finger was held.
- [M2.D4] `pnpm e2e --all` (M3.G0): `effects` "every feedback effect" had no result within its 60 s on phone, tablet and desktop; `life` "a hurt organism
  flashes" filmed 23 frames of 24 (small). All pass alone on those projects.
- [M2.D4] On M3.B4's mended first pool, with M2.D4's driver fix merged: the effects spec's run with the mutations passed 1 of 2 (phone, one worker). The
  miss ended without `fx_heal` and `fx_discharge`: no bite healed, no charge met. The moved rocks may make it likelier (not measured against the old map).
