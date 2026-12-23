// The session on screen, for the dev handle (main.tsx). Types only: the title must not load the simulation.
import type { Session } from './session';

let current: Session | null = null;

export function setCurrentSession(session: Session | null): void {
  current = session;
}
export function currentSession(): Session | null {
  return current;
}
