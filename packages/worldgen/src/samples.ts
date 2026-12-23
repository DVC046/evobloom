// Fixed layouts to play and test on that stay the same whatever `generateMap` does. Modules arrive as an argument and
// are picked by role, never by id.
import type { MapModule, ModuleRole } from '@eb/shared/schemas';
import { type Assembly, assembleMap, type Place } from './assemble';

const FIRST_POOL: readonly (readonly ModuleRole[])[] = [
  ['start', 'basin'],
  ['garden', 'goal'],
];

/** The first pool: two ways from the start to the goal, 32 × 32 u, from the first module of each role. */
export function firstPool(modules: readonly MapModule[]): Assembly {
  const problems: string[] = [];
  const layout = FIRST_POOL.map((roles) =>
    roles.map((role): Place | null => {
      const module = modules.find((m) => m.role === role);
      if (!module) problems.push(`no module with the role ${role}`);
      return module ? { module } : null;
    }),
  );
  return problems.length ? { map: null, problems, sealed: [] } : assembleMap(layout);
}
