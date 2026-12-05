/**
 * The redesign-21 performance instrument (spec D18), modelled on check-meta-17 section 6. It starts
 * headless Chromium on the machine's GPU with that section's flags, opens the composed panel at the
 * 808 x 640 region (a 1440 x 900 viewport) in full motion, for tier {high, low} x device pixel ratio
 * {1, 2}, lets it come to rest, waits, and then reads what the page measured of itself through the
 * test hook: window.metaPanel.effects().frames, the frame intervals and each frame's own work over
 * the last 240 frames (count, median and 95th percentile). With them it records the unmasked WebGL
 * renderer string and the canvas's pixel size, and, where the hook has a totals() member, what that
 * answers (the draw calls), in each run and once more at reduced-motion rest.
 *
 * It writes captures/redesign-21/perf-<label>.json with every number. It measures and records; it
 * judges nothing but whether the record is a measurement at all: `valid` is false, with the reason,
 * when the renderer is a software one (SwiftShader, llvmpipe: no GPU to measure on), when the region
 * is not 808 x 640, when the page ran another tier, logged an error or drew stand-ins, or when fewer
 * than 120 intervals were sampled. A number that could not be measured is null and its run says why.
 * `withinBudget` only sets the numbers beside D18's absolute limits, for the reader.
 *
 * Usage, from the prototype folder:
 *   node scripts/perf-21.mjs --label <name> [--file <a built meta or layout html>] [--seconds 6] [--note <text>] [--no-build]
 *
 *   --label     names the record: captures/redesign-21/perf-<label>.json (letters, digits, . _ -).
 *   --file      the page to measure. Without it: dist/meta.approve-test.html, built here with every
 *               registry id that has a version treated as approved (--no-build uses the one in dist/).
 *   --seconds   how long to wait at rest before reading; the page's window is its last 240 frames.
 *   --note      a sentence for the record, e.g. "measured under concurrent load".
 *
 * Frame times are only as quiet as the machine: measure a baseline on an idle machine, and say so in
 * --note when it was not. It builds dist/meta.approve-test.html, so never run it beside a check-meta
 * script or the capture.
 */
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { look } from '../src/look/index.ts';
import { prototypeDir } from './page.mjs';
import {
  approveIds, buildTestMeta, GPU_ARGS, headCommit, launchOnGpu, option, OUT, refuseLayoutMode, rel, sha256, SOFTWARE, sourcesLastChangedAt, TEST_META, uncommittedSources,
} from './redesign-21.mjs';

refuseLayoutMode();

// ---------- the command line ----------
const USAGE = 'usage: node scripts/perf-21.mjs --label <name> [--file <a built meta or layout html>] [--seconds 6] [--note <text>] [--no-build]';
const argv = process.argv.slice(2);
{
  const takesValue = ['--label', '--file', '--seconds', '--note'], known = [...takesValue, '--no-build'];
  const unknown = argv.filter((arg, at) => arg.startsWith('--') && !known.includes(arg) && !takesValue.includes(argv[at - 1]));
  if (unknown.length) throw new Error(`${USAGE}\nunknown option ${unknown.join(', ')}`);
}
const label = option('--label');
if (!label || !/^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(label)) throw new Error(`${USAGE}\n--label is the record's name: letters, digits, dot, underscore and hyphen.`);
const seconds = option('--seconds') === null ? 6 : Number(option('--seconds'));
if (!Number.isFinite(seconds) || seconds <= 0) throw new Error(`${USAGE}\n--seconds takes a number of seconds above 0.`);
const note = option('--note');
const given = option('--file');
if (given === '') throw new Error(USAGE);
const file = given ? path.resolve(given) : path.join(prototypeDir, 'dist', `${TEST_META}.html`);
if (!given && !argv.includes('--no-build')) buildTestMeta();
if (!existsSync(file)) throw new Error(`${given ?? rel(file)} is not there${given ? '' : '; run without --no-build'}.`);

// ---------- what is measured ----------
const VIEWPORT = { width: 1440, height: 900 };
const REGION = '[data-region=centre]';
const REGION_SIZE = [808, 640];
const SCENE_CANVAS = '.galaxy canvas';
const TIERS = /** @type {const} */ (['high', 'low']);
const SCALES = [1, 2];
/** The data state and the theme, named so that a Jarvis layout page (light unless told) is measured as the meta page is. */
const SETUP = 'state=mock&theme=dark';
/** check-meta-17 section 6 asks for at least this many sampled intervals. */
const MIN_INTERVALS = 120;
const sleep = (/** @type {number} */ ms) => new Promise((resolve) => setTimeout(resolve, ms));
const firstLine = (/** @type {unknown} */ error) => String(error instanceof Error ? error.message : error).split('\n')[0];
const insidePrototype = !path.relative(prototypeDir, file).startsWith('..');

/**
 * Opens the page from file:// at a fragment, offline, and waits for its ready signal, as page.mjs's
 * openAsset does for a page it knows by id. A headless browser now and then gives a page no WebGL:
 * the page is then opened again, twice at most.
 * @param {import('playwright').Browser} browser
 * @param {{ fragment: string, dpr: number, reducedMotion: 'reduce' | 'no-preference' }} options
 */
async function open(browser, { fragment, dpr, reducedMotion }) {
  /** @type {string[]} */
  const errors = [];
  /** @type {string[]} */
  const requests = [];
  for (let attempt = 1; ; attempt += 1) {
    const context = await browser.newContext({ viewport: VIEWPORT, deviceScaleFactor: dpr, reducedMotion, offline: true });
    const page = await context.newPage();
    errors.length = 0;
    requests.length = 0;
    page.on('console', (message) => message.type() === 'error' && errors.push(message.text()));
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('request', (request) => {
      const url = request.url();
      if (!url.startsWith('file:') && !url.startsWith('data:') && !url.startsWith('blob:')) requests.push(url);
    });
    const url = new URL(pathToFileURL(file).href);
    url.hash = fragment;
    try {
      await page.goto(url.href);
      await page.waitForSelector('html[data-ready="true"]', { state: 'attached', timeout: 30_000 });
      if (errors.some((message) => /WebGL|Shader Error|context lost/i.test(message))) throw new Error('the canvas did not draw');
      return { page, context, errors, requests };
    } catch (error) {
      await context.close();
      if (attempt >= 3) throw new Error(`the page did not reach its ready signal: ${errors.join(' | ').slice(0, 300) || firstLine(error)}`);
      await sleep(1500 * attempt);
    }
  }
}

/** What the page reports of itself. Runs in the page; `selectors` are the scene's canvas and the region. */
const read = async (/** @type {{ canvas: string, region: string }} */ selectors) => {
  const h = window.metaPanel;
  // the frames first: nothing read after them (totals() may draw a frame of its own) is in the numbers
  const fx = h.effects(), s = h.state();
  const canvas = /** @type {HTMLCanvasElement | null} */ (document.querySelector(selectors.canvas));
  const gl = canvas?.getContext('webgl2');
  const ext = gl?.getExtension('WEBGL_debug_renderer_info');
  const box = document.querySelector(selectors.region)?.getBoundingClientRect();
  /** @type {{ there: boolean, value: unknown, error: string | null }} */
  const totals = { there: typeof h.totals === 'function' || (!!h.totals && typeof h.totals === 'object'), value: null, error: null };
  if (totals.there) {
    // a member to call, as the hook's others are; a plain record is read as it is
    try { totals.value = JSON.parse(JSON.stringify(typeof h.totals === 'function' ? await h.totals() : h.totals)); } catch (error) { totals.error = String(error); }
  }
  return {
    frames: fx?.frames ?? null,
    effects: fx ? {
      tier: fx.tier, source: fx.source, fellBack: fx.fellBack, budgetMs: fx.budgetMs, composer: fx.composer,
      bloom: fx.bloom ? { approved: fx.bloom.approved, on: fx.bloom.on, members: fx.bloom.members?.length ?? null, source: fx.bloom.source } : null,
      grade: fx.grade ? { approved: fx.grade.approved, on: fx.grade.on } : null,
    } : null,
    state: { data: s.state, theme: s.theme, cat: s.cat, focus: s.focusId ?? null, framesDrawn: s.frames ?? null, atRest: h.atRest() },
    standIns: h.assets().filter((/** @type {any} */ a) => a.drawnBy === 'three' && a.mode !== 'real').map((/** @type {any} */ a) => a.code),
    approveOverride: h.approveOverride ?? null,
    renderer: gl ? String(ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER)) : null,
    region: box ? [box.width, box.height] : null,
    canvas: canvas ? [canvas.width, canvas.height] : null,
    devicePixelRatio: window.devicePixelRatio,
    totals,
  };
};

/**
 * The draw calls in a totals() answer. Another ticket adds totals() and its shape is its own, so the
 * number is looked for under the names such a member is likely to give it; the whole answer is
 * recorded beside it either way, and drawCallsFrom says where the number was found.
 */
function drawCallsOf(/** @type {any} */ totals) {
  if (typeof totals === 'number') return { drawCalls: totals, drawCallsFrom: 'totals()' };
  if (!totals || typeof totals !== 'object') return { drawCalls: null, drawCallsFrom: null };
  const holders = [['totals()', totals], ['totals().render', totals.render], ['totals().renderer', totals.renderer], ['totals().info', totals.info], ['totals().info.render', totals.info?.render], ['totals().panel', totals.panel]];
  for (const [from, holder] of holders) {
    if (!holder || typeof holder !== 'object') continue;
    for (const name of ['drawCalls', 'calls', 'draws']) if (typeof holder[name] === 'number') return { drawCalls: holder[name], drawCallsFrom: `${from}.${name}` };
  }
  return { drawCalls: null, drawCallsFrom: null };
}

const hasHook = (/** @type {import('playwright').Page} */ page) => page.evaluate(() => typeof window.metaPanel === 'object' && !!window.metaPanel);
const atRest = (/** @type {import('playwright').Page} */ page) => page.waitForFunction(() => window.metaPanel?.ready && window.metaPanel.atRest(), null, { timeout: 30_000 }).then(() => true, () => false);

/**
 * One run: a tier at a device pixel ratio, in full motion. Returns the record; never throws.
 * @param {import('playwright').Browser} browser @param {'high' | 'low'} tier @param {number} dpr
 */
async function measure(browser, tier, dpr) {
  const fragment = `${SETUP}&tier=${tier}`;
  /** @type {Record<string, any>} */
  const run = { tier, dpr, fragment, viewport: [VIEWPORT.width, VIEWPORT.height], reducedMotion: 'no-preference' };
  const unmeasured = (/** @type {string} */ why) => ({ ...run, measured: false, valid: false, reasons: [why], frames: null, renderer: null, canvas: null, region: null, drawCalls: null });
  let opened;
  try {
    opened = await open(browser, { fragment, dpr, reducedMotion: 'no-preference' });
  } catch (error) {
    return unmeasured(firstLine(error));
  }
  try {
    const { page } = opened;
    if (!await hasHook(page)) return unmeasured('the page has no window.metaPanel hook to read');
    if (!await atRest(page)) return unmeasured('the panel did not come to rest within 30 s');
    const started = Date.now(), drawnBefore = await page.evaluate(() => window.metaPanel.state().frames ?? null);
    await page.waitForTimeout(seconds * 1000);
    const seen = await page.evaluate(read, { canvas: SCENE_CANVAS, region: REGION });
    const waitedMs = Date.now() - started;
    const f = seen.frames;
    // the budget the page holds this tier to; the look's own where the page does not say
    const fromPage = typeof seen.effects?.budgetMs === 'number';
    const budgetMs = fromPage ? seen.effects.budgetMs : look.effects[tier].frameMs;
    const drawnWhileWaiting = typeof seen.state.framesDrawn === 'number' && typeof drawnBefore === 'number' ? seen.state.framesDrawn - drawnBefore : null;
    const reasons = [];
    if (!seen.renderer) reasons.push('the canvas has no WebGL 2 context to name a renderer');
    else if (SOFTWARE.test(seen.renderer)) reasons.push(`a software renderer (${seen.renderer}): no GPU to measure on`);
    if (seen.region?.[0] !== REGION_SIZE[0] || seen.region?.[1] !== REGION_SIZE[1]) reasons.push(`the region is ${seen.region ? seen.region.join(' x ') : 'not on the page'}, not ${REGION_SIZE.join(' x ')}`);
    if (seen.effects?.tier !== tier) reasons.push(`the page ran the ${seen.effects?.tier} tier, not ${tier}${seen.effects?.fellBack ? ' (it fell back)' : ''}`);
    if (seen.state.theme !== 'dark' || seen.state.data !== 'mock') reasons.push(`the page is in the ${seen.state.theme} theme and the ${seen.state.data} data state, not dark and mock`);
    if (!f) reasons.push('effects() reports no frames');
    else if (f.intervals < MIN_INTERVALS) reasons.push(`only ${f.intervals} frame intervals were sampled; at least ${MIN_INTERVALS} are needed`);
    if (seen.standIns.length) reasons.push(`stand-ins are drawn for ${seen.standIns.join(', ')}: not every asset is the real one`);
    if (opened.errors.length || opened.requests.length) reasons.push(`the page logged an error or asked the network: ${[...opened.errors, ...opened.requests].join(' | ').slice(0, 300)}`);
    const within = (/** @type {unknown} */ value, /** @type {number} */ limit) => (typeof value === 'number' ? value <= limit : null);
    return {
      ...run, measured: true, valid: reasons.length === 0, reasons,
      renderer: seen.renderer, region: seen.region, canvas: seen.canvas, devicePixelRatio: seen.devicePixelRatio,
      waitedMs, framesDrawnWhileWaiting: drawnWhileWaiting,
      // every sampled frame was drawn after the panel came to rest when more frames were drawn while waiting than the window holds
      windowIsAllAfterRest: f && drawnWhileWaiting !== null ? drawnWhileWaiting > Math.max(f.intervals, f.work) : null,
      frames: f,
      budgetMs, budgetFrom: fromPage ? 'effects().budgetMs' : 'look.effects[tier].frameMs',
      withinBudget: { intervalP50: within(f?.intervalP50, budgetMs * 1.05), intervalP95: within(f?.intervalP95, budgetMs * 2), workP95: within(f?.workP95, budgetMs) },
      effects: seen.effects, state: seen.state, approveOverride: seen.approveOverride ?? null,
      totals: seen.totals.there ? seen.totals.value : null, ...(seen.totals.error ? { totalsError: seen.totals.error } : {}), ...drawCallsOf(seen.totals.value),
      hasTotals: seen.totals.there,
    };
  } catch (error) {
    return unmeasured(firstLine(error));
  } finally {
    await opened.context.close().catch(() => {});
  }
}

/**
 * The totals at reduced-motion rest (D18 counts the draw calls of the composed panel at rest), for a
 * tier at device pixel ratio 1. Only called when the hook has totals(). Never throws.
 * @param {import('playwright').Browser} browser @param {string} tier
 */
async function restTotals(browser, tier) {
  const fragment = `${SETUP}&tier=${tier}`;
  const run = { tier, dpr: 1, fragment, viewport: [VIEWPORT.width, VIEWPORT.height], reducedMotion: 'reduce' };
  let opened;
  try {
    opened = await open(browser, { fragment, dpr: 1, reducedMotion: 'reduce' });
    if (!await atRest(opened.page)) return { ...run, measured: false, reason: 'the panel did not come to rest within 30 s', totals: null, drawCalls: null };
    // under reduced motion the page draws on demand: two frames on, what it reports is the settled scene
    await opened.page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve(null)))));
    const seen = await opened.page.evaluate(read, { canvas: SCENE_CANVAS, region: REGION });
    return { ...run, measured: !seen.totals.error, ...(seen.totals.error ? { reason: seen.totals.error } : {}), renderer: seen.renderer, canvas: seen.canvas, totals: seen.totals.value, ...drawCallsOf(seen.totals.value) };
  } catch (error) {
    return { ...run, measured: false, reason: firstLine(error), totals: null, drawCalls: null };
  } finally {
    await opened?.context.close().catch(() => {});
  }
}

// ---------- the run ----------
const loadAtStart = os.loadavg();
/** @type {Record<string, any>[]} */
const runs = [];
/** @type {Record<string, any>[] | null} */
let rest = null;
let browserName = null, launchError = null;
const browser = await launchOnGpu().catch((error) => { launchError = firstLine(error); return null; });
if (browser) {
  browserName = `${browser.browserType().name()} ${browser.version()}`;
  try {
    for (const tier of TIERS) for (const dpr of SCALES) {
      const run = await measure(browser, tier, dpr);
      runs.push(run);
      const f = run.frames, show = (/** @type {unknown} */ v) => (typeof v === 'number' ? `${v.toFixed(2)} ms` : 'n/a');
      console.log(run.measured
        ? `${tier} tier, DPR ${dpr}, canvas ${run.canvas?.join(' x ')} px: ${f?.intervals ?? 0} intervals, median ${show(f?.intervalP50)}, 95th ${show(f?.intervalP95)}; work median ${show(f?.workP50)}, 95th ${show(f?.workP95)}`
          + `${run.drawCalls === null ? '' : `; ${run.drawCalls} draw calls`}${run.valid ? '' : `  NOT VALID: ${run.reasons.join('; ')}`}`
        : `${tier} tier, DPR ${dpr}: NOT MEASURED: ${run.reasons.join('; ')}`);
    }
    if (runs.some((run) => run.hasTotals)) {
      rest = [];
      for (const tier of TIERS) rest.push(await restTotals(browser, tier));
      for (const each of rest) console.log(`${each.tier} tier at reduced-motion rest: ${each.drawCalls ?? 'no'} draw calls${each.measured ? '' : `  NOT MEASURED: ${each.reason}`}`);
    }
  } finally {
    await browser.close().catch(() => {});
  }
}

const gpus = [...new Set(runs.map((run) => run.renderer).filter(Boolean))];
const reasons = launchError ? [`Chromium did not start on the GPU: ${launchError}`] : [...new Set(runs.flatMap((run) => run.reasons.map((/** @type {string} */ why) => (runs.every((each) => each.reasons.includes(why)) ? why : `${run.tier} tier, DPR ${run.dpr}: ${why}`))))];
const hasTotals = runs.some((run) => run.hasTotals);
// what the page itself treats as approved (the test build's override): the same page in every run, so said once
const approveOverride = runs.find((run) => run.measured)?.approveOverride ?? null;
for (const run of runs) { delete run.hasTotals; delete run.approveOverride; }
const frameMs = look.effects.high.frameMs;
const record = {
  instrument: 'scripts/perf-21.mjs: spec D18, modelled on check-meta-17 section 6. The frame numbers are the page\'s own, read through window.metaPanel.effects().frames.',
  label,
  note: note || null,
  valid: !launchError && runs.length > 0 && runs.every((run) => run.valid),
  reason: reasons.length ? reasons.join(' | ') : null,
  measured: new Date().toISOString(),
  commit: headCommit(),
  sourcesLastChangedAt: sourcesLastChangedAt(),
  uncommittedSources: uncommittedSources(),
  page: insidePrototype ? rel(file) : path.basename(file),
  ...(insidePrototype ? {} : { pageIsOutsideThePrototype: true }),
  pageSha256: sha256(file),
  build: given ? 'the file given with --file, as it is' : `the test-only build: every registry id with a version is treated as approved (${approveIds().length} ids)`,
  approveOverride,
  gpu: gpus.length ? gpus.join(' | ') : null,
  launch: { browser: browserName, headless: true, args: GPU_ARGS },
  host: { platform: `${os.platform()} ${os.release()}`, cpus: os.cpus().length, cpu: os.cpus()[0]?.model ?? null, memoryGb: Math.round(os.totalmem() / 2 ** 30), loadAverageAtStart: loadAtStart, loadAverageAtEnd: os.loadavg() },
  secondsWaitedAtRest: seconds,
  budget: {
    frameMs, intervalP50Max: frameMs * 1.05, intervalP95Max: frameMs * 2, workP95Max: frameMs, minIntervals: MIN_INTERVALS,
    from: 'look.effects.high.frameMs, held as spec D18 and check-meta-17 section 6 hold it (each run carries the budget its own page reports); D18 also holds a later p95 to this baseline\'s plus 10 %, which only a second record can show',
  },
  fields: {
    frames: 'effects().frames: the page\'s last 240 frame intervals (ms between drawn frames) and each frame\'s own work (ms), as counts, medians (P50) and 95th percentiles (P95)',
    withinBudget: 'the numbers beside the run\'s budgetMs (median within 1.05 of it, 95th within two, the frame\'s own work 95th within one), for the reader; null where a number is missing. Not part of valid',
    valid: 'whether the run is a measurement on a GPU at the 808 x 640 region; reasons says why not',
    windowIsAllAfterRest: 'true when the page drew more frames during the wait than its window holds, so no sampled frame is from the load reveal',
    canvas: 'the scene canvas\'s size in device pixels', renderer: 'the unmasked WebGL renderer string of the scene\'s canvas',
    drawCalls: 'read from totals() where the hook has it (drawCallsFrom names the member); null otherwise (totalsNote says which)',
    rest: 'totals() at reduced-motion rest, device pixel ratio 1, per tier: D18 counts the composed panel\'s draw calls at rest',
    approveOverride: 'window.metaPanel.approveOverride: the ids the measured page treats as approved whatever the registry says (empty on a shipped page)',
    host: 'loadAverageAtStart and loadAverageAtEnd are the machine\'s 1, 5 and 15 minute load averages: how busy it was with other work',
  },
  runs,
  rest,
  totalsNote: !runs.some((run) => run.measured) ? 'no run was measured, so the hook was not read'
    : !hasTotals ? 'window.metaPanel.totals is not in this build: no draw calls were read'
      : runs.some((run) => run.totalsError) ? 'totals() is there but failed when it was read: the runs\' totalsError says how, and drawCalls is null there'
        : runs.some((run) => run.measured && run.drawCalls === null) ? 'totals() is there but no number named drawCalls, calls or draws was found in it: its whole answer is under totals, and drawCalls is null'
          : 'read from window.metaPanel.totals()',
};

mkdirSync(OUT, { recursive: true });
const out = path.join(OUT, `perf-${label}.json`);
writeFileSync(out, `${JSON.stringify(record, null, 2)}\n`);
console.log(`${rel(out)}: ${record.valid ? 'a valid measurement' : `NOT a valid measurement: ${record.reason}`}${record.gpu ? `, on ${record.gpu}` : ''}${note ? ` (${note})` : ''}`);
if (!record.valid) process.exitCode = 1;
