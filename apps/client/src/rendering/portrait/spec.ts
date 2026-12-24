// What a portrait shows (docs/systems/pool-scene.md#portraits): plain data by asset ids, so that any screen can ask
// for one without three.js or the content; `creaturePortrait` makes one from content.
import type { Socket } from '@eb/shared/schemas';

export interface PortraitPart {
  asset: string;
  socket: Socket;
  rank: number;
}

export interface CreaturePortrait {
  kind: 'creature';
  /** The body's asset. */
  body: string;
  parts: readonly PortraitPart[];
  /** From 1; a bigger creature fills more of its picture. */
  sizeClass: number;
  /** Its colour's id (rules/species.ts); left out, the first. */
  colour?: string | undefined;
  /** The asset of a part to come close to, for a mutation's picture. */
  focus?: string | undefined;
}

/** Any other model of the manifest: an organism, a resource, the Genesis Node. */
export interface ModelPortrait {
  kind: 'model';
  asset: string;
}

export type PortraitSpec = CreaturePortrait | ModelPortrait;

/** The same for two specs that give the same picture: the parts' order does not show. */
export function keyOf(spec: PortraitSpec): string {
  if (spec.kind === 'model') return `model:${spec.asset}`;
  const parts = spec.parts.map((p) => `${p.asset}@${p.socket}.${p.rank}`).sort();
  return ['creature', spec.body, spec.colour ?? '', spec.sizeClass, spec.focus ?? '', ...parts].join(':');
}

interface Grown {
  mutation: { part: { asset: string; socket: Socket } };
  rank: number;
}

/**
 * A creature by its content. `offered` is a mutation it may take: shown grown at the rank it would reach, in
 * place of the rank it has, with the picture close to it.
 */
export function creaturePortrait(
  body: { asset: string },
  mutations: readonly Grown[],
  sizeClass: number,
  { colour, offered }: { colour?: string; offered?: Grown } = {},
): CreaturePortrait {
  const focus = offered?.mutation.part.asset;
  const kept = mutations.filter((g) => g.mutation.part.asset !== focus);
  const all = offered ? [...kept, offered] : kept;
  return {
    kind: 'creature',
    body: body.asset,
    parts: all.map(({ mutation: { part }, rank }) => ({ asset: part.asset, socket: part.socket, rank })),
    sizeClass,
    colour,
    focus,
  };
}
