/**
 * Captures the redesign baseline (ticket 19): the map as built, before the Obsidian Obelisk work.
 *
 * It opens a copy of the built framework-map.html. The copy differs in one statement: the object
 * the screenshot script reads, `window.frameworkMap`, also holds the stage, so this script can ask
 * where each plate, cell and mark is drawn. Nothing the map draws depends on that object.
 *
 * For each view and viewport it waits for the "ready" signal and for motion to end, saves a
 * screenshot beside this file, and writes the measured boxes to baseline.json.
 *
 * Usage, from the repository root: node .scratch/framework-map/design-loop/baseline/capture-baseline.mjs [folder]
 *
 * With a folder named, the screenshots and the record go there and the baseline is left as it is: a
 * later ticket captures the same views to compare with it.
 */
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const here = process.argv[2] ? path.resolve(process.argv[2]) : scriptDir;
mkdirSync(here, { recursive: true });
const repositoryRoot = path.resolve(scriptDir, '../../../..');
const inRepository = (/** @type {string} */ name) => path.join(repositoryRoot, name);
const { launchBrowser } = await import(pathToFileURL(inRepository('framework-map/scripts/launch-browser.mjs')).href);

const READY_SELECTOR = 'html[data-ready="true"]';
const REST_TIMEOUT_MS = 10_000;

/** The views, by the name of the screenshot state each comes from (framework-map/scripts/screenshot-states.mjs). */
const VIEWS = [
  { name: 'stack-at-rest', state: 'stack-at-rest', fragment: '', cluster: null },
  // The "one-tier" state names T3. The redesign's focused-tier frame is T6, so the tier differs and the state is the same.
  { name: 'one-tier-T6', state: 'one-tier', fragment: 'tier=T6', cluster: null },
  // 7A is the compact cluster, 1A the dense one: the fewest and the most tools among the named cluster states.
  { name: 'compact-cluster-7A', state: 'bar-small-cluster', fragment: 'cluster=7A', cluster: '7A' },
  { name: 'dense-cluster-1A', state: 'one-cluster', fragment: 'cluster=1A', cluster: '1A' },
];
/** The sizes of the redesign's Figma frames. The phone is opened as the screenshot script opens one. */
const VIEWPORTS = [
  { width: 1920, height: 1080, touch: false },
  { width: 1600, height: 1000, touch: false },
  { width: 390, height: 844, touch: true },
];

const git = (/** @type {string[]} */ ...args) => execFileSync('git', args, { cwd: repositoryRoot, encoding: 'utf8' }).trim();

// The copy of the built file, with the stage added to the object the scripts read.
const builtPath = inRepository('framework-map.html');
const built = readFileSync(builtPath, 'utf8');
const HOOK = /window\.frameworkMap=\{labels:\(\)=>(\w+)\.rects\(\),selection:\(\)=>(\w+)\.selectionRect\(\),/g;
const hooks = [...built.matchAll(HOOK)];
if (hooks.length !== 1) throw new Error(`Expected the built file to set window.frameworkMap from the stage once; found ${hooks.length}.`);
const patched = built.replace(HOOK, (whole, _labels, stage) => `${whole}stage:${stage},`);
const workDir = mkdtempSync(path.join(tmpdir(), 'framework-map-baseline-'));
const patchedPath = path.join(workDir, 'framework-map.html');
writeFileSync(patchedPath, patched);
const patchedUrl = pathToFileURL(patchedPath).href;

/**
 * Run in the page: where the plates, the cells and one cluster's marks are drawn, in pixels of the window.
 * A plate or a cell is given as the four corners of its top face, round it, and the box that holds them.
 * @param {string | null} cluster The cluster whose marks are measured, or null for none.
 */
function measure(cluster) {
  // @ts-expect-error The stage is on the object in the patched copy only.
  const stage = window.frameworkMap.stage;
  const point = stage.camera.position.clone();
  const round = (/** @type {number} */ value) => Math.round(value * 10) / 10;
  const at = (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ z) => {
    const drawn = stage.toPicture(point.set(x, y, z));
    return [round(drawn.x + stage.origin.x), round(drawn.y + stage.origin.y)];
  };
  const face = (/** @type {{ x: number, y: number, z: number, width: number, depth: number }} */ flat) => {
    const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([alongX, alongZ]) =>
      at(flat.x + (alongX * flat.width) / 2, flat.y, flat.z + (alongZ * flat.depth) / 2),
    );
    const xs = corners.map((corner) => corner[0]);
    const ys = corners.map((corner) => corner[1]);
    return { corners, box: { left: Math.min(...xs), top: Math.min(...ys), right: Math.max(...xs), bottom: Math.max(...ys) } };
  };
  const { plates, cells, marks } = stage.stack;
  const camera = stage.camera;
  return {
    camera: {
      position: camera.position.toArray().map(round),
      quaternion: camera.quaternion.toArray().map((/** @type {number} */ value) => Math.round(value * 1e5) / 1e5),
      fov: camera.fov,
    },
    plates: plates.map((/** @type {any} */ plate) => ({ tier: plate.tier, ...face(plate) })),
    cells: cells.map((/** @type {any} */ cell) => ({ cluster: cell.cluster, tier: cell.tier, ...face(cell) })),
    marks: marks
      .filter((/** @type {any} */ mark) => mark.cluster === cluster)
      .map((/** @type {any} */ mark) => ({ tool: mark.tool, centre: at(mark.x, mark.y, mark.z) })),
    stamp: document.querySelector('.build-stamp-id')?.textContent ?? null,
    layout: document.documentElement.dataset.layout ?? null,
    toolsDrawn: marks.length,
  };
}

const graphPath = inRepository('tool-discovery/tool-framework.graph.json');
const graphText = readFileSync(graphPath);
const graph = JSON.parse(graphText.toString('utf8'));

const browser = await launchBrowser();
/** @type {any[]} */
const captures = [];
let consoleErrors = 0;
let buildStamp = null;
try {
  for (const view of VIEWS) {
    for (const { width, height, touch } of VIEWPORTS) {
      const label = `${view.name}-${width}x${height}`;
      const context = await browser.newContext({
        viewport: { width, height },
        deviceScaleFactor: touch ? 2 : 1,
        hasTouch: touch,
        isMobile: touch,
        reducedMotion: 'no-preference',
      });
      const page = await context.newPage();
      page.on('console', (message) => {
        if (message.type() !== 'error') return;
        consoleErrors += 1;
        console.error(`  ! ${label}: console error: ${message.text()}`);
      });
      page.on('pageerror', (error) => {
        consoleErrors += 1;
        console.error(`  ! ${label}: uncaught error: ${error.message}`);
      });
      const url = new URL(patchedUrl);
      url.hash = view.fragment;
      await page.goto(url.href);
      await page.waitForSelector(READY_SELECTOR, { state: 'attached', timeout: 15_000 });
      await page.waitForFunction(() => window.frameworkMap?.isMoving() === false, null, { timeout: REST_TIMEOUT_MS });
      const image = `baseline-${label}.png`;
      await page.screenshot({ path: path.join(here, image) });
      const { stamp, layout, toolsDrawn, ...measured } = await page.evaluate(measure, view.cluster);
      buildStamp ??= stamp;
      if (toolsDrawn !== graph.meta.counts.tools) {
        throw new Error(`The built file draws ${toolsDrawn} tools and the graph holds ${graph.meta.counts.tools}: build the map again first.`);
      }
      captures.push({
        view: view.name,
        screenshotState: view.state,
        fragment: view.fragment,
        viewport: `${width}x${height}`,
        touch,
        deviceScaleFactor: touch ? 2 : 1,
        pageLayout: layout,
        image,
        ...measured,
      });
      console.log(`saved ${image}`);
      await context.close();
    }
  }
} finally {
  await browser.close();
  rmSync(workDir, { recursive: true, force: true });
}

const record = {
  feature: 'obsidian-obelisk',
  pass: 0,
  purpose: 'The map as built, before the redesign. Later passes compare their captures and measured boxes with these.',
  inputs: {
    commit: git('rev-parse', '--short', 'HEAD'),
    builtFile: {
      path: 'framework-map.html',
      sha256: createHash('sha256').update(built).digest('hex'),
      buildId: buildStamp,
      buildIdNote: 'A "+" after the commit says the map\'s sources or data held changes that commit lacked when the file was built. The file and those changes were committed together in lastCommit.',
      toolsDrawn: graph.meta.counts.tools,
      lastCommit: git('log', '-1', '--format=%h', '--', 'framework-map.html'),
    },
    graph: {
      path: 'tool-discovery/tool-framework.graph.json',
      sha256: createHash('sha256').update(graphText).digest('hex'),
      generated: graph.meta.generated,
      counts: graph.meta.counts,
      lastCommit: git('log', '-1', '--format=%h', '--', 'tool-discovery/tool-framework.graph.json'),
    },
    figmaFileKey: '',
    sceneSpec: '',
  },
  method: {
    script: '.scratch/framework-map/design-loop/baseline/capture-baseline.mjs',
    browser: `${browser.browserType().name()} ${browser.version()}`,
    wait: 'html[data-ready="true"], then window.frameworkMap.isMoving() === false',
    reducedMotion: 'no-preference',
    measuredFrom: 'A copy of the built file in which window.frameworkMap also holds the stage. The copy is deleted after the run.',
    units: 'CSS pixels of the window, from its top left corner. Corners go round the top face: back left, back right, front right, front left in the scene.',
    compare: 'By eye and by these boxes. Headless 3D rendering differs between runs, so pixel differences are not evidence (docs/agents/design-loop.md).',
  },
  checks: { consoleErrors },
  captures,
};
writeFileSync(path.join(here, 'baseline.json'), `${JSON.stringify(record)}\n`);
console.log(`\n${captures.length} capture(s), ${consoleErrors} console error(s). Record: baseline.json`);
if (consoleErrors > 0) process.exit(1);
