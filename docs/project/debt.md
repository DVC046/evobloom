# Debt

Detail that does not fit a task card (every open item has one: workflow.md#open-items-go-to-a-card). One line per open issue, deleted
when fixed: `- [<the card that fixes it>] what, where, how bad` (tag `mvp` if the MVP gate must not
ship with it).

- [M5.B2] The Spore Drifter's portrait (`{ kind: 'model', asset: 'spore_drifter' }`, rendering/portrait) is drawn empty: its card in the Archive shows nothing (`e2e-archive-full.png`); the other six organisms draw. Small, but the Archive is where it shows.
- [M5.B2] A spore drifter goes from its flat `burst` pose back to `drift` in one frame when its cloud ends (apps/client/src/game/organisms/states.ts): a pop, small; a regrowing clip or an eased return would fix it.

- [M5.A2] With every role in the pool (M3.A2) Arc Wake cuts a hunted greedy player's bites by 6 % only (0.53 → 0.50 a minute), on the edge of
  `hunted.slow.test.ts`'s 5 %: fewer hunters reach it now. The random player is unhurt for 20 s in 79.5 % of seeds (93.5 % before), drifters mostly (balance.md).
- [M5.D2] The three.js chunk is 1,632 kB (443 kB gzipped), over Vite's 1,500 kB warning; it was so before the run came (M0.C3).
- [M5.D2] A run's first frames compile its shaders on screen: the picture stands for 0.5–0.8 s after about 7 steps, on a desktop
  (`/?play=first_pool`, tablet project; the same before and after M0.C4). On a generated pool's build, 2026-12-24 (M3.D1): two frames of 0.8 and
  1.7–1.8 s after the files are in, a run smooth 3.1–3.6 s after Play (performance.md#opening-a-run).
- [M5.B2] The caustics' pale streaks cover the whole pool even at rest and read busy beside the food on the small phone (`e2e-pools-fed-small.png`, M4.G0).
- [M5.B3] `fx_discovery` plays its ring and rays at a rare find (M4.A1), but not the short label its Compendium entry names (compendium/effects.md#rare-discovery-fx_discovery): a text key over the scene, through the HUD.
- [M5.B3] On a phone on its side the banner of an event going on lies over the middle card of the mutation choice and hides its rarity (`e2e-choice-synergy-offer-sideways.png`, M4.A4); it could wait while an offer is open.
- [M5.D2] A run's opening time has no budget of its own: `perf.spec.ts` times the development server, 2 to 13 s with the machine's load, and only catches
  a hang (30 s, M4.D3). A budget needs the build, on a quiet machine.
- [M5.D2] `cost.slow.test.ts` times the step, so `pnpm check` fails beside a full e2e run (living pool 222 µs against 62.5, 2026-12-24, M4.D3): run it alone.
