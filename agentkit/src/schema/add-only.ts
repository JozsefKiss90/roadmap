import { isObject, pointer } from './validate.ts';

/**
 * The add-only evolution rule (MET-RUN-01, schema/README.md): a new version of a schema may add
 * optional fields and widen what it accepts, and must raise `schema_version`. It may not remove a
 * field, newly require one, drop an enum value or a type, or drop an earlier schema_version, since
 * each of those makes records written against the old version invalid or unreadable.
 */
export interface AddOnlyViolation {
  rule: 'removed' | 'required' | 'narrowed' | 'version-not-raised';
  /** JSON Pointer into the schema. */
  path: string;
}

const MAPS = ['properties', 'patternProperties', '$defs'];
const SINGLE = ['items', 'additionalProperties', 'propertyNames', 'not', 'if', 'then', 'else'];
const LISTS = ['allOf', 'anyOf', 'oneOf'];

const asList = (value: unknown): unknown[] => (Array.isArray(value) ? value : value === undefined ? [] : [value]);
const key = (value: unknown) => JSON.stringify(value);

function compare(old: unknown, next: unknown, path: string, out: AddOnlyViolation[]): void {
  if (!isObject(old)) return;
  if (!isObject(next)) {
    if (next !== true) out.push({ rule: 'narrowed', path });
    return;
  }
  for (const map of MAPS) {
    const before = isObject(old[map]) ? old[map] : {};
    const after = isObject(next[map]) ? next[map] : {};
    for (const name of Object.keys(before)) {
      const at = pointer(pointer(path, map), name);
      if (!(name in after)) out.push({ rule: 'removed', path: at });
      else compare(before[name], after[name], at, out);
    }
  }
  for (const word of SINGLE) {
    if (old[word] !== undefined) compare(old[word], next[word], pointer(path, word), out);
  }
  for (const word of LISTS) {
    const before = asList(old[word]);
    const after = asList(next[word]);
    before.forEach((sub, i) => compare(sub, after[i], pointer(pointer(path, word), i), out));
  }

  const oldRequired = new Set(asList(old.required));
  for (const name of asList(next.required)) {
    if (!oldRequired.has(name)) out.push({ rule: 'required', path: pointer(pointer(path, 'required'), String(name)) });
  }
  if (old.enum !== undefined) {
    const after = new Set(asList(next.enum).map(key));
    if (next.enum !== undefined && asList(old.enum).some((v) => !after.has(key(v)))) out.push({ rule: 'narrowed', path: pointer(path, 'enum') });
  } else if (next.enum !== undefined) {
    out.push({ rule: 'narrowed', path: pointer(path, 'enum') });
  }
  if (old.type !== undefined) {
    const after = new Set(asList(next.type));
    const widened = (t: unknown) => after.has(t) || (t === 'integer' && after.has('number'));
    if (next.type !== undefined && !asList(old.type).every(widened)) out.push({ rule: 'narrowed', path: pointer(path, 'type') });
  } else if (next.type !== undefined) {
    out.push({ rule: 'narrowed', path: pointer(path, 'type') });
  }
  if ('const' in old ? key(old.const) !== key(next.const) : 'const' in next) out.push({ rule: 'narrowed', path: pointer(path, 'const') });
}

function versions(schema: unknown): number[] {
  if (!isObject(schema) || !isObject(schema.properties) || !isObject(schema.properties.schema_version)) return [];
  return asList(schema.properties.schema_version.enum).filter((v): v is number => typeof v === 'number');
}

/** Compare two versions of one schema. Returns every way `next` breaks the add-only rule, or an empty list. */
export function checkAddOnly(old: object, next: object): AddOnlyViolation[] {
  const out: AddOnlyViolation[] = [];
  compare(old, next, '', out);
  if (key(old) !== key(next) && Math.max(...versions(next)) <= Math.max(...versions(old))) {
    out.push({ rule: 'version-not-raised', path: '/properties/schema_version' });
  }
  return out;
}
