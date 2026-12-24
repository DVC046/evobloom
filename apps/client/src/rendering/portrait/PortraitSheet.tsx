// `/?portraits` (development): fifty portraits at once, timed on a drawer of its own, past the
// studio's cache: the first time, their models loading and compiling, then three times more with everything there (the
// quickest counts: the machine may be busy). Every organism and resource, then creatures of one
// to six parts at every rank and size, the last ones close to a part as the mutation cards show it.
import { BODIES, MUTATIONS, ORGANISMS, RESOURCES } from '@eb/game-data';
import { useEffect, useState } from 'react';
import { openDrawer } from './drawer';
import { creaturePortrait, keyOf, type PortraitSpec } from './spec';

const COUNT = 50;

function specsOf(): PortraitSpec[] {
  const body = BODIES[0];
  if (!body) return [];
  const models = [...ORGANISMS, ...RESOURCES].map(({ asset }): PortraitSpec => ({ kind: 'model', asset }));
  const close = MUTATIONS.map((mutation) =>
    creaturePortrait(body, [], 1, { offered: { mutation, rank: mutation.ranks.length } }),
  );
  const creatures = Array.from({ length: COUNT - models.length - close.length }, (_, i) => {
    const grown = Array.from({ length: i % (MUTATIONS.length + 1) }, (_, k) => ({
      mutation: MUTATIONS[(i + k) % MUTATIONS.length] as (typeof MUTATIONS)[number],
      rank: 1 + (i % 3),
    }));
    return creaturePortrait(body, grown, 1 + (i % 5));
  });
  return [...models, ...creatures, ...close];
}

const specs = specsOf();
const cell = { inlineSize: 96, blockSize: 96 };

export default function PortraitSheet() {
  const [shown, setShown] = useState<{ urls: string[]; cold: number; warm: number } | null>(null);
  useEffect(() => {
    let gone = false;
    void (async () => {
      const drawer = await openDrawer();
      const all = () => Promise.all(specs.map((s) => drawer.draw(s)));
      const start = performance.now();
      await all();
      const loaded = performance.now();
      let urls: string[] = [];
      let warm = Infinity;
      for (let i = 0; i < 3; i++) {
        const from = performance.now();
        urls = await all();
        warm = Math.min(warm, performance.now() - from);
      }
      drawer.dispose();
      if (!gone) setShown({ urls, cold: loaded - start, warm });
    })();
    return () => {
      gone = true;
    };
  }, []);
  return (
    <div
      data-testid="portraits"
      data-ready={shown !== null}
      data-cold={shown?.cold}
      data-warm={shown?.warm}
      style={{ display: 'flex', flexWrap: 'wrap', overflow: 'auto', blockSize: '100%' }}
    >
      {shown?.urls.map((url, i) => (
        <img key={keyOf(specs[i] as PortraitSpec)} src={url} alt="" style={cell} />
      ))}
    </div>
  );
}
