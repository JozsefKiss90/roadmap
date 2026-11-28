/**
 * What the capture and the verification script share: opening the built prototype from file://, in a
 * state, at rest.
 */
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { chromium } from 'playwright';

export const prototypeDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const repositoryRoot = path.resolve(prototypeDir, '../../..');
export const builtPath = path.join(prototypeDir, 'dist', 'obelisk-r3f.html');

/**
 * Starts the browser as the map's own scripts do (the installed Chrome or Edge, or Playwright's
 * Chromium), with one difference: a canvas the browser lost for want of memory does not bar the next
 * page from having one, so a capture can be tried again.
 * @returns {Promise<import('playwright').Browser>}
 */
export async function launchBrowser() {
  const failures = [];
  for (const channel of ['chrome', 'msedge', undefined]) {
    try {
      return await chromium.launch({ channel, headless: true, args: ['--disable-domain-blocking-for-3d-apis', '--disable-gpu-process-crash-limit'] });
    } catch (error) {
      failures.push(`${channel ?? 'bundled chromium'}: ${error instanceof Error ? error.message.split(/\r?\n/)[0] : error}`);
    }
  }
  throw new Error(`No browser could be started.\n${failures.join('\n')}`);
}

/** The PNG reader and writer Playwright carries, so the prototype needs no package of its own to join the parts of a capture. */
export const { PNG } = createRequire(import.meta.url)(path.join(repositoryRoot, 'framework-map/node_modules/playwright-core/lib/utilsBundle.js'));

/**
 * Opens a state of the built file and waits until it is drawn and at rest. A headless browser now and
 * then gives a page no WebGL; the page is then opened again, up to three times.
 * @param {import('playwright').Browser} browser
 * @param {{ fragment?: string, width: number, height: number, scale?: number, touch?: boolean, reducedMotion?: 'reduce' | 'no-preference' }} options
 */
export async function openState(browser, { fragment = '', width, height, scale = 1, touch = false, reducedMotion = 'no-preference' }) {
  /** @type {string[]} */
  const errors = [];
  /** @type {string[]} */
  const requests = [];
  for (let attempt = 1; ; attempt += 1) {
    const context = await browser.newContext({
      viewport: { width, height },
      deviceScaleFactor: scale,
      hasTouch: touch,
      isMobile: touch,
      reducedMotion,
    });
    const page = await context.newPage();
    errors.length = 0;
    requests.length = 0;
    page.on('console', (message) => {
      if (message.type() === 'error') errors.push(message.text());
    });
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('request', (request) => {
      if (!request.url().startsWith('file:') && !request.url().startsWith('data:') && !request.url().startsWith('blob:')) requests.push(request.url());
    });
    const url = new URL(pathToFileURL(builtPath).href);
    url.hash = fragment;
    await page.goto(url.href);
    try {
      await page.waitForSelector('html[data-ready="true"]', { state: 'attached', timeout: 30_000 });
      await atRest(page);
      // A browser short of memory gives a canvas that draws nothing and says so in the console.
      if (errors.some((message) => /WebGL|Shader Error/.test(message))) throw new Error('The canvas did not draw.');
      return { page, context, errors, requests };
    } catch (error) {
      await context.close();
      if (attempt >= 4) throw new Error(`The state "${fragment}" at ${width}x${height} did not come to rest: ${errors.join(' | ').slice(0, 300) || error}`);
      await new Promise((resolve) => setTimeout(resolve, 2000 * attempt));
    }
  }
}

/** Waits until no flight and no fade is under way, and the last frame has been drawn. */
export async function atRest(/** @type {import('playwright').Page} */ page) {
  await page.waitForFunction(() => window.obelisk?.isMoving() === false, null, { timeout: 30_000 });
  await page.evaluate(
    () =>
      new Promise((resolve) => {
        window.obelisk.render();
        requestAnimationFrame(() => requestAnimationFrame(() => resolve(null)));
      }),
  );
}

/** The most device pixels one canvas is asked for. A larger capture is taken in parts (see src/tiles.ts) and joined. */
const MOST_PIXELS = 1920 * 1080;

/**
 * A capture of a state, as a PNG: the whole window, or the part of it `clip` names. The window is
 * taken at once where the browser can draw it at once, and in parts otherwise; a part is drawn by the
 * same renderer at the same scale, so the joined picture is the one a window of that size shows.
 * @param {import('playwright').Browser} browser
 * @param {{ fragment?: string, width: number, height: number, scale?: number, touch?: boolean, clip?: { x: number, y: number, width: number, height: number } }} options
 */
export async function capture(browser, { fragment = '', width, height, scale = 2, touch = false, clip }) {
  const area = clip ?? { x: 0, y: 0, width, height };
  /** @type {string[]} */
  const errors = [];
  /** @type {string[]} */
  const requests = [];
  if (!clip && width * height * scale * scale <= MOST_PIXELS * 1.01) return shoot(browser, { fragment, width, height, scale, touch });
  const partHeight = Math.min(area.height, Math.floor(1080 / scale));
  const partWidth = Math.min(area.width, Math.floor(MOST_PIXELS / (scale * scale) / partHeight));
  const whole = new PNG({ width: Math.round(area.width * scale), height: Math.round(area.height * scale) });
  for (let y = area.y; y < area.y + area.height; y += partHeight) {
    for (let x = area.x; x < area.x + area.width; x += partWidth) {
      const part = { width: Math.min(partWidth, area.x + area.width - x), height: Math.min(partHeight, area.y + area.height - y) };
      const asked = [fragment, `window=${width}x${height}`, `tile=${x},${y}`].filter(Boolean).join('&');
      const taken = await shoot(browser, { fragment: asked, ...part, scale, touch });
      const drawn = PNG.sync.read(taken.png);
      PNG.bitblt(drawn, whole, 0, 0, drawn.width, drawn.height, Math.round((x - area.x) * scale), Math.round((y - area.y) * scale));
      errors.push(...taken.errors);
      requests.push(...taken.requests);
    }
  }
  return { png: PNG.sync.write(whole), errors, requests };
}

/**
 * One window, opened and photographed. A browser short of memory now and then refuses the
 * photograph; the window is then opened again, up to four times.
 * @param {import('playwright').Browser} browser
 * @param {{ fragment: string, width: number, height: number, scale: number, touch: boolean }} options
 */
async function shoot(browser, options) {
  for (let attempt = 1; ; attempt += 1) {
    const opened = await openState(browser, options);
    try {
      const png = await opened.page.screenshot({ timeout: 60_000 });
      return { png, errors: [...opened.errors], requests: [...opened.requests] };
    } catch (error) {
      if (attempt >= 4) throw error;
      await new Promise((resolve) => setTimeout(resolve, 3000 * attempt));
    } finally {
      await opened.context.close();
    }
  }
}
