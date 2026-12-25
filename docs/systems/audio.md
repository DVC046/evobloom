# Audio

What sounds exist and why: docs/game/12-audio.md; each one: docs/game/compendium/ui-and-audio.md#sounds. Built so far (M5.B1):
the recipes, the synthesiser and the gallery's buttons. **The game itself is silent until M5.C1**, which adds the
buses, the volumes, places, ducking and the first touch, and completes this doc.

## Recipes

`packages/game-data/data/sounds/*.json`, schema `packages/shared/src/schemas/sound.ts`. Times in ms, pitch in Hz, semitones and
cents, gains 0 to 1. Two kinds:

- **`cue`**: answers one moment (`on`: a simulation event, or `ui_tap`). Validation asks for exactly one cue a moment, so audio
  looks cues up by `on`, never by id. Up to four voices, each a tone (a wave, a bend, FM for a bell) or noise, a filter that may sweep, an
  envelope and its notes. `jitter` is the randomness per play, drawn once for the whole cue. `by` changes its tones: the
  size class (lower when bigger), a timbre for each family, or for each kind of ecosystem event. `echo` is a short delay.
  `placed` (heard from its place) and `duck` (how far, how long all else falls) are data for M5.C1: nothing reads them yet.
- **`loop`**: a biome's bed (`bus: ambience`) or music, `during` the title or a run. `drones` never end and are moved by LFOs;
  `repeats` play notes from a scale again and again after a wait drawn between two bounds: the generative pads, the bubbles.

## The synthesiser

`apps/client/src/audio/`: `plan.ts` turns a recipe into notes (numbers, tested without Web Audio); `synth.ts` makes nodes
of them on any context, an offline one too: `playCue`, and `startLoop`, whose `schedule(until)` must be called ahead of time,
again and again. Both play into a node the caller gives. Its randomness is an `Rng` of its own, never the run's.

## Checking a change

`/?gallery` has a button for each recipe and each way it varies (`GallerySounds.tsx`). `pnpm e2e sounds` renders every one
offline, prints its peak and its loudest tenth of a second, and fails when one is silent, clips, or when a warning is
not twice as loud as the bed and the music.
