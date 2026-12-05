/**
 * A tunable number of the redesign, with the range the spec allows it (spec D6). The spec tags
 * every value: [G] is grounded in today's code and is not tuned; [P] is proposed, and carries the
 * range it may be tuned in. Factories read these from the look and never hard-code them; a Node
 * test fails on any value outside its range. Plain data: no three.js, no DOM.
 */
import { EMISSIVE } from './levels.ts';
import type { EmissiveLevel } from './levels.ts';

export interface Param {
  value: number;
  /** The lowest value the spec allows. */
  min: number;
  /** The highest value the spec allows. */
  max: number;
  /** True for a [G] value: what today's code does. False for a [P] value: proposed. */
  grounded: boolean;
}

/** A grounded value ([G]): what today's code does. Its range is the value itself. */
export const g = (value: number): Param => Object.freeze({ value, min: value, max: value, grounded: true });

/**
 * A proposed value ([P]) and the range it may be tuned in. With no range (the spec names a value
 * and no range for it) the range is the value itself.
 */
export const p = (value: number, min: number = value, max: number = value): Param => Object.freeze({ value, min, max, grounded: false });

/** A value the spec moves: what today's code does, and what the redesign proposes in its range. */
export interface Tuned {
  today: Param;
  proposed: Param;
}
/** `today` grounded, and the proposed value in its range. */
export const tuned = (today: number, value: number, min: number = value, max: number = value): Tuned =>
  Object.freeze({ today: g(today), proposed: p(value, min, max) });

export function isParam(thing: unknown): thing is Param {
  if (typeof thing !== 'object' || thing === null) return false;
  const each = thing as Record<string, unknown>;
  return typeof each.value === 'number' && typeof each.min === 'number' && typeof each.max === 'number' && typeof each.grounded === 'boolean';
}

export function isTuned(thing: unknown): thing is Tuned {
  if (typeof thing !== 'object' || thing === null) return false;
  const each = thing as Record<string, unknown>;
  return isParam(each.today) && isParam(each.proposed);
}

/** The number to draw with: a Param's value, or a Tuned pair's proposed value (what the redesign adopts). */
export const valueOf = (param: Param | Tuned): number => (isTuned(param) ? param.proposed.value : param.value);

/** What today's code draws with: the grounded half of a Tuned pair. */
export const todayOf = (pair: Tuned): number => pair.today.value;

/** Whether `value` (by default the Param's own) lies inside the range: a Tuned pair's is its proposed range. */
export function inRange(param: Param | Tuned, value?: number): boolean {
  const each = isTuned(param) ? param.proposed : param;
  const held = value ?? each.value;
  return held >= each.min && held <= each.max;
}

/** `value` held inside the range (a Tuned pair's proposed range): for a control that tunes a proposed value. */
export function clampTo(param: Param | Tuned, value: number): number {
  const each = isTuned(param) ? param.proposed : param;
  return Math.min(each.max, Math.max(each.min, value));
}

/** Every Param anywhere inside a parameter set, with the path that names it (for tests and reports). */
export function paramsOf(tree: unknown, path = ''): Array<[path: string, param: Param]> {
  if (isParam(tree)) return [[path, tree]];
  if (typeof tree !== 'object' || tree === null) return [];
  return Object.entries(tree).flatMap(([key, value]) => paramsOf(value, path ? `${path}.${key}` : key));
}

/** What is wrong with a Param: nothing for a sound one. A grounded value has no range to tune in. */
export function paramProblems(param: Param): string[] {
  const problems: string[] = [];
  for (const [name, value] of [['value', param.value], ['min', param.min], ['max', param.max]] as const) {
    if (!Number.isFinite(value)) problems.push(`${name} is not a finite number`);
  }
  if (param.min > param.max) problems.push(`min ${param.min} is above max ${param.max}`);
  if (!inRange(param)) problems.push(`value ${param.value} is outside ${param.min} to ${param.max}`);
  if (param.grounded && (param.min !== param.value || param.max !== param.value)) problems.push('a grounded value carries a range');
  return problems;
}

/**
 * Everything wrong anywhere inside a parameter set, each problem with the path that names it:
 * every Param's own problems; a Tuned pair whose `today` is not grounded or whose `proposed` is;
 * and any bare number, which no range holds (a tunable number is a Param: g() or p()).
 */
export function paramTreeProblems(tree: unknown, path = ''): string[] {
  const at = path || 'the set';
  if (typeof tree === 'number') return [`${at}: a bare number (${tree}); make it g(${tree}) or p(${tree}, min, max)`];
  if (isParam(tree)) return paramProblems(tree).map((problem) => `${at}: ${problem}`);
  if (typeof tree !== 'object' || tree === null) return [];
  const problems: string[] = [];
  if (isTuned(tree)) {
    if (!tree.today.grounded) problems.push(`${at}: today's value is not marked grounded`);
    if (tree.proposed.grounded) problems.push(`${at}: the proposed value is marked grounded`);
  }
  return [...problems, ...Object.entries(tree).flatMap(([key, value]) => paramTreeProblems(value, path ? `${path}.${key}` : key))];
}

/** Freezes a parameter set all the way down, so nothing that reads the shared look can change it. */
export function frozen<T>(tree: T, seen: WeakSet<object> = new WeakSet()): T {
  if (typeof tree !== 'object' || tree === null || seen.has(tree)) return tree;
  seen.add(tree);
  Object.freeze(tree);
  for (const value of Object.values(tree)) frozen(value, seen);
  return tree;
}

/** An emission: one of the look's three levels, scaled within a range (spec D6, common rules). */
export interface Emission {
  level: EmissiveLevel;
  scale: Param;
}
/** `level × scale`, e.g. emit('neon', p(0.55, 0.35, 0.8)). */
export const emit = (level: EmissiveLevel, scale: Param): Emission => Object.freeze({ level, scale });

/** The emissive intensity an Emission stands for: the level's strength times the scale (by default the Emission's own). */
export const emissionOf = (emission: Emission, scale: number = emission.scale.value): number => EMISSIVE[emission.level] * scale;
