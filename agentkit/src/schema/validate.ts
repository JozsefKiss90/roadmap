/**
 * A JSON Schema 2020-12 validator for the subset of keywords agentkit's schemas use.
 *
 * agentkit has no dependencies (README, Rules), so this is written here rather than taken from a
 * library. It fails closed: a schema that uses a keyword outside the subset is refused with an
 * error instead of having that keyword silently ignored.
 */

export type Schema = boolean | { [keyword: string]: unknown };

export interface SchemaError {
  /** JSON Pointer to the failing value; for a missing property, to where it should be. */
  path: string;
  message: string;
}

/** Keywords that only annotate, and so never fail. */
const ANNOTATIONS = ['$schema', '$id', '$comment', '$defs', 'title', 'description', 'examples', 'default'];

const SUPPORTED = new Set([
  ...ANNOTATIONS,
  '$ref', 'type', 'enum', 'const',
  'properties', 'required', 'additionalProperties', 'patternProperties', 'propertyNames', 'minProperties',
  'items', 'minItems', 'maxItems', 'uniqueItems',
  'minimum', 'maximum', 'exclusiveMinimum', 'minLength', 'maxLength', 'pattern',
  'allOf', 'anyOf', 'oneOf', 'not', 'if', 'then', 'else',
]);

/** A schema that cannot be applied: an unsupported keyword or an unresolvable `$ref`. */
export class SchemaDefinitionError extends Error {}

export function pointer(path: string, key: string | number): string {
  return `${path}/${String(key).replace(/~/g, '~0').replace(/\//g, '~1')}`;
}

function typeOf(value: unknown): string {
  if (value === null) return 'null';
  if (Array.isArray(value)) return 'array';
  if (typeof value === 'number') return Number.isInteger(value) ? 'integer' : 'number';
  return typeof value;
}

function hasType(value: unknown, type: string): boolean {
  const actual = typeOf(value);
  return actual === type || (type === 'number' && actual === 'integer');
}

export function isObject(value: unknown): value is Record<string, unknown> {
  return typeOf(value) === 'object';
}

function equal(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (Array.isArray(a) && Array.isArray(b)) return a.length === b.length && a.every((v, i) => equal(v, b[i]));
  if (isObject(a) && isObject(b)) {
    const keys = Object.keys(a);
    return keys.length === Object.keys(b).length && keys.every((k) => k in b && equal(a[k], b[k]));
  }
  return false;
}

function resolveRef(root: Schema, ref: string): Schema {
  if (!ref.startsWith('#')) throw new SchemaDefinitionError(`Only a local $ref is supported: ${ref}`);
  let node: unknown = root;
  for (const raw of ref.slice(1).split('/').slice(1)) {
    const part = decodeURIComponent(raw).replace(/~1/g, '/').replace(/~0/g, '~');
    if (!isObject(node) || !(part in node)) throw new SchemaDefinitionError(`Unresolvable $ref: ${ref}`);
    node = node[part];
  }
  if (typeof node !== 'boolean' && !isObject(node)) throw new SchemaDefinitionError(`$ref is not a schema: ${ref}`);
  return node;
}

/** Throws SchemaDefinitionError if this schema object (not its subschemas) uses a keyword outside the subset. */
export function assertKeywordsSupported(schema: { [keyword: string]: unknown }, path = ''): void {
  for (const keyword of Object.keys(schema)) {
    if (!SUPPORTED.has(keyword)) throw new SchemaDefinitionError(`Unsupported keyword "${keyword}" in the schema for ${path || '/'}`);
  }
}

function check(root: Schema, schema: Schema, value: unknown, path: string, errors: SchemaError[]): void {
  if (schema === true) return;
  if (schema === false) {
    errors.push({ path, message: 'no value is allowed here' });
    return;
  }
  assertKeywordsSupported(schema, path);
  // The schema's shape is the schemas' own business; the keyword values are read as the spec defines them.
  const s = schema as Record<string, any>;
  const fail = (message: string, at = path) => errors.push({ path: at, message });

  if (s.$ref !== undefined) check(root, resolveRef(root, s.$ref), value, path, errors);

  if (s.type !== undefined) {
    const types: string[] = Array.isArray(s.type) ? s.type : [s.type];
    if (!types.some((t) => hasType(value, t))) {
      fail(`must be ${types.join(' or ')}, not ${typeOf(value)}`);
      return;
    }
  }
  if (s.enum !== undefined && !s.enum.some((option: unknown) => equal(option, value))) {
    fail(`must be one of ${JSON.stringify(s.enum)}`);
  }
  if ('const' in s && !equal(s.const, value)) fail(`must be ${JSON.stringify(s.const)}`);

  if (typeof value === 'number') {
    if (s.minimum !== undefined && value < s.minimum) fail(`must be at least ${s.minimum}`);
    if (s.maximum !== undefined && value > s.maximum) fail(`must be at most ${s.maximum}`);
    if (s.exclusiveMinimum !== undefined && value <= s.exclusiveMinimum) fail(`must be more than ${s.exclusiveMinimum}`);
  }
  if (typeof value === 'string') {
    const length = [...value].length;
    if (s.minLength !== undefined && length < s.minLength) fail(`must be at least ${s.minLength} characters`);
    if (s.maxLength !== undefined && length > s.maxLength) fail(`must be at most ${s.maxLength} characters`);
    if (s.pattern !== undefined && !new RegExp(s.pattern, 'u').test(value)) fail(`must match ${s.pattern}`);
  }
  if (Array.isArray(value)) {
    if (s.minItems !== undefined && value.length < s.minItems) fail(`must have at least ${s.minItems} items`);
    if (s.maxItems !== undefined && value.length > s.maxItems) fail(`must have at most ${s.maxItems} items`);
    if (s.uniqueItems === true && value.some((v, i) => value.findIndex((w) => equal(v, w)) !== i)) fail('items must be unique');
    if (s.items !== undefined) value.forEach((item, i) => check(root, s.items, item, pointer(path, i), errors));
  }
  if (isObject(value)) {
    const keys = Object.keys(value);
    if (s.minProperties !== undefined && keys.length < s.minProperties) fail(`must have at least ${s.minProperties} properties`);
    for (const name of s.required ?? []) {
      if (!Object.hasOwn(value, name)) fail(`required property "${name}" is missing`, pointer(path, name));
    }
    const properties: Record<string, Schema> = s.properties ?? {};
    const patterns = Object.entries((s.patternProperties ?? {}) as Record<string, Schema>).map(
      ([source, sub]) => [new RegExp(source, 'u'), sub] as const,
    );
    for (const key of keys) {
      const at = pointer(path, key);
      if (s.propertyNames !== undefined) check(root, s.propertyNames, key, at, errors);
      let matched = false;
      if (Object.hasOwn(properties, key)) {
        matched = true;
        check(root, properties[key] as Schema, value[key], at, errors);
      }
      for (const [pattern, sub] of patterns) {
        if (pattern.test(key)) {
          matched = true;
          check(root, sub, value[key], at, errors);
        }
      }
      if (!matched && s.additionalProperties !== undefined) {
        if (s.additionalProperties === false) fail(`property "${key}" is not allowed`, at);
        else check(root, s.additionalProperties, value[key], at, errors);
      }
    }
  }

  const passes = (sub: Schema) => validateAgainst(root, sub, value, path).length === 0;
  for (const sub of s.allOf ?? []) check(root, sub, value, path, errors);
  if (s.anyOf !== undefined && !s.anyOf.some(passes)) fail('must match at least one of the anyOf schemas');
  if (s.oneOf !== undefined) {
    const matches = s.oneOf.filter(passes).length;
    if (matches !== 1) fail(`must match exactly one of the oneOf schemas (matched ${matches})`);
  }
  if (s.not !== undefined && passes(s.not)) fail('must not match the "not" schema');
  if (s.if !== undefined) {
    if (passes(s.if)) {
      if (s.then !== undefined) check(root, s.then, value, path, errors);
    } else if (s.else !== undefined) {
      check(root, s.else, value, path, errors);
    }
  }
}

function validateAgainst(root: Schema, schema: Schema, value: unknown, path: string): SchemaError[] {
  const errors: SchemaError[] = [];
  check(root, schema, value, path, errors);
  return errors;
}

/**
 * Validate `value` against `schema`. Returns every error found, or an empty list.
 * Throws SchemaDefinitionError if the schema uses a keyword outside the supported subset.
 */
export function validate(schema: Schema, value: unknown): SchemaError[] {
  return validateAgainst(schema, schema, value, '');
}
