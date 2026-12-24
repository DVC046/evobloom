// The species a successful run records, and its name (docs/game/08-discovery.md#species). The names are Latin-like proper
// names, the same in every language, so they are no text keys.
import type { Mutation } from '../schemas/content';
import { MAX_SPECIES_NAME, type Species } from '../schemas/species';

/** The colour every creature has until cosmetics come (docs/game/15-scope.md#after-the-mvp). */
export const FIRST_COLOUR = 'bloom_teal';

/** The last word of a name, by size class 0 to 5. */
export const SIZE_ENDINGS = ['minima', 'minima', 'minor', 'media', 'major', 'magna'] as const;

/** The root of a creature that grew nothing. */
const BARE_ROOT = 'proto';

/** What the rule reads of a run's summary. */
export interface RecordedRun {
  readonly outcome: 'goal' | 'died' | 'quit' | null;
  readonly seed: number;
  readonly body: string;
  readonly sizeClass: number;
  /** In the order they grew. */
  readonly mutations: readonly { readonly id: string; readonly rank: number }[];
}

type Rooted = Pick<Mutation, 'id' | 'nameRoot'>;

/** The name before any numeral: the two highest ranks' roots (of equals the earlier grown), then the size. */
export function speciesName(
  run: Pick<RecordedRun, 'mutations' | 'sizeClass'>,
  mutations: readonly Rooted[],
): string {
  const roots = [...run.mutations]
    .sort((a, b) => b.rank - a.rank)
    .flatMap(({ id }) => mutations.find((m) => m.id === id)?.nameRoot ?? [])
    .slice(0, 2);
  const genus = roots.join('-') || BARE_ROOT;
  const ending = SIZE_ENDINGS[Math.min(Math.max(run.sizeClass, 0), SIZE_ENDINGS.length - 1)];
  return `${genus.charAt(0).toUpperCase()}${genus.slice(1)} ${ending}`;
}

const NUMERALS = [
  ...([
    [1000, 'M'],
    [900, 'CM'],
    [500, 'D'],
    [400, 'CD'],
    [100, 'C'],
    [90, 'XC'],
    [50, 'L'],
    [40, 'XL'],
  ] as const),
  ...([
    [10, 'X'],
    [9, 'IX'],
    [5, 'V'],
    [4, 'IV'],
    [1, 'I'],
  ] as const),
] as const;

function roman(n: number): string {
  let left = n;
  let text = '';
  for (const [value, sign] of NUMERALS) {
    for (; left >= value; left -= value) text += sign;
  }
  return text;
}

/** `name`, or with the first free numeral from II on when it is taken; upper and lower case are one name. */
export function uniqueName(name: string, taken: Iterable<string>): string {
  const used = new Set([...taken].map((t) => t.toLowerCase()));
  let free = name;
  for (let n = 2; used.has(free.toLowerCase()); n++) {
    const numeral = ` ${roman(n)}`;
    free = name.slice(0, MAX_SPECIES_NAME - numeral.length).trimEnd() + numeral;
  }
  return free;
}

/** One past the highest `species_<n>`, so an id stays free of the others whatever was removed or imported. */
function nextId(species: readonly Pick<Species, 'id'>[]): string {
  const numbers = species.map(({ id }) => Number(/^species_(\d+)$/.exec(id)?.[1] ?? 0));
  return `species_${Math.max(0, ...numbers) + 1}`;
}

export interface Recording {
  /** The content's mutations, for their roots. */
  readonly mutations: readonly Rooted[];
  /** The profile's species so far. */
  readonly known: readonly Pick<Species, 'id' | 'name'>[];
  /** The day of the run, `YYYY-MM-DD`. */
  readonly date: string;
  readonly colour?: string;
}

/** The species a run records, or null when it did not succeed. */
export function speciesOf(
  run: RecordedRun,
  { mutations, known, date, colour = FIRST_COLOUR }: Recording,
): Species | null {
  if (run.outcome !== 'goal') return null;
  return {
    id: nextId(known),
    name: uniqueName(
      speciesName(run, mutations),
      known.map((s) => s.name),
    ),
    body: run.body,
    mutations: run.mutations.map(({ id, rank }) => ({ id, rank })),
    sizeClass: run.sizeClass,
    colour,
    seed: run.seed,
    date,
  };
}
