/**
 * The visual evaluation protocol's captures (the spec's "Visual evaluation protocol"; step 1 of D17
 * takes the before side), for human judging only, never for assertions. Both sides are drawn by the
 * same path: the same cameras, viewports, data state (state=mock), seed and reduced-motion rest, and
 * the same kind of build, the test-only one that treats every registry id with a version as approved.
 * "before" at the baseline commit and "after" at a later one then differ only by what the sources draw.
 *
 * Writes captures/redesign-21/<side>/:
 *
 *   panel/   the meta page's .region (808 x 640) at a 1440 x 900 viewport, for theme {dark, light} x
 *            tier {high, low} x state {rest, focus-tool, focus-need, focus-cluster, focus-tier-legend,
 *            hover-gem, hover-star, hide}: <theme>--<tier>--<state>.png at DPR 1, and the same name
 *            with @2x at DPR 2 for dark--high (each of those states) and for light--high--rest. A
 *            hover state moves the real pointer onto the element and fails unless the hook reports
 *            that hover. One state more, at DPR 1 only: focus-tool-linked, a tool that has relations,
 *            because focus-tool's tool (autoresearch) has none in the mock dataset and so no beams.
 *   rep/     representative asset-page shots, <asset-id>--<state>--<view>--<W>x<H>.png, each at
 *            720 x 720 DPR 2 (@2x) and at 1440 x 900 DPR 1: every built asset's first state in its
 *            first view, l4-cluster-cartouche lit and unlit in each of its views, and every l6-* asset's
 *            first state in each of its views. An asset that draws nothing at reduced-motion rest
 *            (FULL_MOTION) is taken in full motion, and its record says so.
 *   assets/  (before only) a copy of the committed captures/<asset-id>/ folders of the built assets:
 *            the approved v1 asset-level captures. Their after side is captures/<asset-id>/ itself,
 *            which is recaptured in place with npm run capture.
 *   form/    (before only) a copy of captures/form-alone/ and captures/form-alone-12/, the greyscale
 *            "form alone" shots, the same way.
 *   manifest.json   for every file: its page, fragment, viewport, DPR, the commit and the WebGL
 *            renderer string, and what the test hook reported when the shot was taken.
 *
 * A shot fails the run and is not saved when the page logs a console error or asks the network for
 * anything, when a hover did not take, when the page is not in the state the shot's name says, or (on
 * the after side) when its setup or camera is not the before side's.
 *
 * Usage, from the prototype folder:
 *   node scripts/capture-redesign-21.mjs --side before|after [--only panel,rep,assets,form] [--no-build] [--resume] [--force]
 *
 *   --only      the levels to take; the default is all four for before, and panel and rep for after.
 *               The manifest keeps the records of the levels a run leaves alone.
 *   --no-build  use the pages already in dist/ (the test-only meta build and the asset pages).
 *   --resume    take only what is missing: a picture stays when it is on disk as its manifest record
 *               describes it and that record is of this very shot (the same built page by checksum,
 *               fragment, viewport, DPR and setup). For a run that was stopped part way.
 *   --force     before only: overwrite the before side although the built pages, or the committed
 *               captures, are no longer the ones it was taken from.
 *
 * It builds dist/meta.approve-test.html itself, so never run it beside a check-meta script.
 */
import { execFileSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { builtAssets } from '../src/registry.ts';
import { builtPathOf, launchBrowser, openAsset, prototypeDir, settle } from './page.mjs';
import {
  approveIds, buildTestMeta, git, headCommit, option, OUT, pngSize, refuseLayoutMode, registryNow, rel, rendererOf, sha256, sourcesLastChangedAt, TEST_META, uncommittedSources,
} from './redesign-21.mjs';

refuseLayoutMode();

// ---------- the command line ----------
const USAGE = 'usage: node scripts/capture-redesign-21.mjs --side before|after [--only panel,rep,assets,form] [--no-build] [--resume] [--force]';
const LEVELS = ['panel', 'rep', 'assets', 'form'];
const COPIED = ['assets', 'form'];
const argv = process.argv.slice(2);
{
  const known = ['--side', '--only', '--no-build', '--resume', '--force'];
  const unknown = argv.filter((arg) => arg.startsWith('--') && !known.includes(arg));
  if (unknown.length) throw new Error(`${USAGE}\nunknown option ${unknown.join(', ')}`);
}
const side = option('--side');
if (side !== 'before' && side !== 'after') throw new Error(USAGE);
const only = option('--only');
const levels = only === null ? (side === 'before' ? LEVELS : ['panel', 'rep']) : only.split(',').map((name) => name.trim()).filter(Boolean);
{
  const unknown = levels.filter((name) => !LEVELS.includes(name));
  if (unknown.length || !levels.length) throw new Error(`--only takes ${LEVELS.join(', ')}; got "${only}"`);
  const copied = levels.filter((name) => COPIED.includes(name));
  if (side === 'after' && copied.length) throw new Error(`${copied.join(' and ')} have no after folder here: the after side of those levels is captures/<asset-id>/ and captures/form-alone*/, recaptured in place.`);
}
const resume = argv.includes('--resume');
const force = argv.includes('--force');
if (force && side !== 'before') throw new Error('--force only applies to --side before');
const sideDir = path.join(OUT, side);
const manifestPath = path.join(sideDir, 'manifest.json');
const readManifest = (/** @type {string} */ file) => (existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : null);
const existing = readManifest(manifestPath);
/** This side's record of each file as the last run left it: what --resume keeps. @type {Map<string, any>} */
const earlier = new Map((existing?.files ?? []).map((/** @type {any} */ record) => [record.file, record]));
const before = side === 'after' ? readManifest(path.join(OUT, 'before', 'manifest.json')) : null;
/** The before side's record of each file, for an after shot to be held to. @type {Map<string, any>} */
const reference = new Map((before?.files ?? []).map((/** @type {any} */ record) => [record.file, record]));

// ---------- what both sides share ----------
const PANEL_VIEWPORT = { width: 1440, height: 900 };
const REGION = '.region';
const REGION_SIZE = [808, 640];
const SCENE_CANVAS = '.galaxy canvas';
/**
 * The test build's banner (a line of text above the region, not part of the panel) has a fractional
 * height, which leaves the region at a fractional y: a picture cut to the region then takes in a row
 * of the page above it (808 x 641). With the banner hidden the region sits on whole pixels, and the
 * picture is the region exactly. Each panel shot checks that it does.
 */
const NO_BANNER = '.test-build { display: none !important; }';
const THEMES = ['dark', 'light'];
const TIERS = ['high', 'low'];
/** The asset-page sizes: the panel-sized square at DPR 2 and a desktop window at DPR 1. */
const REP_SIZES = [{ width: 720, height: 720, dpr: 2 }, { width: 1440, height: 900, dpr: 1 }];
/** Assets that draw nothing at reduced-motion rest, so a shot at rest would show an empty stage: taken in full motion. */
const FULL_MOTION = new Map([['l0-shooting-star', 'the streak is off under reduced motion; full motion, so where it is along its flight differs from shot to shot']]);

const mock = JSON.parse(readFileSync(path.join(prototypeDir, 'src', 'data', 'mock.json'), 'utf8'));
const implemented = Object.entries(mock.mock.status).filter(([, status]) => status === 'implemented').map(([id]) => id);

/**
 * What the panel states focus and hover, the same ids on both sides: the after side takes the before
 * side's from its manifest. The need is the one the most implemented tools serve (so it has serve
 * arcs); the linked tool is the implemented tool with the most relations (so it has beams); the star
 * is found on the page (survey). Ties go to the id that sorts first.
 */
function dataTargets() {
  /** @type {Record<string, number>} */
  const arcs = {}, relations = {};
  for (const edge of mock.edges) {
    if (edge.k === 'serves' && implemented.includes(edge.s)) arcs[edge.t] = (arcs[edge.t] ?? 0) + 1;
    for (const end of [edge.s, edge.t]) if (implemented.includes(end)) relations[end] = (relations[end] ?? 0) + 1;
  }
  const most = (/** @type {Record<string, number>} */ count) => Object.keys(count).sort((a, b) => count[b] - count[a] || a.localeCompare(b))[0];
  const focusNeed = most(arcs), focusToolLinked = most(relations);
  if (!focusNeed) throw new Error('the mock dataset has no need that an implemented tool serves');
  if (!focusToolLinked) throw new Error('the mock dataset has no implemented tool with a relation');
  return { focusTool: 'tool:autoresearch', focusToolLinked, focusNeed, gem: '7C', focusTier: 'T3', hoverStar: /** @type {string | null} */ (null), from: 'computed' };
}

const atRest = (/** @type {import('playwright').Page} */ page) => page.waitForFunction(() => window.metaPanel?.ready && window.metaPanel.atRest(), null, { timeout: 30_000 });

/** At rest, with no CSS transition or entrance still running, and two frames drawn since: what a screenshot then shows is settled. */
async function drawn(/** @type {import('playwright').Page} */ page) {
  await atRest(page);
  await page.evaluate(async () => {
    await document.fonts.ready;
    const finite = document.getAnimations().filter((a) => a.playState === 'running' && Number.isFinite(Number(a.effect?.getComputedTiming().endTime)));
    await Promise.race([Promise.allSettled(finite.map((a) => a.finished)), new Promise((resolve) => setTimeout(resolve, 3000))]);
  });
  await settle(page);
}

/**
 * Looks at the composed panel at rest once: which implemented star the hover-star shots point at, and
 * whether every target is there to focus or hover. The star is the implemented tool lowest on the
 * canvas (nearest the camera, so drawn largest) among those the pointer can reach: the canvas is the
 * top element at the star's screen position, and a pick there answers with the star itself.
 * @param {import('playwright').Browser} browser
 * @param {ReturnType<typeof dataTargets>} targets
 */
async function survey(browser, targets) {
  const opened = await openAsset(browser, TEST_META, { fragment: 'state=mock&theme=dark&tier=high', ...PANEL_VIEWPORT, reducedMotion: 'reduce' });
  try {
    await opened.page.addStyleTag({ content: NO_BANNER });
    await drawn(opened.page);
    const seen = await opened.page.evaluate(({ stars, canvasSelector, gem, star, focused }) => {
      const h = window.metaPanel, canvas = document.querySelector(canvasSelector);
      const reach = (/** @type {string} */ id) => {
        const at = h.screenOf(id);
        if (!at) return null;
        return { id, y: at.canvasY, reachable: document.elementFromPoint(at.x, at.y) === canvas && h.pickAt(at.canvasX, at.canvasY) === id };
      };
      const reachable = stars.map(reach).filter((each) => each?.reachable).sort((a, b) => b.y - a.y || a.id.localeCompare(b.id));
      return {
        hoverStar: reachable[0]?.id ?? null,
        lit: h.lit('L4.1'),
        gem: reach(gem),
        star: star ? reach(star) : null,
        notPlaced: focused.filter((/** @type {string} */ id) => !h.screenOf(id)),
      };
    }, { stars: implemented, canvasSelector: SCENE_CANVAS, gem: targets.gem, star: targets.hoverStar, focused: [targets.focusTool, targets.focusToolLinked, targets.focusNeed, targets.gem, targets.focusTier] });
    if (opened.errors.length || opened.requests.length) throw new Error([...opened.errors, ...opened.requests].join(' | ').slice(0, 300));
    const hoverStar = targets.hoverStar ?? seen.hoverStar;
    if (!hoverStar) throw new Error('no implemented star can be hovered: none is under the pointer on the canvas and picks as itself');
    if (!implemented.includes(hoverStar)) throw new Error(`the hover star ${hoverStar} is not an implemented tool in the mock dataset`);
    if (targets.hoverStar && !seen.star?.reachable) throw new Error(`the hover star ${targets.hoverStar} (${targets.from}) cannot be hovered here: it is covered, or a pick at its place answers with another element`);
    if (!seen.lit.includes(targets.gem)) throw new Error(`cluster ${targets.gem} is not a lit gem here (lit: ${seen.lit.join(', ')})`);
    if (!seen.gem?.reachable) throw new Error(`the gem ${targets.gem} cannot be hovered: it is covered, or a pick at its place answers with another element`);
    if (seen.notPlaced.length) throw new Error(`the panel does not place ${seen.notPlaced.join(', ')}`);
    return { ...targets, hoverStar };
  } finally {
    await opened.context.close();
  }
}

/**
 * The panel's states: the fragment each adds, and what the hook must then report. `oneScale` is the
 * state the protocol's list does not name: taken at DPR 1 only.
 * @param {ReturnType<typeof dataTargets>} t
 * @returns {{ name: string, fragment?: string, focus?: string, legend?: 'on', cat?: 'hide', hover?: string, oneScale?: true }[]}
 */
const panelStates = (t) => [
  { name: 'rest' },
  { name: 'focus-tool', fragment: `focus=${t.focusTool}`, focus: t.focusTool },
  { name: 'focus-tool-linked', fragment: `focus=${t.focusToolLinked}`, focus: t.focusToolLinked, oneScale: true },
  { name: 'focus-need', fragment: `focus=${t.focusNeed}`, focus: t.focusNeed },
  { name: 'focus-cluster', fragment: `focus=${t.gem}`, focus: t.gem },
  { name: 'focus-tier-legend', fragment: `focus=${t.focusTier}&legend=on`, focus: t.focusTier, legend: 'on' },
  { name: 'hover-gem', hover: t.gem },
  { name: 'hover-star', hover: /** @type {string} */ (t.hoverStar) },
  { name: 'hide', fragment: 'cat=hide', cat: 'hide' },
];

/** What the hook and the page report of the composed panel now. Runs in the page. */
const readPanel = () => {
  const h = window.metaPanel, s = h.state(), fx = h.effects(), boxes = h.boxes();
  const canvas = document.querySelector('.galaxy canvas');
  // an L8 overlay's own report: the id it is drawn round, or null when it draws nothing
  const drawnRound = (/** @type {string} */ code) => { const p = h.probe(code); return p && typeof p === 'object' ? (p.visible ? (p.id ?? null) : null) : undefined; };
  const round = (/** @type {number} */ v) => Math.round(v * 1e4) / 1e4;
  return {
    setup: { theme: document.documentElement.dataset.theme, tier: fx?.tier ?? null, data: s.state, cat: s.cat, legend: s.legend, focus: s.focusId ?? null, hover: s.hover ?? null },
    camera: s.camera ? { distance: round(s.camera.distance), polar: round(s.camera.polar), azimuth: round(s.camera.azimuth), target: s.camera.target.map(round), fov: round(s.camera.fov) } : null,
    shows: { hoverCard: boxes.hover.shown, legend: boxes.legend.shown, reticle: drawnRound('L8.1'), focusHalo: drawnRound('L8.2'), composer: !!fx?.composer },
    standIns: h.assets().filter((a) => a.drawnBy === 'three' && a.mode !== 'real').map((a) => a.code),
    atRest: h.atRest(),
    region: boxes.panel ? [boxes.panel.x, boxes.panel.y, boxes.panel.w, boxes.panel.h] : null,
    canvas: canvas ? [canvas.width, canvas.height] : null,
  };
};

/** Moves the real pointer onto an element's place on the page and waits for the frame drawn with that hover. Throws if the hover does not take. */
async function hover(/** @type {import('playwright').Page} */ page, /** @type {string} */ id) {
  const at = await page.evaluate((target) => window.metaPanel.screenOf(target), id);
  if (!at) throw new Error(`the hover did not take: the panel does not place ${id}`);
  const frames = await page.evaluate(() => window.metaPanel.state().frames);
  await page.mouse.move(at.x, at.y);
  const took = await page.waitForFunction(([target, drawnBefore]) => { const s = window.metaPanel.state(); return s.hover === target && s.frames > drawnBefore; }, [id, frames], { timeout: 10_000 }).then(() => true, () => false);
  if (!took) {
    const now = await page.evaluate(() => { const s = window.metaPanel.state(); return { hover: s.hover, tierHover: s.tierHover }; });
    throw new Error(`the hover did not take: the pointer is at ${at.x.toFixed(1)}, ${at.y.toFixed(1)} for ${id}, and state().hover is ${JSON.stringify(now.hover)} (tier hover ${JSON.stringify(now.tierHover)})`);
  }
  return [Math.round(at.x * 10) / 10, Math.round(at.y * 10) / 10];
}

// ---------- the run ----------
/** @type {any[]} */
const records = [];
/** @type {string[]} */
const failed = [];
/** Shots left untaken because the browser went away. @type {string[]} */
const notTaken = [];
/** @type {Record<string, { sha256: string }>} */
const pages = {};
const commit = headCommit();
const renderers = new Set();
/** @type {import('playwright').Browser | null} */
let browser = null;
/** Why the run stopped taking shots, once the browser is gone. @type {string | null} */
let halted = null;
let compared = 0, taken = 0, kept = 0;

const pageOf = (/** @type {string} */ id) => {
  const page = rel(builtPathOf(id));
  pages[page] ??= { sha256: sha256(builtPathOf(id)) };
  return { page, pageSha256: pages[page].sha256 };
};

/** What of an after shot's setup is not the before side's: empty when it is the same shot. */
function setupDiffers(/** @type {any} */ was, /** @type {any} */ now) {
  const out = [];
  for (const key of ['page', 'fragment', 'viewport', 'dpr', 'clip', 'reducedMotion', 'setup']) {
    if (JSON.stringify(was[key] ?? null) !== JSON.stringify(now[key] ?? null)) out.push(`${key} ${JSON.stringify(now[key] ?? null)}, before ${JSON.stringify(was[key] ?? null)}`);
  }
  const flat = (/** @type {any} */ camera) => (camera ? Object.values(camera).flat().map(Number) : []);
  const a = flat(was.camera), b = flat(now.camera);
  if (a.length !== b.length || a.some((v, i) => Math.abs(v - b[i]) > 1e-3)) out.push(`camera ${JSON.stringify(now.camera)}, before ${JSON.stringify(was.camera)}`);
  return out;
}

/**
 * The earlier run's record of a shot, if its picture can stand for the shot planned now: the record is
 * of the same built page (by checksum), fragment, viewport, DPR, clip, motion and setup, the picture
 * is on disk with the size the record gives it, and (after side) it is still the before side's shot.
 * @param {string} key @param {string} file @param {any} plan
 */
function keepable(key, file, plan) {
  const was = earlier.get(key);
  if (!was || !existsSync(file)) return null;
  for (const name of ['page', 'pageSha256', 'fragment', 'viewport', 'dpr', 'clip', 'reducedMotion', 'pixels']) {
    if (JSON.stringify(was[name] ?? null) !== JSON.stringify(plan[name] ?? null)) return null;
  }
  for (const [name, value] of Object.entries(plan.setup)) if (JSON.stringify(was.setup?.[name] ?? null) !== JSON.stringify(value)) return null;
  if (statSync(file).size !== was.bytes || pngSize(file).join() !== plan.pixels.join()) return null;
  if (reference.has(key) && setupDiffers(reference.get(key), was).length) return null;
  return was;
}

/** The browser is gone (this script was told to stop: a SIGTERM or SIGHUP closes it; or it crashed). No more shots are taken. */
function halt() {
  halted ??= 'the browser was closed while the run was under way (the script was told to stop, or the browser crashed)';
}

/**
 * Takes one shot. `plan` is what is known of it beforehand: its built page, fragment, viewport, DPR,
 * clip, motion, the PNG's size, and the setup the page must report. `work` opens the page and returns
 * the PNG and what was read from the page. The file is written only if nothing failed; a failed
 * shot's earlier file, if any, is removed. With --resume, and for whatever is left once the browser
 * is gone, an earlier picture that is this very shot stays (keepable).
 * @param {string} level @param {string} name @param {any} plan @param {() => Promise<{ png: Buffer, seen: any }>} work
 */
async function take(level, name, plan, work) {
  const file = path.join(sideDir, level, name), key = `${level}/${name}`;
  if (browser && !browser.isConnected()) halt();
  const keep = () => {
    const was = keepable(key, file, plan);
    if (!was) return false;
    records.push(was);
    kept += 1;
    return true;
  };
  if ((resume || halted) && keep()) return;
  if (halted) { notTaken.push(key); return; }
  try {
    const { png, seen } = await work();
    const [w, h] = pngSize(png);
    if (w !== plan.pixels[0] || h !== plan.pixels[1]) throw new Error(`the PNG is ${w} x ${h} px, not ${plan.pixels.join(' x ')}`);
    const { pixels, setup: wanted, ...shot } = plan;
    const missing = Object.entries(wanted).filter(([each, value]) => JSON.stringify(seen.setup?.[each] ?? null) !== JSON.stringify(value));
    if (missing.length) throw new Error(`the page is not in this state: it reports ${JSON.stringify(seen.setup)}, not ${JSON.stringify(wanted)}`);
    const record = { file: key, level, ...shot, ...seen, pixels, commit, bytes: png.length };
    const was = reference.get(key);
    if (was) {
      const differs = setupDiffers(was, record);
      if (differs.length) throw new Error(`not the before side's shot: ${differs.join('; ')}`);
      compared += 1;
    }
    writeFileSync(file, png);
    records.push(record);
    renderers.add(record.renderer);
    taken += 1;
    console.log(`${rel(file)}  ${Math.round(png.length / 1024)} kB`);
  } catch (error) {
    if (browser && !browser.isConnected()) {
      // the browser went away under this shot, which says nothing of the shot itself
      halt();
      if (!keep()) notTaken.push(key);
      return;
    }
    rmSync(file, { force: true });
    const why = String(error instanceof Error ? error.message : error).split('\n')[0];
    failed.push(`${key}: ${why}`);
    console.log(`${key}: FAILED  ${why}`);
  }
}

async function capturePanel(/** @type {import('playwright').Browser} */ on, /** @type {ReturnType<typeof dataTargets>} */ targets) {
  mkdirSync(path.join(sideDir, 'panel'), { recursive: true });
  const built = pageOf(TEST_META);
  for (const theme of THEMES) for (const tier of TIERS) for (const state of panelStates(targets)) {
    const scales = tier === 'high' && !state.oneScale && (theme === 'dark' || state.name === 'rest') ? [1, 2] : [1];
    for (const dpr of scales) {
      const fragment = ['state=mock', `theme=${theme}`, `tier=${tier}`, state.fragment].filter(Boolean).join('&');
      const want = { theme, tier, data: 'mock', cat: state.cat ?? 'dim', legend: state.legend ?? 'off', focus: state.focus ?? '', hover: state.hover ?? null };
      const plan = { ...built, fragment, viewport: [PANEL_VIEWPORT.width, PANEL_VIEWPORT.height], dpr, clip: REGION, reducedMotion: 'reduce', setup: want, pixels: [REGION_SIZE[0] * dpr, REGION_SIZE[1] * dpr] };
      await take('panel', `${theme}--${tier}--${state.name}${dpr === 2 ? '@2x' : ''}.png`, plan, async () => {
        const opened = await openAsset(on, TEST_META, { fragment, ...PANEL_VIEWPORT, scale: dpr, reducedMotion: 'reduce' });
        try {
          const { page } = opened;
          await page.addStyleTag({ content: NO_BANNER });
          await drawn(page);
          const pointer = state.hover ? await hover(page, state.hover) : null;
          await drawn(page);
          const seen = await page.evaluate(readPanel);
          if (JSON.stringify(seen.setup) !== JSON.stringify(want)) throw new Error(`the page is not in this state: it reports ${JSON.stringify(seen.setup)}, not ${JSON.stringify(want)}`);
          if (seen.standIns.length) throw new Error(`stand-ins are drawn for ${seen.standIns.join(', ')}: the test build does not treat them as approved`);
          if (!seen.atRest) throw new Error('the panel is not at rest');
          const [x, y, w, h] = seen.region ?? [];
          if (w !== REGION_SIZE[0] || h !== REGION_SIZE[1]) throw new Error(`the region is ${w} x ${h}, not ${REGION_SIZE.join(' x ')}`);
          if (!Number.isInteger(x) || !Number.isInteger(y)) throw new Error(`the region is not on whole pixels (it is at ${x}, ${y}): a picture cut to it would not be the region exactly`);
          if (state.hover && !seen.shows.hoverCard) throw new Error(`the hover did not take: ${state.hover} is hovered but the hover card is not shown`);
          if (state.hover && seen.shows.reticle !== undefined && seen.shows.reticle !== state.hover) throw new Error(`the hover did not take: the reticle is drawn round ${JSON.stringify(seen.shows.reticle)}, not ${state.hover}`);
          if (state.focus && state.focus !== targets.focusTier && seen.shows.focusHalo !== undefined && seen.shows.focusHalo !== state.focus) throw new Error(`the focus halo is drawn round ${JSON.stringify(seen.shows.focusHalo)}, not ${state.focus}`);
          if (state.legend === 'on' && !seen.shows.legend) throw new Error('the legend is not shown');
          const renderer = await rendererOf(page, SCENE_CANVAS);
          const png = await page.locator(REGION).screenshot({ scale: 'device', timeout: 60_000 });
          // the pointer has not moved since: the picture shows the hover it was read with
          const still = await page.evaluate(() => window.metaPanel.state().hover ?? null);
          if (still !== want.hover) throw new Error(`the hover did not hold through the screenshot: state().hover is ${JSON.stringify(still)}`);
          if (opened.errors.length || opened.requests.length) throw new Error([...opened.errors, ...opened.requests].join(' | ').slice(0, 300));
          return { png, seen: { renderer, setup: seen.setup, camera: seen.camera, shows: seen.shows, canvas: seen.canvas, ...(pointer ? { pointer } : {}) } };
        } finally {
          await opened.context.close();
        }
      });
    }
  }
}

/** The representative asset-page shots: [record, state name, view]. */
function repShots() {
  /** @type {Map<string, { record: ReturnType<typeof builtAssets>[number], state: string, view: ReturnType<typeof builtAssets>[number]['views'][number] }>} */
  const shots = new Map();
  const add = (/** @type {ReturnType<typeof builtAssets>[number]} */ record, /** @type {string} */ state, /** @type {any} */ view) => {
    if (!record.states.some((each) => each.name === state)) throw new Error(`${record.id} has no state "${state}"`);
    shots.set(`${record.id}--${state}--${view.name}`, { record, state, view });
  };
  for (const record of builtAssets()) {
    const first = record.states[0]?.name ?? '';
    add(record, first, record.views[0]);
    if (record.id === 'l4-cluster-cartouche') for (const state of ['lit', 'unlit']) for (const view of record.views) add(record, state, view);
    if (record.id.startsWith('l6-')) for (const view of record.views) add(record, first, view);
  }
  return [...shots.entries()];
}

async function captureRep(/** @type {import('playwright').Browser} */ on) {
  mkdirSync(path.join(sideDir, 'rep'), { recursive: true });
  for (const [key, { record, state, view }] of repShots()) {
    const fullMotion = FULL_MOTION.get(record.id);
    const reducedMotion = fullMotion ? 'no-preference' : 'reduce';
    const fragment = `state=${state}&view=${view.name}&reduced=${fullMotion ? 0 : 1}`;
    for (const { width, height, dpr } of REP_SIZES) {
      const plan = { ...pageOf(record.id), fragment, viewport: [width, height], dpr, clip: null, reducedMotion, setup: { state, view: view.name, reduced: !fullMotion }, pixels: [width * dpr, height * dpr] };
      await take('rep', `${key}--${width}x${height}${dpr === 2 ? '@2x' : ''}.png`, plan, async () => {
        const opened = await openAsset(on, record.id, { fragment, width, height, scale: dpr, reducedMotion });
        try {
          const { page } = opened;
          await page.waitForFunction(() => window.assetPage?.ready(), null, { timeout: 30_000 });
          await settle(page);
          // the five settings by name, so a member a later page adds to current() does not unpair the two sides
          const setup = await page.evaluate(() => { const { state, view, theme, reduced, tier } = window.assetPage.current(); return { state, view, theme, reduced, tier }; });
          const renderer = await rendererOf(page, 'canvas');
          const png = await page.screenshot({ scale: 'device', timeout: 60_000 });
          if (opened.errors.length || opened.requests.length) throw new Error([...opened.errors, ...opened.requests].join(' | ').slice(0, 300));
          return { png, seen: { renderer, setup, camera: { position: view.position, target: view.target, fov: view.fov ?? 40 }, ...(fullMotion ? { note: fullMotion } : {}) } };
        } finally {
          await opened.context.close();
        }
      });
    }
  }
}

// ---------- the copied levels (before only): the committed v1 captures ----------
/** The commit that last wrote each committed capture, by its path from the prototype folder. */
function captureCommits() {
  /** @type {Map<string, string>} */
  const last = new Map();
  let at = '';
  for (const line of git('log', '--format=@%H', '--name-only', '--relative', '--', 'captures').split('\n')) {
    if (line.startsWith('@')) at = line.slice(1);
    else if (line && !last.has(line)) last.set(line, at);
  }
  return last;
}

/** How a copied capture was taken, as the script that wrote it sets it (read from its name); nulls where no script in the repository wrote it. */
function takenBy(/** @type {string} */ folder, /** @type {string} */ name) {
  const assetShot = (/** @type {string} */ id, /** @type {string} */ state, /** @type {string} */ view, /** @type {number[]} */ viewport, /** @type {string} */ by, /** @type {string} */ reducedMotion) =>
    ({ page: `dist/${id}.html`, fragment: `state=${state}&view=${view}`, viewport, dpr: 1, reducedMotion, capturedBy: by });
  const metaShot = (/** @type {string} */ fragment, /** @type {string} */ by) => ({ page: `dist/${TEST_META}.html`, fragment, viewport: [808, 640], dpr: 1, reducedMotion: 'reduce', capturedBy: by });
  if (folder === 'form-alone') {
    const by = 'scripts/capture-form-10.mjs (canvas in greyscale)';
    const shot = /^(.+)--(close|level)\.png$/.exec(name);
    if (name === 'meta--panel.png') return metaShot('', by);
    if (shot) return assetShot('l6-implemented', shot[1], shot[2], [1440, 900], by, 'reduce');
  } else if (folder === 'form-alone-12') {
    const by = 'scripts/capture-form-12.mjs (canvas in greyscale)';
    const shot = /^(need|note)--(.+)--(close|level)\.png$/.exec(name);
    const served = mock.edges.find((/** @type {any} */ edge) => edge.k === 'serves' && mock.mock.status[edge.s] === 'implemented')?.t;
    const fragments = /** @type {Record<string, string>} */ ({ 'meta--panel.png': 'notes=demo', 'meta--focus-need.png': `notes=demo&focus=${encodeURIComponent(served)}`, 'meta--focus-note.png': 'notes=demo&focus=note%3Aweekly-review' });
    if (fragments[name]) return metaShot(fragments[name], by);
    if (shot) return assetShot(shot[1] === 'need' ? 'l5-need-glyph' : 'l5-free-note', shot[2], shot[3], [1440, 900], by, 'reduce');
  } else {
    const shot = /^(.+)--(.+)--(\d+)x(\d+)\.png$/.exec(name);
    const record = builtAssets().find((each) => each.id === folder);
    if (shot && record?.states.some((s) => s.name === shot[1]) && record.views.some((v) => v.name === shot[2])) return assetShot(folder, shot[1], shot[2], [Number(shot[3]), Number(shot[4])], 'scripts/capture.mjs', 'no-preference');
  }
  return { page: null, fragment: null, viewport: null, dpr: null, reducedMotion: null, capturedBy: null, note: 'no script in the repository wrote this file: how it was taken is not recorded' };
}

/** Copies committed capture folders into the before side. A copy that already holds other pictures is left alone unless --force. */
function copyLevel(/** @type {string} */ level, /** @type {string[]} */ folders) {
  const commits = captureCommits();
  // porcelain paths are from the repository root; the prototype folder's own path from there is the prefix
  const prefix = git('rev-parse', '--show-prefix');
  const dirty = new Set(git('status', '--porcelain', '--', 'captures').split('\n').filter(Boolean).map((line) => line.slice(3).replace(/^"|"$/g, '')).map((file) => (file.startsWith(prefix) ? file.slice(prefix.length) : file)));
  let left = false;
  for (const folder of folders) {
    const from = path.join(prototypeDir, 'captures', folder), to = path.join(sideDir, level, folder);
    if (!existsSync(from)) { failed.push(`${level}/${folder}: captures/${folder}/ is not there to copy`); console.log(`${level}/${folder}: FAILED  captures/${folder}/ is not there to copy`); continue; }
    const names = readdirSync(from).filter((name) => name.endsWith('.png')).sort();
    if (existsSync(to) && !force) {
      const held = readdirSync(to).filter((name) => name.endsWith('.png'));
      const changed = names.filter((name) => held.includes(name) && sha256(path.join(from, name)) !== sha256(path.join(to, name)));
      if (changed.length || held.some((name) => !names.includes(name))) {
        left = true;
        failed.push(`${level}/${folder}: captures/${folder}/ no longer holds the pictures the before side copied (${changed.length} of ${names.length} differ): it was recaptured. The before copy is left as it is; --force overwrites it.`);
        console.log(`${level}/${folder}: FAILED  ${failed.at(-1)?.split(': ').slice(1).join(': ')}`);
        records.push(...(existing?.files ?? []).filter((/** @type {any} */ record) => record.file.startsWith(`${level}/${folder}/`)));
        continue;
      }
    }
    rmSync(to, { recursive: true, force: true });
    mkdirSync(to, { recursive: true });
    for (const name of names) {
      const source = path.join(from, name), copiedFrom = `captures/${folder}/${name}`;
      copyFileSync(source, path.join(to, name));
      const uncommitted = dirty.has(rel(source)) || !commits.has(copiedFrom);
      records.push({
        file: `${level}/${folder}/${name}`, level, copiedFrom, ...takenBy(folder, name), clip: null, pixels: pngSize(source),
        commit: uncommitted ? null : commits.get(copiedFrom), ...(uncommitted ? { uncommitted: true } : {}), renderer: null, bytes: statSync(source).size,
      });
    }
    console.log(`${rel(to)}/  ${names.length} files copied from captures/${folder}/`);
  }
  return left;
}

// ---------- build, guard, capture ----------
const drawnLevels = levels.filter((name) => !COPIED.includes(name));
if (!argv.includes('--no-build')) {
  if (levels.includes('panel')) buildTestMeta();
  if (levels.includes('rep')) execFileSync(process.execPath, ['scripts/build.mjs'], { cwd: prototypeDir, stdio: 'inherit' });
}
{
  const needed = [...(levels.includes('panel') ? [TEST_META] : []), ...(levels.includes('rep') ? builtAssets().map((record) => record.id) : [])];
  const missing = needed.filter((id) => !existsSync(builtPathOf(id)));
  if (missing.length) throw new Error(`not built: ${missing.map((id) => rel(builtPathOf(id))).join(', ')}. Run without --no-build.`);
  // the before side is the baseline: once taken, it is not drawn again from other sources by accident
  const moved = side === 'before' && !force ? needed.map((id) => rel(builtPathOf(id))).filter((page) => existing?.pages?.[page] && existing.pages[page].sha256 !== sha256(path.join(prototypeDir, page))) : [];
  if (moved.length) {
    throw new Error(`--side before would overwrite the baseline: ${moved.length} built page(s) are not the ones the before side was drawn from (${moved.slice(0, 3).join(', ')}${moved.length > 3 ? ', ...' : ''}). `
      + 'The sources have changed since: capture them with --side after. (--force overwrites the before side.)');
  }
}

mkdirSync(sideDir, { recursive: true });
let targets = existing?.targets ?? null;
let browserName = existing?.lastRun?.browser ?? null;
let leftCopies = false;
if (drawnLevels.length) {
  browser = await launchBrowser();
  browserName = `${browser.browserType().name()} ${browser.version()}, headless, scripts/page.mjs launchBrowser()`;
  try {
    if (levels.includes('panel')) {
      // the same ids on both sides, and through a resumed run: the before side's, else (resuming) this side's own, else found now
      const given = before?.targets ? { ...before.targets, from: 'before/manifest.json' } : resume && existing?.targets ? { ...existing.targets } : dataTargets();
      targets = await survey(browser, given);
      console.log(`panel targets (${targets.from}): focus ${targets.focusTool}, ${targets.focusToolLinked}, ${targets.focusNeed}, ${targets.gem}, ${targets.focusTier}; hover ${targets.gem}, ${targets.hoverStar}`);
      await capturePanel(browser, targets);
    }
    if (levels.includes('rep')) await captureRep(browser);
  } finally {
    await browser.close().catch(() => {});
  }
}
if (levels.includes('assets')) leftCopies = copyLevel('assets', builtAssets().map((record) => record.id)) || leftCopies;
if (levels.includes('form')) leftCopies = copyLevel('form', ['form-alone', 'form-alone-12']) || leftCopies;
if (halted) failed.push(`${halted}: ${notTaken.length} shot(s) were not taken (${notTaken.slice(0, 4).join(', ')}${notTaken.length > 4 ? ', ...' : ''}). Run again with --resume to take them.`);

// ---------- the manifest: this run's levels anew, the others as they were ----------
for (const level of drawnLevels) {
  // a picture this run neither took nor kept (an earlier run's, or a failed shot's) does not stay beside the ones it did
  const held = new Set(records.filter((record) => record.level === level).map((record) => path.basename(record.file)));
  for (const name of readdirSync(path.join(sideDir, level))) if (name.endsWith('.png') && !held.has(name)) rmSync(path.join(sideDir, level, name));
}
const files = [...(existing?.files ?? []).filter((/** @type {any} */ record) => !levels.includes(record.level)), ...records].sort((a, b) => a.file.localeCompare(b.file));
const counts = Object.fromEntries(LEVELS.map((level) => [level, files.filter((record) => record.level === level).length]));
const keptPages = Object.fromEntries(Object.entries(existing?.pages ?? {}).filter(([page]) => files.some((record) => record.page === page)));
const manifest = {
  about: 'The redesign-21 visual evaluation protocol (specs/retro-futuristic-cyberspace-redesign.md, "Visual evaluation protocol"). Captures for human judging only, never for assertions. Written by scripts/capture-redesign-21.mjs.',
  side,
  lastRun: {
    written: new Date().toISOString(), commit, sourcesLastChangedAt: sourcesLastChangedAt(), uncommittedSources: uncommittedSources(), levels,
    resumed: resume, taken, kept, halted,
    browser: browserName, renderers: [...renderers].filter(Boolean),
    build: 'the test-only build: every registry id with a version is treated as approved', approved: approveIds(), registry: registryNow(),
    ...(side === 'after' ? { heldToBefore: { compared, withoutBeforeRecord: records.filter((record) => !COPIED.includes(record.level) && !reference.has(record.file)).map((record) => record.file) } } : {}),
    failed,
  },
  targets,
  pages: { ...keptPages, ...pages },
  counts,
  fields: {
    file: 'the picture, from this folder',
    page: 'the built page that drew it, from the prototype folder; pageSha256 is that file\'s checksum when the shot was taken',
    fragment: 'the URL fragment the page was opened at',
    viewport: 'the browser viewport, CSS pixels', dpr: 'the device pixel ratio', clip: 'the element the picture is cut to, or null for the whole viewport', pixels: 'the PNG\'s own size',
    reducedMotion: 'the prefers-reduced-motion the page saw: reduce is the rest state both sides share',
    commit: 'the commit the checkout was on when the shot was taken; for a copied capture, the commit that last wrote the file it was copied from. lastRun.sourcesLastChangedAt is the newest commit that changed what the pages are built from: runs that share it drew from the same sources',
    renderer: 'the unmasked WebGL renderer string of the page\'s own canvas; null for a copied capture, whose script did not record it',
    setup: 'what the test hook reported: for the panel its theme, tier, data state, catalogued mode, legend, focus and hover; for an asset page its state, view, theme, reduced motion and tier',
    camera: 'the panel\'s camera as the hook measured it; for an asset page the view preset the registry names',
    shows: 'panel only: whether the hover card and the legend show, the id the reticle (L8.1) and the focus halo (L8.2) are drawn round, and whether the composer ran',
    pointer: 'hover shots only: where the real pointer was moved to, client pixels',
    copiedFrom: 'copied levels only: the committed capture this is a copy of; capturedBy is the script that wrote it, and page, fragment, viewport, dpr and reducedMotion are as that script sets them',
    'lastRun.taken, lastRun.kept': 'how many pictures the last run drew, and how many it kept from an earlier run because they were already this very shot (--resume, or a run the browser left)',
  },
  files: '@files@',
};
writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2).replace('"@files@"', () => `[\n${files.map((record) => `    ${JSON.stringify(record)}`).join(',\n')}\n  ]`)}\n`);

const onDisk = files.reduce((sum, record) => sum + (record.bytes ?? 0), 0);
console.log(`${rel(manifestPath)}: ${LEVELS.map((level) => `${level} ${counts[level]}`).join(', ')}; ${(onDisk / 1024 / 1024).toFixed(1)} MB of pictures on the ${side} side`);
if (drawnLevels.length) console.log(`${taken} shot(s) taken, ${kept} kept as they were`);
if (side === 'after') {
  const beforeRenderers = new Set((before?.files ?? []).map((/** @type {any} */ record) => record.renderer).filter(Boolean));
  const other = [...renderers].filter((renderer) => renderer && beforeRenderers.size && !beforeRenderers.has(renderer));
  if (!before) console.log('NOTE: there is no before/manifest.json, so no after shot was held to a before shot.');
  if (other.length) console.log(`WARNING: drawn by ${other.join('; ')}, but the before side by ${[...beforeRenderers].join('; ')}. The two sides are not drawn by the same renderer.`);
}
if (leftCopies) console.log('Some before copies were left as they were (see above).');
if (failed.length) {
  console.log(`${failed.length} failed:\n  ${failed.join('\n  ')}`);
  process.exitCode = 1;
}
