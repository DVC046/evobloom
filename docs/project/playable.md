# What plays

What a person can do in the running game today, and how to get there. Update it whenever that changes (a new organism,
mutation, screen or dev parameter).

`pnpm dev` → http://localhost:5490 (+10 per `DEV_SLOT`); `pnpm dev:phone` for a real phone (setup.md#a-phone). The title shows a little pool (silt, rocks, swaying fronds, drifting
motes and the Blob breathing), the version, the renderer and where saves live. **Play** opens a run on the first pool (each run of a visit on the next seed); **Archive** is closed (M4.C2). **Settings** sets the language, kept over a reload; `?fresh` starts on a new profile that is not saved. `/?gallery` shows the kit (buttons, chips, meters, panels, mutation cards, toggles,
icons); `?lang=qps` stretches every text; `?gl=webgl2` forces the fallback renderer;
`?perf` shows what a frame costs. `/?field` (development) shows every material under the game's light, followed by its camera; `/?field&fx` plays every feedback effect round it. `/?input` (development) is a
marker to swim by thumb, mouse or keys (`/?input=follow`: it follows the finger).

**`/?play=first_pool`** (development) is the first pool to swim, from the start (north-west) to the green light where the Genesis
Node will stand (south-east), by thumb, held mouse or WASD and arrows. The creature is the Primitive Blob: it stretches as
it swims, wobbles after a turn, squashes when it stops and breathes at rest; it eats the pool's food (nutrient motes, algae that lose a frond per bite), and each bite and spark of energy flies into it; it swells through its size classes, the camera easing out; at each threshold of energy the pool dims and stops, and three mutation cards rise:
tap a card twice (or click it twice, or press 1, 2, 3 and Enter) and its part grows on the creature, the Propulsion Tail at the rear (a
burst after a sharp turn), the Reinforced Membrane's plates (more health) or the Absorption Pores at the front (food drifts in), and now Regenerative Cells (health comes back after a while unharmed; a placeholder bead until its model, M2.B1); Electric Membrane and Camouflage Skin play in the rules but wait for research or `?unlock=all` (M2.D2); the mutations' effects show (the pulse charging and going off, a heal's glow, a synergy's flare, a burst's wake and its charge, camouflage's veil on the skin: `/?field&fx=fx_pulse,…` plays them); the pool's organisms live there: nutrient cells drift, two small hunters roam and the predator holds its den in the south-west; a hunter throws its fins wide and the predator thrusts its lit jaw out before they lunge, the lane on the floor, then bite and can kill; the run is won after 40 energy, two evolutions and 3 seconds in the green light: a moment later its result shows; the Genesis Node sleeps on the goal, opens as the creature holds in its light once the last step comes up, and stands open once won; `&seed=7` gives it another seed (1 without; each run after it the next one); the HUD shows health, the ring toward the next evolution, the objective and an arrow at the edge toward a hunter out of view; the pause button or Escape pauses, with Resume, Restart (a new run on the next seed) and Quit the run. A run that ends (won, dissolved or quit) shows a simple result: how it ended, the time, the size class and the mutations taken, then Play again (focused: Enter) or Title (Escape).
`/?play&dev` adds the dev panel: hold, step, slow motion, reaches, homes, and the run saved as a file for `pnpm play` (docs/systems/testing.md#the-dev-panel).

The reference phone for budgets is not chosen yet (M0.G1 names it).
