# 05 · The ecosystem

The pool should feel like a functioning ecosystem, not objects scattered at random. A **small ecosystem with
convincing behaviour beats a large one with meaningless movement.** Organisms are data (`organisms/*.json`): a role,
a size class, a diet, what eating them gives, and a list of **behaviours**, highest priority first.

## Behaviours

Each behaviour is a primitive with parameters (ADR 0013); an organism does the first one that applies this step.

| Behaviour | Does |
| --------- | ---- |
| `flee` | Swims away from anything that could eat it within a radius |
| `hunt` | Chases the nearest smaller prey it notices (detection, camouflage) within a radius; gives up after a while |
| `territory` | Stays within a radius of its den; returns when it has strayed |
| `seek_food` | Moves to the nearest food of its diet within a radius and eats it |
| `school` | Keeps near others of its kind |
| `drift` | Floats slowly with a gentle wander |
| `wander` | Turns now and then and swims on |
| `divide` | Splits in two every so often, up to a cap in the pool |

Steering is simple and deterministic: a wanted direction, a top speed, a turn rate; collisions as the creature's
(ADR 0014). Organisms eat each other by the same rule as the player: a smaller class, a matching diet.

**What the player can use:** rock between hides it from a hunter that has not seen it yet; a predator neither follows nor lunges beyond its
territory (its centre stays inside); after a bite, hit or miss, a biter leaves everyone alone until it has rested.

## The organisms

| Organism | Role · class | Health · speed | Behaviours | Gives | Danger |
| -------- | ------------ | -------------- | ---------- | ----- | ------ |
| **Nutrient Cell** | nutrient · 0 | 1 · 0.3 | divide (every 10 s, cap 30), drift | 2 / 2 | — |
| **Floating Grazer** | grazer · 3 | 80 · 1.4 | seek algae (8 u), wander | 12 / 14 | — |
| **Tiny Swimmer** | passive · 1 | 5 · 4.2 | flee (4 u), school, wander | 5 / 4 | — |
| **Spore Drifter** | drifter · 2 | 20 · 0.5 | drift | 6 / 3 | Touched: swells for 40 steps, then a 2 u cloud for 4 s: 6 damage each second and half speed inside |
| **Small Hunter** | hunter · 2 | 30 · 3.2 | hunt (6 u, gives up after 4 s), wander | 8 / 6 | Bite 15 after a 36-step flare; lunges at 7 u/s, reach 1.2 u |
| **Basic Predator** | predator · 4 | 160 · 2.6 | hunt (8 u, 5 s), territory (10 u), wander | 30 / 30 | Bite 35 after a 48-step jaw opening; lunges at 8 u/s, reach 2 u |
| **Prism Swimmer** (rare) | passive · 1 | 8 · 4.8 | flee (5 u), wander | 12 / 4, leans to energy | — ; appears only during an Energy Surge |

"Gives" is energy / biomass. The Small Hunter is slower than the Blob: it can be outswum. The predator is slower
still, but its reach is long and it holds a territory; it is a place to avoid until the creature is class 5.

**How they meet:** grazers drift to algae gardens; tiny swimmers school round nutrient cells and scatter from
hunters; hunters chase swimmers and small creatures; the predator patrols its den and eats hunters that stray in.
The player can exploit it: a predator chasing a hunter leaves a garden safe for a while.

## Populations

The biome sets how many of each live in a pool (`biomes/primordial_pools.json`: e.g. 10–14 Nutrient Cells, 8–12
Tiny Swimmers, 2–3 Small Hunters, one Basic Predator). They spawn at their spots (06-generation.md#the-legend):
hunters at hunter dens, the predator at its den, passive organisms at organism spots. Eaten organisms come back
at spots out of the player's view: every 5 s a population under its minimum is brought back to it, so the pool never
empties, and never refills under the player's nose. What divides grows past its maximum to its own cap.

## Events

Temporary changes that create urgency (`events/*.json`). Each warns at least 3 seconds ahead (07-fairness.md), shown in
the HUD and in the world, then runs its course.

| Event | Warns | Lasts | Does | Earliest |
| ----- | ----- | ----- | ---- | -------- |
| **Nutrient Bloom** | 3 s | 20 s | 40 nutrient particles burst in one module; every hungry thing comes | 20 s |
| **Predator Migration** | 4 s | 30 s | Two Basic Predators enter at an edge and cross the pool | 40 s |
| **Energy Surge** | 3 s | 25 s | Three crystals sprout at each crystal spot; a Prism Swimmer may come | 30 s |

One at a time, 5 to 15 seconds between two. What a bloom or a surge leaves uneaten goes with it; who came with an event leaves
out of sight. A pool without crystal spots gets its surge in one module.

Later events (full game): Spore Release (an area turns dangerous but rich), Environmental Shift (a part of the map
changes its conditions for a while).

## Pressure

The run's **director** decides when events come and how hard the pool pushes, from time, the creature's
evolutions and size (06-generation.md does the space; this is the time):

- **Early** (the first 20 s, the biome's `calm`): no events, hunters do not spawn in the start module.
- **Mid:** events every 35–50 s, chosen by weight among those whose earliest step has passed and whose cooldown is over.
- **Late** (after about 3 minutes): migrations weigh more and hunters give up later. Difficulty grows by new
  behaviours and combinations of threats, never by inflating health. The pressure's numbers live in the biome
  (`pressure`: hunters refill toward their max, cooldowns shorten; docs/systems/balance.md has what it does).
