// Content kinds: each folder under packages/game-data/data/ with its schema. Adding a kind is one
// entry here (the registry, the JSON Schema and validation follow). References between kinds are
// checked in references.ts.
import {
  Biome,
  Body,
  EcoEvent,
  Lesson,
  LocaleMeta,
  MapModule,
  Mutation,
  moduleProblems,
  Objective,
  Organism,
  Research,
  Resource,
  Sound,
  Synergy,
} from '@eb/shared/schemas';
import type { z } from 'zod';

export interface Kind {
  /** Folder under packages/game-data/data/. */
  dir: string;
  /** The schema's export name in @eb/shared/schemas (the registry imports it by this name). */
  schemaName: string;
  schema: z.ZodType;
  /** The registry's export (an array) and its by-id map. */
  exportName: string;
  byIdName: string;
  /** JSON Schema file name under packages/game-data/schemas/. */
  jsonSchema: string;
  /** Checks beyond the schema (shape rules), on the parsed entry. */
  check?: (entry: never) => string[];
}

const kind = (
  dir: string,
  schemaName: string,
  schema: z.ZodType,
  plural: string,
  jsonSchema: string,
): Kind => ({
  dir,
  schemaName,
  schema,
  exportName: plural,
  byIdName: `${plural}_BY_ID`,
  jsonSchema,
});

export const KINDS: Kind[] = [
  kind('bodies', 'Body', Body, 'BODIES', 'body'),
  kind('mutations', 'Mutation', Mutation, 'MUTATIONS', 'mutation'),
  kind('synergies', 'Synergy', Synergy, 'SYNERGIES', 'synergy'),
  kind('organisms', 'Organism', Organism, 'ORGANISMS', 'organism'),
  kind('resources', 'Resource', Resource, 'RESOURCES', 'resource'),
  kind('events', 'EcoEvent', EcoEvent, 'EVENTS', 'event'),
  kind('biomes', 'Biome', Biome, 'BIOMES', 'biome'),
  { ...kind('modules', 'MapModule', MapModule, 'MODULES', 'module'), check: moduleProblems },
  kind('objectives', 'Objective', Objective, 'OBJECTIVES', 'objective'),
  kind('research', 'Research', Research, 'RESEARCH', 'research'),
  kind('lessons', 'Lesson', Lesson, 'LESSONS', 'lesson'),
  kind('sounds', 'Sound', Sound, 'SOUNDS', 'sound'),
];

/** Extra JSON Schemas for files that are not content kinds. */
export const EXTRA_SCHEMAS: { name: string; schema: z.ZodType }[] = [
  { name: 'locale-meta', schema: LocaleMeta },
];
