/**
 * Every registry id that has a version: the built 3D assets, the L9 effects and the DOM overlays,
 * read from the registry, in its order. It is the list for the test-only build that draws every
 * asset for real whatever its approval (redesign spec D15):
 *
 *   node scripts/build-meta.mjs --approve "$(node scripts/ids-21.mjs)"
 *
 * Usage, from the prototype folder: node scripts/ids-21.mjs    prints the ids, comma-separated
 * In a script: import { allIds } from './ids-21.mjs'
 */
import { pathToFileURL } from 'node:url';
import { REGISTRY } from '../src/registry.ts';

/**
 * Left out: L9.7 light-scene (the owner's request of 2026-12-07). It is a mode, not an asset: it turns the
 * light page theme's scene and HUD light, where check-meta-21 holds the redesign's dark scene in both page
 * themes (D11). check-meta-22 builds with it and checks the light scene on its own.
 */
export const MODES = ['l9-light-scene'];

/** @returns {string[]} */
export function allIds() {
  return REGISTRY.filter((record) => record.version !== null && !MODES.includes(record.id)).map((record) => record.id);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) console.log(allIds().join(','));
