// What the effects showed since the page opened, for the dev handle (main.tsx). No three here: the title
// must not load it.
let live = 0;
let most = 0;
const shown: Record<string, number> = {};

export function noteEffect(id: string): void {
  shown[id] = (shown[id] ?? 0) + 1;
}
export function noteLive(now: number): void {
  live = now;
  most = Math.max(most, now);
}
/** How often each effect was started, how many play now, and the most there ever were at once. */
export function effectStats() {
  return { shown: { ...shown }, live, most };
}
