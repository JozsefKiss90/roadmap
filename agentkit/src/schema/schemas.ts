import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SchemaDefinitionError, assertKeywordsSupported, isObject, validate, type SchemaError } from './validate.ts';

/** The package's `schema/` directory, found from this file so it works from any working directory. */
export const SCHEMA_DIR = join(dirname(dirname(dirname(fileURLToPath(import.meta.url)))), 'schema');

/** The interface schemas of spec-methodology §9–10. */
export const SCHEMA_NAMES = ['run-record', 'task', 'experiment', 'manifest', 'results'] as const;

export type SchemaDocument = { [keyword: string]: unknown };

/** Subschema positions, so every keyword in a schema can be checked before any document is. */
const SCHEMA_VALUED = ['items', 'additionalProperties', 'propertyNames', 'not', 'if', 'then', 'else'];
const SCHEMA_MAPS = ['properties', 'patternProperties', '$defs'];
const SCHEMA_LISTS = ['allOf', 'anyOf', 'oneOf'];

function subschemas(schema: SchemaDocument): unknown[] {
  return [
    ...SCHEMA_VALUED.map((k) => schema[k]),
    ...SCHEMA_MAPS.flatMap((k) => (isObject(schema[k]) ? Object.values(schema[k]) : [])),
    ...SCHEMA_LISTS.flatMap((k) => (Array.isArray(schema[k]) ? schema[k] : [])),
  ].filter((s) => s !== undefined);
}

/** Throws SchemaDefinitionError if any part of `schema` uses a keyword the validator does not support. */
export function assertSupported(schema: unknown): void {
  if (typeof schema === 'boolean') return;
  if (!isObject(schema)) throw new SchemaDefinitionError(`Not a schema: ${JSON.stringify(schema)}`);
  assertKeywordsSupported(schema);
  for (const sub of subschemas(schema)) assertSupported(sub);
}

/** Read a schema by name or path. Throws if it cannot be read, is not JSON or uses unsupported keywords. */
export function loadSchema(nameOrPath: string): SchemaDocument {
  const path = nameOrPath.endsWith('.json') ? nameOrPath : join(SCHEMA_DIR, `${nameOrPath}.schema.json`);
  const schema: unknown = JSON.parse(readFileSync(path, 'utf8'));
  if (!isObject(schema)) throw new SchemaDefinitionError(`${path} is not a schema object`);
  assertSupported(schema);
  return schema;
}

/** Validate a document against a named agentkit schema (or a schema file path). */
export function validateDocument(nameOrPath: string, document: unknown): SchemaError[] {
  return validate(loadSchema(nameOrPath), document);
}

/** Schema errors as one line: `path message; path message`. */
export const formatSchemaErrors = (errors: SchemaError[]): string => errors.map((e) => `${e.path || '/'} ${e.message}`).join('; ');
