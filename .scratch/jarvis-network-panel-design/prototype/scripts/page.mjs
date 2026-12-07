/**
 * What the capture and the contract check share: opening an asset's built page (dist/<id>.html)
 * from file://, in a state, with WebGL in headless Chromium, and waiting for its ready signal.
 * Modelled on framework-map/prototypes/obelisk-r3f/scripts/page.mjs.
 */
import { existsSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { chromium } from 'playwright';

export const prototypeDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

/**
 * Layout mode (ticket 20). With META_LAYOUT=<viewport width>, e.g. 1440 or 1024, the meta checks run against
 * the Jarvis layout version rather than the meta prototype's own page: 'meta' is the newest released
 * layout/versions/jarvis-layout.v<N>.html (or the file META_LAYOUT_FILE names) and 'meta.approve-test' is
 * dist/layout.approve-test.html (scripts/build-meta.mjs builds it too in this mode). Both open at that
 * viewport width and at least 900 px tall, so the whole centre region is on screen. The panel is the
 * page's centre region, PANEL, in both modes.
 */
export const LAYOUT_WIDTH = Number(process.env.META_LAYOUT) || 0;
/** The network panel's region on either page. */
export const PANEL = '[data-region=centre]';
/** The panel region's size: the meta page's, or the original layout's centre region at the layout width (template.html's grid). */
export const REGION_SIZE = !LAYOUT_WIDTH || LAYOUT_WIDTH >= 1280 ? [808, 640] : [730, 668];
const isMetaPage = (/** @type {string} */ id) => id === 'meta' || id === 'meta.approve-test';
function layoutVersion() {
  if (process.env.META_LAYOUT_FILE) return path.resolve(process.env.META_LAYOUT_FILE);
  const dir = path.join(prototypeDir, 'layout', 'versions');
  const newest = (existsSync(dir) ? readdirSync(dir) : []).map((n) => /^jarvis-layout\.v(\d+)\.html$/.exec(n)).filter(Boolean).sort((a, b) => Number(b[1]) - Number(a[1]))[0];
  if (!newest) throw new Error('META_LAYOUT is set but layout/versions/ has no jarvis-layout.v<N>.html; run node layout/build.mjs --release');
  return path.join(dir, newest[0]);
}
export const builtPathOf = (/** @type {string} */ id) =>
  LAYOUT_WIDTH && id === 'meta' ? layoutVersion()
    : LAYOUT_WIDTH && id === 'meta.approve-test' ? path.join(prototypeDir, 'dist', 'layout.approve-test.html')
      : path.join(prototypeDir, 'dist', `${id}.html`);
/** The viewport a page opens at: as asked, or in layout mode the layout width for the meta pages. */
export const viewportOf = (/** @type {string} */ id, /** @type {number} */ width, /** @type {number} */ height) =>
  LAYOUT_WIDTH && isMetaPage(id) ? { width: LAYOUT_WIDTH, height: Math.max(height, 900) } : { width, height };

/**
 * The installed Chrome or Edge, or Playwright's Chromium, headless, with WebGL allowed again after a
 * lost context.
 * @returns {Promise<import('playwright').Browser>}
 */
export async function launchBrowser() {
  const failures = [];
  for (const channel of ['chrome', 'msedge', undefined]) {
    try {
      return await chromium.launch({ channel, headless: true, args: ['--disable-domain-blocking-for-3d-apis', '--disable-gpu-process-crash-limit', '--enable-unsafe-swiftshader'] });
    } catch (error) {
      failures.push(`${channel ?? 'bundled chromium'}: ${error instanceof Error ? error.message.split(/\r?\n/)[0] : error}`);
    }
  }
  throw new Error(`No browser could be started.\n${failures.join('\n')}`);
}

/**
 * Opens an asset's built page at a fragment and waits for `html[data-ready="true"]`. Every console
 * error, page error and non-local request is collected. A headless browser now and then gives a
 * page no WebGL; the page is then opened again, up to three more times.
 * @param {import('playwright').Browser} browser
 * @param {string} id
 *
 * The meta pages show no tier titles by default (L8.5 v4, the owner's request of 2026-12-07). The checks
 * measure, hover and click the titles, so a meta page is opened with `titles=on` unless the fragment says
 * otherwise or `titles: 'default'` asks for the page as it ships.
 * @param {{ fragment?: string, width?: number, height?: number, scale?: number, reducedMotion?: 'reduce' | 'no-preference', titles?: 'on' | 'default' }} [options]
 */
export async function openAsset(browser, id, { fragment = '', width = 1280, height = 800, scale = 1, reducedMotion = 'no-preference', titles = 'on' } = {}) {
  if (titles === 'on' && /^(meta|jarvis-layout)/.test(id) && !new URLSearchParams(fragment).has('titles')) fragment = fragment ? `${fragment}&titles=on` : 'titles=on';
  const built = builtPathOf(id);
  if (!existsSync(built)) throw new Error(`${path.relative(prototypeDir, built)} is not built; run npm run build:asset ${id}`);
  /** @type {string[]} */
  const errors = [];
  /** @type {string[]} */
  const requests = [];
  for (let attempt = 1; ; attempt += 1) {
    const context = await browser.newContext({ viewport: viewportOf(id, width, height), deviceScaleFactor: scale, reducedMotion, offline: true });
    const page = await context.newPage();
    errors.length = 0;
    requests.length = 0;
    page.on('console', (message) => message.type() === 'error' && errors.push(message.text()));
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('request', (request) => {
      const url = request.url();
      if (!url.startsWith('file:') && !url.startsWith('data:') && !url.startsWith('blob:')) requests.push(url);
    });
    const url = new URL(pathToFileURL(built).href);
    url.hash = fragment;
    await page.goto(url.href);
    try {
      await page.waitForSelector('html[data-ready="true"]', { state: 'attached', timeout: 30_000 });
      if (errors.some((message) => /WebGL|Shader Error|context lost/i.test(message))) throw new Error('The canvas did not draw.');
      return { page, context, errors, requests };
    } catch (error) {
      await context.close();
      if (attempt >= 4) throw new Error(`${id} #${fragment} at ${width}x${height} did not reach ready: ${errors.join(' | ').slice(0, 400) || error}`);
      await new Promise((resolve) => setTimeout(resolve, 1500 * attempt));
    }
  }
}

/**
 * Lets the page draw two more frames (the double-requestAnimationFrame wait), so a screenshot or a read
 * shows the settled state. The one definition: the check scripts import it as `frame`.
 */
export async function settle(/** @type {import('playwright').Page} */ page) {
  await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve(null)))));
}
/** The double-frame wait under the name the check scripts use (the same function as settle). */
export const frame = settle;
