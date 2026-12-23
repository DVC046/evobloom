# The concept

[evobloom-concept.docx](evobloom-concept.docx) (Git LFS) is the director's original playbook, "Blob Evolution".
It is the source of the GDD and stays unchanged. Where the two differ, **the GDD (`docs/game/`) is what we
build**.

## What we changed, and where it is decided

| The concept | We build | Why, and where |
| ----------- | -------- | -------------- |
| Android and iOS first | One adaptive browser game first (phone and desktop alike), then Android, then desktop (Electron) | The director's request; ADR 0009 |
| Godot, GDScript | TypeScript end to end: React, three.js on WebGPU with a WebGL 2 fallback | A browser game from shared code; the same simulation runs in tests, tools and later a server; ADR 0001 |
| Optional Node.js backend, MySQL | No server before the MVP; saves on the device behind a host seam; a server (Node.js, PostgreSQL) when the online modes come | The concept's own advice: local-first; ADR 0006 |
| Seeded generation for bug reports and daily challenges | Every run is a seed and an input log on a deterministic 60 Hz step, replayable anywhere | Replays, bug files, fair daily seeds later; ADR 0002 |
| Stylized organic sci-fi, detailed creatures | Simple low-poly models now, the detailed look kept in the Compendium for a rework | The director's request; ADR 0005 |
| Health as a "small UI indicator" | Health 0–100 with a meter and the creature's look; bites telegraph for at least half a second | Fairness by construction; 07-fairness.md |
| Size makes you slower and attracts bigger predators | Size classes: each is a radius, a speed and who may eat whom | One integer to compare; 03-creature.md#growth |
| "Rare mutation" chance | Rarity weights with a pity counter, family variety, biome and feeding bias | Controlled randomness; ADR 0022 |
| Six MVP organisms | The six, plus the Prism Swimmer as the first rare discovery (Energy Surge only) | The success metric "first rare discovery in the first few sessions"; 08-discovery.md |
| Research unlocks families and starting mutations | Research with one currency (Insight) unlocks two mutations, a starting adaptation, a reroll and hints | Unlocks, not power; ADR 0021 |
