// The mutation choice (docs/game/13-ui-ux.md#the-mutation-choice): the pool dims, three cards rise. A tap or a
// click selects a card and a second one on it evolves, as does the Evolve button; 1, 2, 3 select and Enter
// evolves. It only tells the session which card: the choice is a frame like any other input (ADR 0004).
import type { Grown, World } from '@eb/game-core';
import { type CSSProperties, useEffect, useMemo, useRef, useState } from 'react';
import { useT } from '../../i18n/i18n';
import type { Device } from '../../input/state';
import { Button, MutationCard } from '../kit/kit';
import { partPicture } from '../kit/pictures';
import { changeOf, opensOf } from './change';
import './choice.css';

interface Props {
  offer: readonly Grown[];
  /** The world the offer is made in: it tells which synergies a card would open. */
  world: World;
  /** The device used last: it picks the hint. */
  device: Device;
  onChoose(card: number): void;
}

/** The card a key selects: 1, 2, 3 on the row or the keypad; -1 for any other key. */
export function cardOfKey(code: string): number {
  const found = /^(?:Digit|Numpad)([1-9])$/.exec(code);
  return found ? Number(found[1]) - 1 : -1;
}

export function MutationChoice({ offer, world, device, onChoose }: Props) {
  const t = useT();
  // The pool stands still while the choice is open: the world does not change under it.
  const opens = useMemo(() => opensOf(world, offer), [world, offer]);
  const [selected, setSelected] = useState<number | null>(null);
  const [done, setDone] = useState(false);
  const dialog = useRef<HTMLDivElement>(null);

  const choose = (card: number) => {
    if (done) return;
    setDone(true);
    onChoose(card);
  };
  const pick = (card: number) => (selected === card ? choose(card) : setSelected(card));
  const latest = useRef({ pick, choose, selected });
  latest.current = { pick, choose, selected };

  useEffect(() => {
    dialog.current?.focus();
    const keydown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
      const { pick, choose, selected } = latest.current;
      const card = cardOfKey(e.code);
      if (card >= 0 && card < offer.length) {
        e.preventDefault();
        pick(card);
      } else if ((e.code === 'Enter' || e.code === 'NumpadEnter') && selected !== null) {
        // Before a focused card's own Enter: that would select it again instead.
        e.preventDefault();
        choose(selected);
      }
    };
    window.addEventListener('keydown', keydown);
    return () => window.removeEventListener('keydown', keydown);
  }, [offer]);

  return (
    <div
      ref={dialog}
      className="eb-choice"
      role="dialog"
      aria-modal="true"
      aria-labelledby="eb-choice-title"
      tabIndex={-1}
      data-testid="choice"
    >
      <div className="eb-choice-sheet">
        <h2 id="eb-choice-title" className="eb-choice-title">
          {t('ui.choice.title')}
        </h2>
        <div className="eb-choice-cards">
          {offer.map((grown, i) => {
            const { mutation, rank } = grown;
            const change = changeOf(grown);
            const names = opens[i] ?? [];
            return (
              <div
                key={mutation.id}
                className="eb-choice-card"
                style={{ '--eb-i': i } as CSSProperties}
                data-testid={`card-${i}`}
              >
                <MutationCard
                  family={mutation.family}
                  rarity={mutation.rarity}
                  rarityLabel={t(`ui.rarity.${mutation.rarity}`)}
                  name={t(mutation.name)}
                  blurb={t(mutation.blurb)}
                  {...(rank > 1 ? { rank: t(`ui.rank.${rank}`) } : {})}
                  picture={partPicture(mutation.id)}
                  change={change ? t(change.key, { value: change.value }) : undefined}
                  opens={
                    names.length > 0
                      ? t('ui.choice.opens', { names: names.map((n) => t(n)).join(', ') })
                      : undefined
                  }
                  selected={selected === i}
                  onSelect={() => pick(i)}
                />
              </div>
            );
          })}
        </div>
        <p className="eb-choice-hint">
          {t(device === 'keys' ? 'ui.choice.hint_keys' : 'ui.choice.hint_tap')}
        </p>
        <Button
          variant="primary"
          wide
          icon="evolution"
          disabled={selected === null}
          onClick={() => selected !== null && choose(selected)}
          data-testid="evolve"
        >
          {t('ui.choice.evolve')}
        </Button>
      </div>
    </div>
  );
}
