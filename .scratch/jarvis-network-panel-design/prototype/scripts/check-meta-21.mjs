/**
 * Ticket 21's checks, the redesign's own numbered check (spec, "Where the tests go"): what the visual
 * redesign must leave as it was, held against the baseline recorded at the base commit
 * (captures/redesign-21/baseline.json, written by scripts/baseline-21.mjs). Offline, in Playwright,
 * measured facts only, read through the test hook window.metaPanel, never pixels.
 *
 * This file is a RUNNER. The checks themselves are the sections in scripts/check-21/, one file each:
 *
 *   00-coherence.mjs   rev 3  the Absent list and AC-6, per entry (entries not yet ported are expected to fail)
 *   00-inventory.mjs   AC-G1  the registry's identities, less the four spec revision 3 removed and L3.3, plus L9.6 and L9.7 (44)
 *   01-geometry.mjs    AC-G2  the geometry fingerprints, and the second passes spec D1 allows
 *   02-budget.mjs      D16    draw calls on both tiers (at most the v1 baseline), textures and geometries at rest
 *   03-anchors.mjs     AC-1   the map's anchors against captures/redesign-21/anchors.json
 *   33-environment.mjs t33    L0.1, L0.4, L1.3, L3.2, L3.4 as ported (L3.3 removed 2026-12-07) from the direction frame (D8)
 *   34-structure.mjs   t34    structure and tier identity: bands, spokes, the R1 dial, the tier stacks, the tier light, L5.4
 *   35-crystals.mjs    t35    L4.1 crystals (two passes, one master crystal, edges-only bloom), L5.3 in the legend, L4.2 brackets
 *   36-voxel-tools.mjs t36    the voxel tools, statuses and liveness (L5.1, L6.1 to L6.8), AC-7, AC-8
 *   37-needs-notes.mjs t37    needs and free notes: one line object each, the served state, picking, the 1 px floor
 *   38-relations.mjs   t38    relations and targeting: none at rest, beams and arcs on focus and hover, D6 colours, the floors
 *   39-hud.mjs         t39    the HUD (D12): digit chips, ice glass frames, the mono word, the R4 header, the new swatches
 *
 * The runner builds dist/meta.html and the test build that draws every asset for real
 * (dist/meta.approve-test.html, with allIds() of scripts/ids-21.mjs), then imports every
 * scripts/check-21/*.mjs in name order and awaits its default export with ONE context object.
 *
 * ADDING A SECTION. Put one file of your own beside the others, named NN-what.mjs (the number sets
 * the order), and export:
 *
 *   export const title = 'What the section checks';        // optional, printed as the heading
 *   export default async function ({ browser, visit, verdict, d11, lightScene, frame, baseline, ids }) { ... }
 *
 * The context:
 *
 *   browser    the Playwright browser every section shares (launchBrowser of scripts/page.mjs).
 *   lightScene true once the owner approved L9.7 light-scene (layout v3, 2026-12-07): the light page
 *              theme then paints the light scene and the light HUD, which check-meta-22 holds.
 *   d11        (ok, what) => void. A row that holds D11, the same scene and HUD in both page themes:
 *              a verdict while lightScene is false; once L9.7 is approved, a NOTE that does not count,
 *              because the light theme no longer paints the dark colours by design.
 *   visit      async (id, fragment, inspect, options?) => { errors, requests, clean, dirt }
 *              Opens a built page ONLY through openAsset of scripts/page.mjs, so layout mode works
 *              (META_LAYOUT=1440 or 1024: 'meta' is then the newest released Jarvis layout, built
 *              before later tickets, and 'meta.approve-test' the layout's own test build). id is
 *              'meta' (the shipped page), 'meta.approve-test' (every asset real) or an asset id
 *              (its page must be built: node scripts/build.mjs <id>; the runner does not build it).
 *              For the two meta pages it waits until window.metaPanel is ready and at rest; for an
 *              asset page until window.assetPage.ready(). It then waits for a drawn frame, awaits
 *              inspect(page), and closes the page. options: { reducedMotion = 'reduce', scale = 1,
 *              width = 1440, height = 900 }. The result holds the page's console errors and its
 *              non-local requests; clean is true when there were none, dirt is them as one string.
 *   verdict    (ok, what) => void. Prints "  PASS  what" or "  FAIL  what"; a FAIL fails the run.
 *   frame      async (page) => void. Waits for two drawn frames. Under reduced motion, call it after
 *              any state change before reading the scene.
 *   baseline   captures/redesign-21/baseline.json, parsed. Its shape is described in the header of
 *              scripts/baseline-21.mjs: meta, registry, assetPages, metaPage, stability, varies.
 *   ids        allIds(): every registry id the test build treats as approved.
 *
 * A section that throws is one FAIL, and the sections after it still run. The exit code is 1 when
 * any verdict failed.
 *
 * Usage, from the prototype folder:
 *   node scripts/check-meta-21.mjs [--no-build] [--only <prefix>]     --only 01 runs 01-*.mjs alone
 *   META_LAYOUT=1440 node scripts/check-meta-21.mjs                   inside the Jarvis layout
 * It writes dist/meta.approve-test.html, as every check-meta script does: never run two at once.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { isApproved } from './expected.mjs';
import { allIds } from './ids-21.mjs';
import { frame, launchBrowser, LAYOUT_WIDTH, openAsset, prototypeDir } from './page.mjs';

const SECTIONS = path.join(prototypeDir, 'scripts', 'check-21');
const BASELINE = path.join(prototypeDir, 'captures', 'redesign-21', 'baseline.json');
const argv = process.argv.slice(2);
const only = argv.includes('--only') ? (argv[argv.indexOf('--only') + 1] ?? '') : '';

if (!existsSync(BASELINE)) {
  console.error(`check-meta-21: ${path.relative(prototypeDir, BASELINE)} is missing; it is recorded once, at the base commit, by node scripts/baseline-21.mjs --date YYYY-MM-DD`);
  process.exit(1);
}
const baseline = JSON.parse(readFileSync(BASELINE, 'utf8'));
const ids = allIds();
/** L9.7 light-scene approved (layout v3): D11's light-theme rows give way to check-meta-22. */
const lightScene = isApproved('L9.7');
/** @param {boolean} ok @param {string} what */
const d11 = (ok, what) => { if (lightScene) console.log(`  NOTE  ${what} [D11, superseded in the light theme by L9.7 light-scene; check-meta-22 holds it]`); else verdict(ok, what); };
if (!argv.includes('--no-build')) {
  execFileSync(process.execPath, ['scripts/build-meta.mjs'], { cwd: prototypeDir, stdio: 'inherit' });
  execFileSync(process.execPath, ['scripts/build-meta.mjs', '--approve', ids.join(',')], { cwd: prototypeDir, stdio: 'inherit' });
}

let failed = 0;
/** @param {boolean} ok @param {string} what */
function verdict(ok, what) {
  if (!ok) failed += 1;
  console.log(`  ${ok ? 'PASS' : 'FAIL'}  ${what}`);
}
const isMeta = (/** @type {string} */ id) => id === 'meta' || id === 'meta.approve-test';

const browser = await launchBrowser();
/**
 * @param {string} id
 * @param {string} fragment
 * @param {(page: import('playwright').Page) => Promise<void>} inspect
 * @param {{ reducedMotion?: 'reduce' | 'no-preference', scale?: number, width?: number, height?: number }} [options]
 */
async function visit(id, fragment, inspect, { reducedMotion = 'reduce', scale = 1, width = 1440, height = 900 } = {}) {
  const opened = await openAsset(browser, id, { fragment, width, height, scale, reducedMotion });
  try {
    if (isMeta(id)) await opened.page.waitForFunction(() => window.metaPanel?.ready && window.metaPanel.atRest(), null, { timeout: 30_000 });
    else await opened.page.waitForFunction(() => window.assetPage?.ready(), null, { timeout: 30_000 });
    await frame(opened.page);
    await inspect(opened.page);
  } finally {
    await opened.context.close();
  }
  const { errors, requests } = opened;
  return { errors, requests, clean: errors.length === 0 && requests.length === 0, dirt: [...errors, ...requests].join(' | ').slice(0, 300) };
}

try {
  const files = readdirSync(SECTIONS).filter((name) => name.endsWith('.mjs') && name.startsWith(only)).sort();
  console.log(`check-meta-21 against the baseline of ${baseline.meta.date} (base commit ${String(baseline.meta.baseCommit).slice(0, 7)})${LAYOUT_WIDTH ? `, inside the Jarvis layout at ${LAYOUT_WIDTH} px` : ''}`);
  if (files.length === 0) verdict(false, `scripts/check-21/ has no section${only ? ` whose name starts with "${only}"` : ''}`);
  for (const file of files) {
    try {
      const section = await import(pathToFileURL(path.join(SECTIONS, file)).href);
      console.log(`${file.replace(/\.mjs$/, '')}: ${section.title ?? ''}`);
      if (typeof section.default !== 'function') throw new Error('it has no default export to call');
      await section.default({ browser, visit, verdict, d11, lightScene, frame, baseline, ids });
    } catch (error) {
      verdict(false, `section ${file} stopped: ${error instanceof Error ? error.message.split(/\r?\n/)[0] : error}`);
    }
  }
} finally {
  await browser.close();
}
console.log(failed === 0 ? 'all checks pass' : `${failed} check(s) failed`);
if (failed > 0) process.exitCode = 1;
