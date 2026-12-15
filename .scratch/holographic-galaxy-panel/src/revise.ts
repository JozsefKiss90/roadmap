/**
 * A revised asset look: today's look (frozen) with some params replaced, frozen again. Only params
 * that exist today may be replaced, so every mock-up value is a change to an existing look param;
 * revise() throws on a path today's look does not have.
 */
import { frozen, isParam, isTuned } from '@proto/look/param.ts';

type Tree = { [key: string]: unknown };

function merge(today: unknown, patch: unknown, path: string): unknown {
  if (isParam(patch) || isTuned(patch)) {
    if (!isParam(today) && !isTuned(today)) throw new Error(`revise: ${path} is not a param of today's look`);
    return patch;
  }
  if (typeof patch !== 'object' || patch === null || typeof today !== 'object' || today === null) throw new Error(`revise: ${path} does not match today's look`);
  const out: Tree = { ...(today as Tree) };
  for (const [key, value] of Object.entries(patch as Tree)) {
    if (!(key in out)) throw new Error(`revise: ${path}.${key} is not in today's look`);
    out[key] = merge(out[key], value, `${path}.${key}`);
  }
  return out;
}

export function revise<T extends { params: object }>(today: T, params: unknown): T {
  return frozen({ ...today, params: merge(today.params, params, 'params') }) as T;
}
