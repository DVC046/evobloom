// The gallery's sounds (development: `/?gallery`): a button for each recipe, and for each way a cue changes (a family,
// an event's kind, the smallest and the largest creature). A loop plays until its button is pressed again. The game's
// own audio (buses, volumes, places) is audio.ts's, and silent here.
import { SOUNDS } from '@eb/game-data';
import { Rng } from '@eb/shared';
import type { CueSound, LoopSound } from '@eb/shared/schemas';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Button } from '../ui/kit/kit';
import type { CueAbout } from './plan';
import { createSynth, type PlayingLoop, playCue, type Synth, startLoop } from './synth';
import { variantsOf } from './variants';

/** Repeats are placed so far ahead (s), and looked at so often (ms). */
const AHEAD = 1.5;
const LOOK = 500;

/** The gallery's synthesiser, made by the first press (browsers allow no sound before one). */
function useSynth(): () => Synth {
  const synth = useRef<{ synth: Synth; ctx: AudioContext } | null>(null);
  useEffect(
    () => () => {
      void synth.current?.ctx.close();
      synth.current = null;
    },
    [],
  );
  return useCallback(() => {
    if (!synth.current) {
      const ctx = new AudioContext();
      synth.current = { ctx, synth: createSynth(ctx, new Rng('gallery')) };
    }
    void synth.current.ctx.resume();
    return synth.current.synth;
  }, []);
}

function LoopButton({ loop, synth }: { loop: LoopSound; synth: () => Synth }) {
  const [playing, setPlaying] = useState<PlayingLoop | null>(null);
  useEffect(() => {
    if (!playing) return;
    const { ctx } = synth();
    const look = () => playing.schedule(ctx.currentTime + AHEAD);
    look();
    const timer = setInterval(look, LOOK);
    return () => {
      clearInterval(timer);
      if (ctx.state !== 'closed') playing.stop(0.5);
    };
  }, [playing, synth]);
  const press = () => {
    if (playing) return setPlaying(null);
    const s = synth();
    setPlaying(startLoop(s, loop, s.ctx.currentTime, s.ctx.destination));
  };
  return (
    <Button icon={playing ? 'pause' : 'play'} aria-pressed={!!playing} data-sound={loop.id} onClick={press}>
      {loop.id}
    </Button>
  );
}

export function GallerySounds() {
  const synth = useSynth();
  const [last, setLast] = useState('');
  const play = (cue: CueSound, name: string, about: CueAbout) => {
    const s = synth();
    playCue(s, cue, about, s.ctx.currentTime, s.ctx.destination);
    setLast(`${cue.id} ${name}`.trim());
  };
  return (
    <div className="eb-row" data-last={last}>
      {SOUNDS.map((sound) =>
        sound.kind === 'loop' ? (
          <LoopButton key={sound.id} loop={sound} synth={synth} />
        ) : (
          variantsOf(sound).map(({ name, about }) => (
            <Button
              key={`${sound.id} ${name}`}
              variant="quiet"
              data-sound={sound.id}
              onClick={() => play(sound, name, about)}
            >
              {`${sound.id} ${name}`.trim()}
            </Button>
          ))
        ),
      )}
    </div>
  );
}
