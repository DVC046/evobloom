# 09 · Progression

Progress beyond a run must never make the early pool trivial or turn evolution into a grind. It **unlocks
possibilities, not permanent power** (ADR 0021). Three systems:

## 1. The Genetic Archive

The collection of knowledge (08-discovery.md): organisms, mutations, synergies, events, species. It is its own
reward: entries, portraits, relationships, the hints that point to what is missing.

## 2. Research

One currency, **Insight**, buys research. A research node unlocks a choice, never a bigger number.

### Insight

| From a run | Insight |
| ---------- | ------- |
| Every 30 evolution energy gathered | 1 |
| Each mutation chosen | 1 |
| The objective completed | 5 |
| Each new Archive entry | 2 |
| A failed run | half of the above, rounded up; new entries in full |

A run gathers 100 energy to win (M3.A7; its fifth evolution, M5.A2), so a won run pays 12–18 without new entries, a first win about 25–40 with them;
a node costs 15 to 60. The costs are data (`research/*.json`), the table is `packages/shared/src/rules/insight.ts`; the scripted
players tune both (docs/systems/balance.md#insight). The starting adaptation is not a mutation chosen in the run.

### The research of the MVP

| Node | Unlocks | Cost |
| ---- | ------- | ---- |
| Bioelectric Studies | Electric Membrane joins the offer | 20 |
| Chromatophores | Camouflage Skin joins the offer | 20 |
| Starting Adaptation | Begin each run with one chosen common mutation at rank I (choose before a run) | 40 |
| Second Look | One reroll of an offer per run | 30 |
| Deep Ranks | Rank III becomes possible (until then a mutation stops at II) | 35 |
| Field Notes | The Archive's hints become precise (the module and the event) | 15 |

Later research (full game): new families (sensory, symbiosis), new starting bodies, extra offer options, new
environmental adaptations, rare-mutation possibilities.

## 3. Biome progression

Players gain access to new ecosystems by playing, not by repeating: in the full game a biome opens when its
neighbour's node has been woken with a creature that suits it (e.g. Crystal Reaches after a woken node and an energy
mutation discovered). Each biome brings new organisms, resources, conditions, mutations and discovery objectives. The
MVP shows the Primordial Pools open and the next four as silhouettes with a line each.

## What progression never does

- Raise health, damage or speed permanently.
- Need a run to be repeated many times for one unlock: every node is two to four runs away.
- Sell power. Cosmetics only, after the MVP (15-scope.md#after-the-mvp).
