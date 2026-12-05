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

/** The number a Param holds. */
export const valueOf = (param: Param): number => param.value;

/** Whether `value` (by default the Param's own) lies inside the Param's range. */
export const inRange = (param: Param, value: number = param.value): boolean => value >= param.min && value <= param.max;

/** `value` held inside the Param's range: for a control that tunes a proposed value. */
export const clampTo = (param: Param, value: number): number => Math.min(param.max, Math.max(param.min, value));

export function isParam(thing: unknown): thing is Param {
  if (typeof thing !== 'object' || thing === null) return false;
  const each = thing as Record<string, unknown>;
  return typeof each.value === 'number' && typeof each.min === 'number' && typeof each.max === 'number' && typeof each.grounded === 'boolean';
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
    if (Number.isNaN(value)) problems.push(`${name} is not a number`);
  }
  if (param.min > param.max) problems.push(`min ${param.min} is above max ${param.max}`);
  if (!inRange(param)) problems.push(`value ${param.value} is outside ${param.min} to ${param.max}`);
  if (param.grounded && (param.min !== param.value || param.max !== param.value)) problems.push('a grounded value carries a range');
  return problems;
}

/** An emission: one of the look's three levels, scaled within a range (spec D6, common rules). */
export interface Emission {
  level: EmissiveLevel;
  scale: Param;
}
/** `level × scale`, e.g. emit('neon', p(0.55, 0.35, 0.8)). */
export const emit = (level: EmissiveLevel, scale: Param): Emission => Object.freeze({ level, scale });

/** The emissive intensity an Emission stands for: the level's strength times the scale. */
export const emissionOf = (emission: Emission): number => EMISSIVE[emission.level] * emission.scale.value;
