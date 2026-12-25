// The mutation choice (docs/game/13-ui-ux.md#the-mutation-choice): the pool dims, three cards rise. A tap or a
// click selects a card and a second one on it evolves, as does the Evolve button; 1, 2, 3 select and Enter
// evolves. While the run has a reroll, a button beside Evolve or R draws the cards again. It only tells the session which card: the choice is a frame like any other input (ADR 0004).
import type { Grown, World } from '@eb/game-core';
import { BODIES } from '@eb/game-data';
import type { Lesson } from '@eb/shared/schemas';
import { type CSSProperties, useEffect, useMemo, useRef, useState } from 'react';
import { useT } from '../../i18n/i18n';
import type { Device } from '../../input/state';
import { creaturePortrait } from '../../rendering/portrait/spec';
import { usePortraits } from '../../rendering/portrait/usePortraits';
import { lineOf } from '../hud/lesson';
import { cx } from '../kit/format';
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
  /** The lesson of the offer while it shows: its line stands in the hint's place, and the cards are lit. */
  lesson?: Lesson | null;
  onChoose(card: number): void;
  /** Draws the offer again (Second Look); left out when the run may not. */
  onReroll?: (() => void) | undefined;
}

/** The portraits are drawn once the cards have risen: a first one compiles for a moment. */
const PORTRAITS_AFTER_MS = 700;

const REROLL_KEY = 'KeyR';
const REROLL_ID = 'eb-choice-reroll';

/** The card a key selects: 1, 2, 3 on the row or the keypad; -1 for any other key. */
export function cardOfKey(code: string): number {
  const found = /^(?:Digit|Numpad)([1-9])$/.exec(code);
  return found ? Number(found[1]) - 1 : -1;
}

export function MutationChoice({ offer, world, device, lesson = null, onChoose, onReroll }: Props) {
  const t = useT();
  // The pool stands still while the choice is open: the world does not change under it.
  const opens = useMemo(() => opensOf(world, offer), [world, offer]);
  // Each card's part on the creature as it is now; the still of the kit until it is drawn.
  const portraits = usePortraits(
    useMemo(() => {
      const body = BODIES[0];
      const { mutations, sizeClass } = world.creature;
      return body ? offer.map((offered) => creaturePortrait(body, mutations, sizeClass, { offered })) : [];
    }, [world, offer]),
    PORTRAITS_AFTER_MS,
  );
  const [selected, setSelected] = useState<number | null>(null);
  const [done, setDone] = useState(false);
  const dialog = useRef<HTMLDivElement>(null);

  const choose = (card: number) => {
    if (done) return;
    setDone(true);
    onChoose(card);
  };
  const pick = (card: number) => (selected === card ? choose(card) : setSelected(card));
  const reroll = () => {
    if (!done) onReroll?.();
  };
  const latest = useRef({ pick, choose, reroll, selected });
  latest.current = { pick, choose, reroll, selected };

  useEffect(() => {
    dialog.current?.focus();
    // Cards drawn again are not the one that was selected.
    setSelected(null);
    const cardAt = (card: number) => {
      const cards = dialog.current?.querySelectorAll<HTMLElement>('.eb-card');
      return cards?.[card];
    };
    const onOther = (at: EventTarget | null, selected: number) =>
      at instanceof Element && at.matches('.eb-card') && at !== cardAt(selected);
    const keydown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
      const { pick, choose, reroll, selected } = latest.current;
      const card = cardOfKey(e.code);
      if (card >= 0 && card < offer.length) {
        e.preventDefault();
        // Tab and Enter go on from the card the number took.
        cardAt(card)?.focus();
        pick(card);
      } else if (e.code === REROLL_KEY) {
        e.preventDefault();
        reroll();
      } else if (e.target instanceof Element && e.target.id === REROLL_ID) {
        // Its own Enter presses it, also with a card selected.
      } else if (selected !== null && onOther(e.target, selected)) {
        // Tab came to another card: its own Enter selects it, never evolves the one selected before.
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
      className={cx('eb-choice', lesson && 'eb-choice--lesson')}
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
                  picture={portraits[i] ?? partPicture(mutation.id)}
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
          {lesson ? (
            <span data-testid="choice-lesson" data-lesson={lesson.id}>
              {t(lineOf(lesson, device))}
            </span>
          ) : (
            t(device === 'keys' ? 'ui.choice.hint_keys' : 'ui.choice.hint_tap')
          )}
          {device === 'keys' && onReroll ? ` ${t('ui.choice.hint_reroll')}` : null}
        </p>
        <div className="eb-choice-actions">
          {onReroll ? (
            <Button id={REROLL_ID} icon="again" onClick={reroll} data-testid="reroll">
              {t('ui.choice.reroll')}
            </Button>
          ) : null}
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
    </div>
  );
}
