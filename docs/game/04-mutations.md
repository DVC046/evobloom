# 04 · Mutations: the evolution system

The most important part of the game. **A mutation should change how you play, not just increase a number.**
Every mutation has a name, a visible part, one primary effect said in one line, a family and a rarity
(`mutations/*.json`). Its effects are **primitives** the simulation knows (ADR 0013); a stat change may support
the primary effect, never be all of it.

## The offer

When evolution energy crosses a threshold (03-creature.md#evolution-energy), the run **pauses** and three cards
appear (13-ui-ux.md#the-mutation-choice). The player picks one; the part grows in and the run resumes. The offer
is controlled, not dice (ADR 0022):

- Three different mutations, never three of one family.
- From the **unlocked pool** (research, 09-progression.md) and among mutations below their highest rank, never a part for a
  socket that holds another (ADR 0015).
- **Weights:** rarity (common 6, uncommon 3, rare 1), the biome's family weights (the Primordial Pools': energy 1.6, the others 1, so each
  mutation is 11–23 % of the choices of one who takes any card; M5.A2), a boost (×2) for a mutation that would
  complete a synergy the creature half has, and the creature's recent food (×2, `bias`: an energy crystal leans towards
  the energy family for the next offer).
- **Pity:** after four offers without an uncommon or rare, one is guaranteed.
- All of it from the run's named random fork: the same seed and the same choices give the same offers.

The first offer of a run is always among the start pool's commons, so a first-time player meets a clear choice.
Drawn again (Second Look, 09-progression.md), an offer has at least one card it had not, and the first then draws from every mutation.

## Ranks

A mutation can be chosen again, up to rank III. Each rank replaces the effects of the one before (its data lists
each rank), and the part gains a feature: more plates, spines, cells, pores or patches, a second fan (the Compendium says which). A card
shows the rank it would reach.

## Families

| Family | Changes | Colour | In the MVP |
| ------ | ------- | ------ | ---------- |
| Mobility | how the creature moves | azure | Propulsion Tail |
| Defense | how it meets threats | sage | Reinforced Membrane, Regenerative Cells, Camouflage Skin |
| Absorption | how it collects food | lime | Absorption Pores |
| Sensory | what it can detect | orchid | — (M10) |
| Energy | new active effects | yellow | Electric Membrane |
| Symbiosis | its bonds with other organisms | coral | — (M10) |

## The six of the MVP

| Mutation | Family · rarity | Primary effect (rank I → III) | Part | Unlock |
| -------- | --------------- | ----------------------------- | ---- | ------ |
| **Propulsion Tail** | mobility · common | Speed ×1.12 → ×1.28; a burst (×1.6 → ×1.9 for 18–26 steps) after a turn of 90° → 60°, every 60 → 40 steps | a tail at the rear | start |
| **Reinforced Membrane** | defense · common | Health +25 → +70; bites −4 → −10; speed ×0.97 / ×0.94 at II / III | plates in the skin | start |
| **Absorption Pores** | absorption · common | Food within 1.5 → 3 u drifts in at 3 → 4 u/s; feed radius +0.25 → +0.55 | a ring of pores at the front | start |
| **Regenerative Cells** | defense · uncommon | After 180 → 120 steps unharmed, +1 → +3 health every 30 steps | a cluster in the core | start |
| **Electric Membrane** | energy · rare | Every 300 → 220 steps a pulse charges for 45 → 36 steps, then stuns (45 → 75 steps) all within 2.2 → 3 u of its edge and hurts (12 → 25) the smaller | nodes along the top | research |
| **Camouflage Skin** | defense · uncommon | Hunters notice it at 60 % → 40 % of the distance, 35 % → 15 % when still (under a tenth of its top speed); feeding reveals it for 60 → 30 steps | a mottled pattern | research |

Behaviours, not numbers: the tail rewards sharp turning, the membrane lets the creature push past a hunter, the pores
make it a vacuum through a bloom, the cells reward retreating, the pulse lets it fight back on a rhythm, the skin
lets it slip past a predator.

## Synergies

Certain pairs interact. A synergy is data (`synergies/*.json`): the two mutations it needs, at any rank, and what it
adds. Found ones are listed in the Archive; undiscovered ones show a hint.

| Synergy | Needs | Adds |
| ------- | ----- | ---- |
| Living Fortress | Reinforced Membrane + Regenerative Cells | Healing starts twice as soon after a hit |
| Arc Wake | Propulsion Tail + Electric Membrane | A burst leaves a small charge (1.2 u, 120 steps) that hurts (8) the first hunter that follows |
| Silent Grazer | Camouflage Skin + Absorption Pores | Feeding no longer reveals the creature |
| Overcharge (hidden) | Electric Membrane + Absorption Pores | Absorbing a crystal charges the pulse at once |

A synergy that turns on shows a flare on the creature and a line in the HUD; the first time is a discovery.

## Hybrids

Branches are never isolated: any mix of families is allowed and encouraged. The interesting discoveries are
combinations (a fast predator with an electric pulse, a small collector with camouflage), not the next step of a
fixed tree. The species a run records (08-discovery.md#species) is named after its mix.

## Adding a mutation

A new mutation is a data file, its locale keys, its part (an asset with its Compendium entry) and its icon. A new
*behaviour* is an effect primitive: a schema case and one system in game-core, in its own card, before the data.
