/**
 * What the capture and the contract check share: opening an asset's built page (dist/<id>.html)
 * from file://, in a state, with WebGL in headless Chromium, and waiting for its ready signal.
 * Modelled on framework-map/prototypes/obelisk-r3f/scripts/page.mjs.
 */
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { chromium } from 'playwright';

export const prototypeDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const builtPathOf = (/** @type {string} */ id) => path.join(prototypeDir, 'dist', `${id}.html`);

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
 * @param {{ fragment?: string, width?: number, height?: number, scale?: number, reducedMotion?: 'reduce' | 'no-preference' }} [options]
 */
export async function openAsset(browser, id, { fragment = '', width = 1280, height = 800, scale = 1, reducedMotion = 'no-preference' } = {}) {
  const built = builtPathOf(id);
  if (!existsSync(built)) throw new Error(`${path.relative(prototypeDir, built)} is not built; run npm run build:asset ${id}`);
  /** @type {string[]} */
  const errors = [];
  /** @type {string[]} */
  const requests = [];
  for (let attempt = 1; ; attempt += 1) {
    const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: scale, reducedMotion, offline: true });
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

/** Lets the page draw two more frames, so a screenshot shows the settled state. */
export async function settle(/** @type {import('playwright').Page} */ page) {
  await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve(null)))));
}
