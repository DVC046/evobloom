# 13 · UI and UX

The interface supports quick decisions and stays out of the creature's way. **Membrane and abyss** (ADR 0011): soft,
rounded panels over deep water; one bio-green action per screen; the creature is the picture. Every screen has an
arrangement for each of the four layouts (ADR 0008), works by touch and by mouse and keyboard (ADR 0010), and takes its
text from keys (ADR 0019).

## Screens

| Screen | Holds | Card |
| ------ | ----- | ---- |
| Title | the name, Play, Menu (the main screen), Settings; a little pool with the Blob | bootstrap; M1.C4 opens Play |
| Main | the **favourite creature** large and turning; Play, Archive, Research, Biomes, Collection | M4.C4 |
| Run | the pool and the HUD | M0.C3, M1.C2 |
| Mutation choice | three cards over the paused pool | M1.C3, M2.C2 |
| Pause | resume, restart, settings, quit | M1.C4 |
| Results | what the run achieved | M1.C4 (simple), M4.C1 |
| Archive | organisms, mutations, synergies, events | M4.C2 |
| Research | the nodes, Insight, unlock | M4.C3 |
| Collection | the player's species: portrait, history, rename, favourite | M4.C4 |
| Biomes | the Primordial Pools and four locked silhouettes | M4.C4 |
| Settings | sound, quality, motion, patterns, text size, language, controls, vibration, the profile's file; from the pause menu too | M5.C2, M5.C5 |

## The HUD

Minimal: the pool is the game.

- **Health:** a meter at the top start corner (and the creature's own look).
- **Evolution energy:** a ring that fills towards the next mutation, beside health; it flashes when full.
- **The objective:** one line at the top with the current step and its progress (`23 / 60 energy`, `Evolve 3 / 5`,
  `Reach the Genesis Node`); an arrow at the screen's edge points to the node in the last step,
  and before it to the nearest food when none is in view.
- **Warnings:** an edge arrow for an off-screen threat, from the moment it hunts the creature; an event banner with its icon, its countdown and, while it warns, its
  line; for a migration an arrow toward where it enters.
- **A lesson** (the first session only): one short line under the bar with Skip, what it is about lit up.
- **Pause:** a button at the top end corner; Escape on a keyboard.

Nothing else: no minimap, no stats, no buttons under the thumb (the mutations act by themselves, ADR 0013). The upright
phone keeps the bottom 40 % free for the thumb.

## The mutation choice

When an evolution comes, the pool slows to a stop over 0.3 s and dims; three cards rise. Each card: the family's colour
and icon, the rarity, the name, the one-line effect, what it changes in numbers (from the rank before on a rank up), the
rank it would reach, the synergy it would open (not a hidden one: that is found), and a small preview of the part on the
creature. A synergy that turns on is named under the HUD's bar for a moment. Tap a card to select, tap again (or the Evolve button) to confirm; 1, 2, 3 and Enter on a keyboard. With
Second Look researched, a Look again button beside Evolve (R) draws the cards once more a run. After the
choice the creature glows, the part grows in, the pool resumes. Never a long description during a run: the details are
in the Archive.

Phone upright: the cards stacked in the lower half, large. Sideways and desktop: side by side.

## Results

The connection between a short run and lasting progress. In order of appearance: the final creature (turning), the
mutations collected with ranks, organisms discovered (new ones marked), resources gathered, the objective's result,
new Archive entries, Insight earned and the research progress bar; then **Play again** (the one bright action) and
Main. The player must see at once what they achieved and why another run might be interesting.

## The Archive

Tabs: Organisms (with food that is a discovery) · Mutations · Synergies · Events. A grid of cards; discovered ones with portrait and name, the rest
as silhouettes with their hint. An entry opens to its details (08-discovery.md#the-genetic-archive).

## Rules

- Touch targets ≥ 44 px; no hover-only; no long press as the only way; Escape always goes back.
- Layouts survive +40 % text (the pseudo-locale `?lang=qps`); nothing clips at 360 × 640.
- Reduced motion: no camera shake, no squash on the interface, cross-fades instead of rises.
- Meaning never by colour alone.
