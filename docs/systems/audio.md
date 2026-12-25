# Audio

What sounds exist and why: docs/game/12-audio.md; each one: docs/game/compendium/ui-and-audio.md#sounds. All of it is
`apps/client/src/audio/`: a recipe → notes → nodes → the mix → the page and the run.

## Recipes

`packages/game-data/data/sounds/*.json`, schema `packages/shared/src/schemas/sound.ts`. Times in ms, pitch in Hz, semitones and
cents, gains 0 to 1. Two kinds:

- **`cue`**: answers one moment (`on`: a simulation event, or `ui_tap`). Validation asks for exactly one cue a moment, so audio
  looks cues up by `on`, never by id. Up to four voices, each a tone (a wave, a bend, FM for a bell) or noise, a filter that may sweep, an
  envelope and its notes. `jitter` is the randomness per play, drawn once for the whole cue. `by` changes its tones: the
  size class (lower when bigger), a timbre for each family, or for each kind of ecosystem event. `echo` is a short delay.
  `placed`: heard from its place. `duck`: how far, how long all else falls.
- **`loop`**: a biome's bed (`bus: ambience`) or music, `during` the title or a run. `drones` never end and are moved by LFOs;
  `repeats` play notes from a scale again and again after a wait drawn between two bounds: the generative pads, the bubbles.

## The synthesiser

`plan.ts` turns a recipe into notes (numbers, tested without Web Audio); `synth.ts` makes nodes
of them on any context, an offline one too: `playCue`, and `startLoop`, whose `schedule(until)` must be called ahead of time,
again and again. Both play into a node the caller gives. Its randomness is an `Rng` of its own, never the run's.

## The mix

`mixer.ts`, on any context: `play(on, about, heard)` for a cue, `setPool`, `setLevels`, `setPaused`, `schedule`. The buses:

- **music** (volume: music); **ambience** and **effects** (volume: effects): these three duck.
- **front**: a cue with `duck` (the chime), which the others make room for. All four fall silent with a paused run.
- **ui**: the taps, heard in the pause menu too. Then a limiter, so that many at once do not clip.

A volume in percent is squared into a gain. The same moment twice within 30 ms is one sound, but for warnings; a rare find
never sounds two at a time. Loops: with a pool on screen those of its biome `during` a run, else the title's, on every menu;
one that plays in both goes on across the change.

## Places

`place.ts`: full up to 4 u from the creature, nothing from 14 u, panned by how far it is to the side. An event of the
pool is heard from its side however far, at half at least. `moments.ts` says which simulation event is which moment,
and what it is about, by kind: eating a whole organism is `fed` too, and `discovered` sounds only for the rare finds that
have an effect. `RunAudio.tsx` reads `Session.heard` each frame, in a watched replay too. A new moment: `SoundMoment`, a
recipe with that `on`, a case in `momentOf`.

## On the page

`audio.ts`, the only part the title loads. The first `pointerup` or key makes the context and fetches the mixer; what happens
until it is there is not heard. Muted or in a hidden tab the context is suspended and no cue starts. Every
`<button>` taps by one listener on the window. The development sheets have no audio but the gallery's own.
`__game.audio()`: the context's state (null before a touch), the loops, how often each moment sounded.

## Checking a change

`pnpm e2e audio`: a run that sounds every moment, nothing before a touch, hidden, paused or muted; the mix rendered at the
first settings: a warning over twice as loud as the loops, silence when paused, the music down under the chime.

`/?gallery` has a button for each recipe and each way it varies (`GallerySounds.tsx`). `pnpm e2e sounds` renders every one
offline, prints its peak and its loudest tenth of a second, and fails when one is silent, clips, or when a warning is
not twice as loud as the bed and the music.
