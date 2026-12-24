import { BODIES, MODULES } from '@eb/game-data';
import { CELL_LEGEND, type Door, type MapModule, MODULE_SIZE, moduleProblems } from '@eb/shared/schemas';
import { describe, expect, it } from 'vitest';
import {
  type Assembly,
  assembleMap,
  CELL,
  firstPool,
  isRock,
  moduleAt,
  ORIENTATIONS,
  orientModule,
  type Place,
  type PoolMap,
  printMap,
  reachFrom,
} from './index';

const mapOf = (assembly: Assembly): PoolMap => {
  expect(assembly.problems).toEqual([]);
  if (!assembly.map) throw new Error('no map');
  return assembly.map;
};
const sorted = (m: MapModule) => [...m.cells.join('')].sort().join('');

/** A module drawn by a rule: rock on the border but for its doors, open inside, then the marks. */
const draw = (role: MapModule['role'], doors: Door[], marks: Record<string, string> = {}): MapModule => ({
  id: `test_${role}`,
  biome: 'test',
  role,
  weight: 1,
  doors,
  cells: Array.from({ length: MODULE_SIZE }, (_, y) =>
    Array.from({ length: MODULE_SIZE }, (_, x) => {
      const mark = marks[`${x},${y}`];
      if (mark) return mark;
      const mid = (i: number) => i >= 6 && i <= 9;
      if (y === 0) return doors.includes('n') && mid(x) ? '.' : '#';
      if (y === 15) return doors.includes('s') && mid(x) ? '.' : '#';
      if (x === 0) return doors.includes('w') && mid(y) ? '.' : '#';
      if (x === 15) return doors.includes('e') && mid(y) ? '.' : '#';
      return '.';
    }).join(''),
  ),
});
const START = draw('start', ['e'], { '8,8': 's' });
const GOAL = draw('goal', ['w'], { '8,8': 'g' });

describe('orientations', () => {
  it.each(MODULES.map((m) => [m.id, m] as const))('%s is sound in all eight', (_, module) => {
    for (const o of ORIENTATIONS) {
      const turned = orientModule(module, o);
      expect(moduleProblems(turned), JSON.stringify(o)).toEqual([]);
      expect(turned.doors).toHaveLength(module.doors.length);
      expect(sorted(turned)).toBe(sorted(module));
    }
    expect(orientModule(module, { turn: 0, mirror: false })).toEqual(module);
    const quarter = (m: MapModule) => orientModule(m, { turn: 1, mirror: false });
    const flip = (m: MapModule) => orientModule(m, { turn: 0, mirror: true });
    expect(quarter(quarter(quarter(quarter(module))))).toEqual(module);
    expect(quarter(quarter(module))).toEqual(orientModule(module, { turn: 2, mirror: false }));
    expect(flip(flip(module))).toEqual(module);
    expect(quarter(flip(module))).toEqual(orientModule(module, { turn: 1, mirror: true }));
  });

  it('turns clockwise, after the mirror', () => {
    const module = draw('basin', ['n', 'e'], { '2,1': 'n' });
    const find = (m: MapModule) => {
      const y = m.cells.findIndex((row) => row.includes('n'));
      return [m.cells[y]?.indexOf('n'), y];
    };
    const quarter = orientModule(module, { turn: 1, mirror: false });
    expect([find(quarter), quarter.doors]).toEqual([
      [14, 2],
      ['e', 's'],
    ]);
    const both = orientModule(module, { turn: 1, mirror: true });
    expect([find(both), both.doors]).toEqual([
      [14, 13],
      ['n', 'e'],
    ]);
  });
});

it('variants share their role’s weight: two basins to one of each other filling', () => {
  const share = (role: MapModule['role']) =>
    MODULES.filter((m) => m.role === role).reduce((sum, m) => sum + m.weight, 0);
  const one = share('tunnels');
  expect([share('basin'), share('crystal'), share('chamber')]).toEqual([2 * one, one, one]);
});

describe('the first pool', () => {
  const assembly = firstPool(MODULES);
  const map = mapOf(assembly);

  it('joins its modules and seals its outer doors', () => {
    expect(map.modules.map((m) => [m?.role, m?.open])).toEqual([
      ['start', ['e', 's']],
      ['basin', ['s', 'w']],
      ['garden', ['n', 'e']],
      ['goal', ['n', 'w']],
    ]);
    expect(assembly.sealed.map((s) => [s.col, s.row, s.door, s.faced])).toEqual([
      [1, 0, 'n', 'edge'],
      [1, 0, 'e', 'edge'],
      [0, 1, 's', 'edge'],
      [0, 1, 'w', 'edge'],
    ]);
  });

  it('is printed', () => {
    expect(printMap(map)).toMatchSnapshot();
  });

  it('has a border of rock, and its spots and homes on open water', () => {
    for (let i = 0; i < map.width; i++)
      for (const [x, y] of [
        [i, 0],
        [i, map.height - 1],
        [0, i],
        [map.width - 1, i],
      ] as const)
        expect(isRock(map, x, y)).toBe(true);
    for (const at of [map.start, map.goal, ...map.spots, ...map.homes])
      expect(map.cells[at.y * map.width + at.x]).toBe(CELL.open);
    expect(map.homes.some((h) => h.kind !== 'organism')).toBe(false);
  });

  it('knows the module of every cell', () => {
    expect(moduleAt(map, map.start.x, map.start.y)?.role).toBe('start');
    expect(moduleAt(map, map.goal.x, map.goal.y)?.role).toBe('goal');
    expect(moduleAt(map, 16, 15)?.role).toBe('basin');
    expect(moduleAt(map, 15, 16)?.role).toBe('garden');
    expect(moduleAt(map, -1, 0)).toBeNull();
  });

  it('lets every size of every body reach the goal, and a newborn all the food', () => {
    for (const radius of BODIES.flatMap((b) => b.radius)) {
      const reach = reachFrom(map, map.start, radius);
      expect(reach.stands(map.goal), `radius ${radius}`).toBe(true);
    }
    for (const body of BODIES) {
      const reach = reachFrom(map, map.start, body.radius[0] ?? 0);
      expect(map.spots.filter((s) => !reach.covers(s))).toEqual([]);
    }
  });

  it('names a role that has no module', () => {
    const { map: none, problems } = firstPool(MODULES.filter((m) => m.role !== 'garden'));
    expect(none).toBeNull();
    expect(problems).toEqual(['no module with the role garden']);
  });
});

describe('assembling', () => {
  it('seals and reports a door that meets a wall, and one that meets rock', () => {
    const basin = draw('basin', ['e', 's', 'w'], { '15,7': 'n' });
    const { sealed, ...rest } = assembleMap([
      [{ module: START }, { module: GOAL }],
      [{ module: basin }, { module: basin, turn: 1 }],
      [null, { module: basin, turn: 2 }],
    ]);
    const map = mapOf({ sealed, ...rest });
    const row = (y: number) => printMap(map).split('\n')[y];
    // East of the lower left basin lies a basin turned to n, s, w: they meet. South of it lies rock.
    expect(sealed).toEqual([
      { module: 'test_basin', col: 0, row: 1, door: 's', faced: 'empty' },
      { module: 'test_basin', col: 0, row: 1, door: 'w', faced: 'edge' },
      { module: 'test_basin', col: 1, row: 1, door: 'n', faced: 'wall' },
      { module: 'test_basin', col: 1, row: 2, door: 'e', faced: 'edge' },
      { module: 'test_basin', col: 1, row: 2, door: 'w', faced: 'empty' },
    ]);
    expect(row(16)).toBe('#'.repeat(32));
    expect(row(31)?.slice(0, 16)).toBe('#'.repeat(16));
    expect(moduleAt(map, 0, 32)).toBeNull();
    expect(isRock(map, 8, 40)).toBe(true);
    // The one spot on a door that met stays; those on sealed doors are gone.
    expect(map.spots.every((s) => !isRock(map, s.x, s.y))).toBe(true);
    expect(map.spots).toContainEqual({ kind: 'nutrient', x: 15, y: 23 });
  });

  it('keeps shallows', () => {
    const goal = draw('goal', ['w'], { '8,8': 'g', '3,3': '~' });
    const map = mapOf(assembleMap([[{ module: START }, { module: goal }]]));
    expect(map.cells[3 * 32 + 19]).toBe(CELL.shallow);
    expect(printMap(map)).toContain(Object.keys(CELL_LEGEND)[2]);
  });

  it('answers a broken layout with problems, not a throw', () => {
    const start = { module: START };
    const problems = (layout: Parameters<typeof assembleMap>[0]) => {
      const { map, problems } = assembleMap(layout);
      expect(map).toBeNull();
      return problems;
    };
    expect(problems([])).toEqual(['the layout is empty']);
    expect(problems([[start], [start, start]])).toEqual(['layout row 1 has 2 places, not 1']);
    expect(problems([[start, start]])).toEqual(['the map has 2 starts, not 1', 'the map has 0 goals, not 1']);
    const broken = { module: { ...GOAL, doors: ['n', 'w'] as Door[] } };
    expect(problems([[start, broken]])[0]).toBe('module test_goal at (1, 0): door n is closed at 6');
  });
});

describe('reachability by radius', () => {
  const START_AT = { x: 8, y: 8 };
  /** Start and goal modules with a wall across the goal module, open only in `gap` rows. */
  const walled = (gap: number[]) => {
    const wall = Object.fromEntries(
      Array.from({ length: 14 }, (_, i) => i + 1)
        .filter((y) => !gap.includes(y))
        .map((y) => [`4,${y}`, '#']),
    );
    const goal = draw('goal', ['w'], { ...wall, '8,8': 'g', '5,3': 'n' });
    return mapOf(assembleMap([[{ module: START }, { module: goal }]]));
  };
  const passes = (map: PoolMap, radius: number) => reachFrom(map, map.start, radius).stands(map.goal);

  // Every other door is sealed, as beside rock or a wall: the hardest case a map can make.
  it.each(MODULES.filter((m) => m.doors.length > 1).map((m) => [m.id, m] as const))(
    '%s joins all its doors for every size of every body',
    (_, module) => {
      const plain: MapModule = {
        ...module,
        role: 'basin',
        cells: module.cells.map((row) => row.replace(/[sg]/g, '.')),
      };
      const SIDES = { n: [0, 1], e: [1, 2], s: [2, 1], w: [1, 0] } as const;
      /** The quarters that turn START (door east) and GOAL (door west) to face the module from each side. */
      const TURNS = { n: [1, 3], e: [2, 0], s: [3, 1], w: [0, 2] } as const;
      for (const [i, from] of module.doors.entries())
        for (const to of module.doors.slice(i + 1)) {
          const at = (row: number, col: number): Place | null => {
            if (row === 1 && col === 1) return { module: plain };
            if (row === SIDES[from][0] && col === SIDES[from][1])
              return { module: START, turn: TURNS[from][0] };
            if (row === SIDES[to][0] && col === SIDES[to][1]) return { module: GOAL, turn: TURNS[to][1] };
            return null;
          };
          const map = mapOf(assembleMap([0, 1, 2].map((row) => [0, 1, 2].map((col) => at(row, col)))));
          for (const radius of BODIES.flatMap((b) => b.radius))
            expect.soft(passes(map, radius), `${from} to ${to}, radius ${radius}`).toBe(true);
        }
    },
  );

  it('a gap lets through what is no wider than it', () => {
    expect([0.5, 0.51].map((r) => passes(walled([7]), r))).toEqual([true, false]);
    expect([0.95, 1, 1.01].map((r) => passes(walled([7, 8]), r))).toEqual([true, true, false]);
    expect([1.5, 1.6].map((r) => passes(walled([6, 7, 8]), r))).toEqual([true, false]);
    expect(passes(walled([]), 0.1)).toBe(false);
  });

  it('a wide body takes what lies beside rock without standing on it, and nothing through a wall', () => {
    const beside = { x: 21, y: 3 };
    const open = reachFrom(walled([6, 7, 8, 9]), START_AT, 1.25);
    expect([open.stands(beside), open.covers(beside)]).toEqual([false, true]);
    expect(reachFrom(walled([]), START_AT, 1.25).covers(beside)).toBe(false);
  });

  it('a body that does not fit where it begins gets nowhere', () => {
    const map = walled([7, 8]);
    const reach = reachFrom(map, { x: 1, y: 1 }, 1.6);
    expect([reach.stands({ x: 1, y: 1 }), reach.stands(map.goal)]).toEqual([false, false]);
    expect(reachFrom(map, { x: 0, y: 0 }, 0.1).stands({ x: 0, y: 0 })).toBe(false);
  });
});
