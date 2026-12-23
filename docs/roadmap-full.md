# After the MVP: the full release in outline

A summary on purpose, not a plan with cards. Each milestone starts with a planning card (`M<n>.G0`) that turns its
lines into cards, using what the MVP taught. The order may change at the MVP gate (M5.G1); the numbers M6 to M12
are names, not promises.

| Milestone | Goal | In short |
| --------- | ---- | -------- |
| **M6 · Android** | In the Play Store as the same game | A Capacitor shell round the web build: back gesture, haptics, share of a species card, files for export, a Capacitor host for the profile with Android backup; store page, data safety form, test track; performance on weak phones. iOS can follow with the same shell |
| **M7 · Desktop** | A program for Windows, then macOS and Linux | An Electron shell (preload sets `window.evobloomDesktop`) with its own window, saves in the user folder through an Electron host, updates by itself, gamepad through the input boundary, wide layouts; a page on Steam or itch.io |
| **M8 · Crystal Reaches and the rework** | A second biome, and the first detailed assets | Crystal Reaches: modules, organisms, resources, events, the energy family grown; ancient rarity. **The detailed asset rework** from the Compendium: the Blob and its six parts first, then the Pools' organisms and the Genesis Node, then everything new in its detailed form at once |
| **M9 · Online** | Play with the world, not alone | The Daily Ecosystem (one seed for everyone, a server that replays logs to rank them), cloud saves and accounts (optional, guest first) through a remote host, a creature showcase; a Node + PostgreSQL server |
| **M10 · Deeper evolution** | More ways to become | Mycelium Depths and Thermal Veins; the sensory and symbiosis families; Genetic Experiments (a lab that recombines found mutations under rules); more synergies and hidden forms |
| **M11 · Public launch** | Open to all, and able to carry itself | Fair monetisation: optional rewarded ads in the store apps, one purchase to remove ads, cosmetics that never give an advantage, paid content expansions; more languages; launch material |
| **M12 and on · Living game** | Something new, regularly | Mechanical Bloom; Endless Evolution (a run that never ends, pressure without limit); lineages (a species continues in the next run); hybrid evolution; breeding of recorded species; seasons that punish nobody |

## What must be true first

- **M6 and M7** need the MVP's numbers to be good in the browser: people who finish runs and who return.
- **The rework** needs the director's choice of look (images from the Compendium's prompts) and of a 3D tool or an artist.
- **M9** needs a server and its running costs, privacy texts and an account system decision.
- **M11** needs decisions on prices, payment and ad providers, legal texts and ages, and the director's store accounts.

## What the MVP already prepares

One build with all platform matters behind `platform/` · a host seam for every place a profile can live · seeds and logs
that a server can replay (the Daily Ecosystem) · contracts and prompts for every asset · biomes, modules, families and
behaviours as data · keys for every text · an input boundary that takes a gamepad · rules versions, so that balance can change
under recorded species.

## Rough size

Compared with M0 to M5 together as 1: M6 0.15 · M7 0.15 · M8 0.45 (the rework is most of it) · M9 0.4 · M10 0.4 · M11 0.25 ·
each later biome 0.15 to 0.25. To be estimated again at each planning card.
