# 08 · Discovery and the Genetic Archive

Discovery is the long-term motivation. It happens by playing, not by buying: exploring, combining mutations, meeting
events. Every run adds to the Archive, the lost ones too.

## What can be discovered

| Kind | Discovered when | In the MVP |
| ---- | --------------- | ---------- |
| Organism | seen within the creature's view (the screen) for a moment (5 u round it, half a second: docs/systems/simulation.md#discoveries); eaten counts too | 7 (one rare) |
| Mutation | chosen once | 6 |
| Synergy | turned on once | 4 (one hidden) |
| Event | lived through to its end | 3 |
| Rare matter | absorbed | 1 |
| Species | a successful run's creature | any number |

Rarity classes: common, uncommon, rare, ancient (ancient from M8). Hybrids and unique evolutionary forms are the
species the player creates.

## The Genetic Archive

A permanent collection (13-ui-ux.md#the-archive). Each entry shows the name, a portrait, the biome where it was
found, known characteristics (what it eats, what it does, how to deal with it), its family or role, its rarity, and
its relationships (which mutations pair with it, what hunts it, what it hunts).

**Undiscovered entries give a hint, not a padlock:** "An unusual organism has been reported near high-energy crystal
formations." A hint names where or when to look. Clues are content keys (`<kind>.<id>.clue`): every organism, mutation, synergy and event has one, and so does food that is a
discovery (the schema refuses one without).

## Rare discoveries

Some organisms appear only under conditions (`appearsWhen` in their data):

- The **Prism Swimmer** appears during an Energy Surge (the MVP's one).
- Later: a fungal creature in one spore environment, an ancient organism that answers a particular mutation
  combination, a hidden organism at one place of a module.

Never a very low random drop: a rare discovery is understandable and earned (10-design-guidance.md#risk-4).

## Species

When a run succeeds, its creature is recorded as a **species**: its mutations with ranks, in the order chosen, its
size class, its colour, the seed and the date.

- It gets a name made from its mutations' roots (each mutation's `nameRoot`): the two strongest roots and a
  size ending, e.g. *Velo-testa minor*, *Volta-umbra magna*. The strongest is the highest rank, of equals the one grown
  first; the endings are minima, minor, media, major and magna for size classes 1 to 5. A name already taken gets a
  numeral (*Velo-testa minor II*). The player may rename it (optional, never in the way). The rule:
  `packages/shared/src/rules/species.ts`.
- The Collection lists the player's species: portrait, mutation history, a comparison with another. One is the
  **favourite**, shown large on the main screen; without one, the newest is.
- Naming and cosmetic presentation are optional: the species' name stands on the results, one tap from changing, and Play again never waits on it.
