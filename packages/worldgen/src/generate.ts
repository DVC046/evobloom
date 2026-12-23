// A map from a seed (docs/systems/worldgen.md#from-a-seed): modules placed by role and weight, turned so
// that their doors meet, checked, and made again from the next sub-seed when a check fails.
import { Rng } from '@eb/shared';
import type { Biome, Door, MapModule, ModuleRole } from '@eb/shared/schemas';
import { type Assembly, assembleMap, FACING, type Layout, type Place } from './assemble';
import { poolProblems, touches } from './fair';
import { ORIENTATIONS, type Orientation, turnDoors } from './orient';

/** Sub-seeds tried before the safe layout. */
export const MAX_TRIES = 32;
/** Rounds of turning every module once; most layouts settle in two or three. */
const MAX_ROUNDS = 12;

export interface PoolRequest {
  readonly biome: Pick<Biome, 'id' | 'cols' | 'rows'>;
  /** Modules of other biomes are left out. */
  readonly modules: readonly MapModule[];
  /** The body's radius at every size it can reach. */
  readonly radii: readonly number[];
  readonly seed: string | number;
}

export interface GeneratedPool extends Assembly {
  /** Sub-seeds used, 1 when the first was good. */
  readonly tries: number;
  /** No sub-seed gave a fair map, so this is the biome's safe layout. */
  readonly safe: boolean;
}

interface At {
  readonly col: number;
  readonly row: number;
}
type Size = Pick<Biome, 'cols' | 'rows'>;
type Chosen = At & { readonly module: MapModule };

/** One of each; the other places are drawn from `FILLING`. */
const NEEDED = ['start', 'goal', 'territory', 'garden'] as const satisfies readonly ModuleRole[];
const FILLING: readonly ModuleRole[] = ['basin', 'tunnels', 'crystal', 'chamber'];

const distance = (a: At, b: At): number => Math.abs(a.col - b.col) + Math.abs(a.row - b.row);

function placesOf({ cols, rows }: Size): At[] {
  return Array.from({ length: cols * rows }, (_, i) => ({ col: i % cols, row: Math.floor(i / cols) }));
}

/** Where the start, the goal and the territory may lie together. */
function anchors(size: Size): { start: At; goal: At; territories: At[] }[] {
  const places = placesOf(size);
  // Three fifths of the longest way across, and never less than two modules.
  const far = Math.max(2, Math.ceil(((size.cols + size.rows - 2) * 3) / 5));
  return places.flatMap((start) =>
    places
      .filter((goal) => distance(start, goal) >= far)
      .map((goal) => ({ start, goal, territories: places.filter((p) => p !== goal && !touches(p, start)) }))
      .filter((a) => a.territories.length > 0),
  );
}

/** Turns the modules so that every one is joined to the start, with as few closed doors as it finds. */
function turned(size: Size, chosen: readonly Chosen[], rng: Rng): Layout {
  const { cols, rows } = size;
  const pieces = chosen.map((c) => ({
    ...c,
    turns: ORIENTATIONS.map((o) => ({ o, doors: turnDoors(c.module.doors, o) })),
    now: rng.int(0, ORIENTATIONS.length - 1),
  }));
  type Piece = (typeof pieces)[number];
  const grid = new Map(pieces.map((p) => [p.row * cols + p.col, p]));
  const doorsOf = (p: Piece): readonly Door[] => p.turns[p.now]?.doors ?? [];
  const beyond = (p: Piece, door: Door): Piece | undefined => {
    const { dx, dy, meets } = FACING[door];
    const col = p.col + dx;
    const row = p.row + dy;
    if (col < 0 || row < 0 || col >= cols || row >= rows) return undefined;
    const next = grid.get(row * cols + col);
    return next && doorsOf(next).includes(meets) ? next : undefined;
  };
  const start = pieces.find((p) => p.module.role === 'start');
  /** Modules cut off from the start weigh more than any number of closed doors. */
  const cost = (): number => {
    let closed = 0;
    for (const p of pieces) for (const door of doorsOf(p)) if (!beyond(p, door)) closed++;
    const joined = new Set(start ? [start] : []);
    for (const p of joined)
      for (const door of doorsOf(p)) {
        const next = beyond(p, door);
        if (next) joined.add(next);
      }
    return (pieces.length - joined.size) * pieces.length * 4 + closed;
  };

  let best = cost();
  for (let round = 0; round < MAX_ROUNDS; round++) {
    const before = best;
    for (const piece of rng.shuffle(pieces)) {
      const costs = piece.turns.map((_, i) => {
        piece.now = i;
        return cost();
      });
      best = Math.min(...costs);
      piece.now = rng.pick(costs.flatMap((c, i) => (c === best ? [i] : [])));
    }
    if (best === before && best < pieces.length * 4) break;
  }
  return Array.from({ length: rows }, (_, row) =>
    Array.from({ length: cols }, (_, col): Place | null => {
      const piece = grid.get(row * cols + col);
      const o: Orientation | undefined = piece?.turns[piece.now]?.o;
      return piece && o ? { module: piece.module, ...o } : null;
    }),
  );
}

function drawLayout(size: Size, modules: readonly MapModule[], rng: Rng): Layout {
  const draw = (from: readonly MapModule[]) =>
    rng.weighted(
      from,
      from.map((m) => m.weight),
    );
  const ofRole = (role: ModuleRole) => draw(modules.filter((m) => m.role === role));
  const { start, goal, territories } = rng.pick(anchors(size));
  const territory = rng.pick(territories);
  const rest = rng.shuffle(
    placesOf(size).filter((p) => ![start, goal, territory].some((q) => !distance(p, q))),
  );
  const chosen: Chosen[] = [
    { ...start, module: ofRole('start') },
    { ...goal, module: ofRole('goal') },
    { ...territory, module: ofRole('territory') },
  ];
  let filling = modules.filter((m) => FILLING.includes(m.role));
  rest.forEach((place, i) => {
    const module = i === 0 ? ofRole('garden') : draw(filling);
    if (module.role === 'chamber') filling = filling.filter((m) => m.role !== 'chamber');
    chosen.push({ ...place, module });
  });
  return turned(size, chosen, rng.fork('turns'));
}

/** The layout of last resort, the same for every seed: corner to corner, filled with the most open module. */
export function safeLayout(size: Size, modules: readonly MapModule[]): Layout {
  const open = (roles: readonly ModuleRole[]): MapModule =>
    modules.filter((m) => roles.includes(m.role)).reduce((a, b) => (b.doors.length > a.doors.length ? b : a));
  const places = placesOf(size);
  const start = { col: 0, row: 0 };
  const goal = { col: size.cols - 1, row: size.rows - 1 };
  const territory = places.find((p) => !touches(p, start) && distance(p, goal) > 0);
  const chosen = places.map((place): Chosen => {
    const is = (at: At | undefined) => at !== undefined && distance(place, at) === 0;
    if (is(start)) return { ...place, module: open(['start']) };
    if (is(goal)) return { ...place, module: open(['goal']) };
    if (is(territory)) return { ...place, module: open(['territory']) };
    return { ...place, module: open(is({ col: 1, row: 0 }) ? ['garden'] : FILLING) };
  });
  return turned(size, chosen, new Rng('safe'));
}

function requestProblems({ biome, radii }: PoolRequest, modules: readonly MapModule[]): string[] {
  const has = (roles: readonly ModuleRole[]) => modules.some((m) => roles.includes(m.role) && m.weight > 0);
  const problems = NEEDED.filter((role) => !has([role])).map(
    (role) => `${biome.id} has no module with the role ${role}`,
  );
  // A chamber is drawn at most once, so it cannot fill a map.
  if (!has(FILLING.filter((r) => r !== 'chamber')))
    problems.push(`${biome.id} has no module to fill its map`);
  if (anchors(biome).length === 0)
    problems.push(`${biome.cols} × ${biome.rows} modules leave no place for a territory away from the start`);
  if (radii.length === 0) problems.push('no body radius to check the map for');
  return problems;
}

/** A fair map from a seed: equal requests give equal maps. Wrong data comes back as problems, never a throw. */
export function generateMap(request: PoolRequest): GeneratedPool {
  const { biome, radii, seed } = request;
  const modules = request.modules.filter((m) => m.biome === biome.id);
  const wrong = requestProblems(request, modules);
  if (wrong.length) return { map: null, problems: wrong, sealed: [], tries: 0, safe: false };

  const rng = new Rng(seed).fork('map');
  for (let tries = 1; tries <= MAX_TRIES; tries++) {
    const made = assembleMap(drawLayout(biome, modules, rng.fork(`try_${tries}`)));
    if (made.map && poolProblems(made.map, radii).length === 0) return { ...made, tries, safe: false };
  }
  const made = assembleMap(safeLayout(biome, modules));
  const problems = made.map ? poolProblems(made.map, radii) : made.problems;
  return { ...made, map: problems.length ? null : made.map, problems, tries: MAX_TRIES, safe: true };
}
