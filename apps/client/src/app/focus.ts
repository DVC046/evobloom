// Where the keys go on when a screen changes: what was pressed is gone with the old one. A screen that was left through
// one of this one's doors gives the focus back to that door; else the shell takes it, so the first Tab is the screen's
// first control.
import { type RefObject, useEffect } from 'react';
import { type Screen, useFlow } from './flow';

/** Marks a button as the way to a screen. */
export const doorTo = (screen: Screen) => ({ 'data-door': screen });

/** For a screen with doors: the one the player came back by has the focus. */
export function useDoorBack(): void {
  useEffect(() => {
    const { from } = useFlow.getState();
    if (from) document.querySelector<HTMLElement>(`[data-door="${from}"]`)?.focus({ preventScroll: true });
  }, []);
}

/** For the shell: it takes the focus a screen left behind, unless the new one has given it a place. */
export function useShellFocus(shell: RefObject<HTMLElement | null>, screen: Screen): void {
  // biome-ignore lint/correctness/useExhaustiveDependencies: `screen` is when, not what
  useEffect(() => {
    if (document.activeElement === document.body) shell.current?.focus({ preventScroll: true });
  }, [shell, screen]);
}
