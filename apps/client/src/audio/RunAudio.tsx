// What the run sounds like: every event it heard in the last frame, from its place round the creature. The
// vibration rides along (platform/vibration.ts): the same frame, felt.
import { useFrame } from '@react-three/fiber';
import { useEffect } from 'react';
import type { Session } from '../game/session';
import { buzzOf, vibrate } from '../platform/vibration';
import { useSettings } from '../settings/settings';
import { hear, setPaused, setPool } from './audio';
import { momentOf } from './moments';
import { heardFrom } from './place';

/** Mounted after the session's drive: it reads what that frame's steps did. */
export function RunAudio({ session }: { session: Session }) {
  useEffect(() => {
    setPool(session.world.content.biome.id);
    const follow = () => setPaused(session.paused);
    follow();
    const stop = session.subscribe(follow);
    return () => {
      stop();
      setPool(null);
    };
  }, [session]);
  useFrame(() => {
    const { world, view, heard } = session;
    for (const e of heard) {
      const m = momentOf(e, world);
      if (m) hear(m.on, m.about, heardFrom(m.x - view.x, m.y - view.y, m.poolWide));
    }
    const buzz = heard.length > 0 && useSettings.getState().vibration ? buzzOf(heard) : null;
    if (buzz) vibrate(buzz);
  });
  return null;
}
