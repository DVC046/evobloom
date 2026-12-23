// How often React rendered anything of the run's page, for the dev handle: e2e holds it far under once a step.
// Counted by a `<Profiler>`, which a production build leaves out.
let renders = 0;

export function countRender(): void {
  renders++;
}
export function renderCount(): number {
  return renders;
}
