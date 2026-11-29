/**
 * What the check and the export share: opening a page of the built set from file://, in a headless browser,
 * and waiting until its motion has settled. They read the set only through its probe, window.infographics.
 */
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { chromium } from 'playwright';

export const infographicsDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const featureDir = path.resolve(infographicsDir, '..');
export const builtPath = path.join(featureDir, 'ai-disruption-infographics.html');
export const exportDir = path.join(featureDir, 'export');
export const ledgerPath = path.join(featureDir, 'ledger.json');
export const glossaryPath = path.join(featureDir, 'GLOSSARY.md');
export const planPath = path.join(featureDir, 'page-plan.json');

/** The size of a page panel, and of its exported image. */
export const PANEL = { width: 1920, height: 1080 };

/** The file name of a page's exported image: its number and its id. */
export const exportName = (/** @type {{ id: string, number: number }} */ page) => `${String(page.number).padStart(2, '0')}-${page.id}.png`;

/** Starts the installed Chrome or Edge, or Playwright's Chromium, headless. */
export async function launchBrowser() {
  const failures = [];
  for (const channel of ['chrome', 'msedge', undefined]) {
    try {
      return await chromium.launch({ channel, headless: true });
    } catch (error) {
      failures.push(`${channel ?? 'bundled chromium'}: ${String(error).split(/\r?\n/)[0]}`);
    }
  }
  throw new Error(`No browser could be started.\n${failures.join('\n')}`);
}

/** The built file, or a clear failure when it has not been built. */
export function builtFile() {
  if (!existsSync(builtPath)) throw new Error(`No built set at ${path.relative(featureDir, builtPath)}. Run npm run build in infographics/.`);
  return builtPath;
}

/**
 * Opens the set at one page (by its id, or the first page) and waits until the probe says its motion has
 * settled. Collects console errors and every request that leaves the file.
 * @param {import('playwright').Browser} browser
 * @param {{ pageId?: string, reducedMotion?: 'reduce' | 'no-preference', viewport?: { width: number, height: number } }} options
 */
export async function openPage(browser, { pageId = '', reducedMotion = 'no-preference', viewport = PANEL } = {}) {
  const context = await browser.newContext({ viewport, deviceScaleFactor: 1, reducedMotion });
  const page = await context.newPage();
  /** @type {string[]} */
  const errors = [];
  /** @type {string[]} */
  const requests = [];
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('request', (request) => {
    if (!/^(file|data|blob):/.test(request.url())) requests.push(request.url());
  });
  const url = new URL(pathToFileURL(builtFile()).href);
  url.hash = pageId;
  await page.goto(url.href);
  await page.waitForFunction(() => typeof window.infographics === 'object', null, { timeout: 15_000 });
  await page.waitForFunction(() => window.infographics.settled(), null, { timeout: 15_000 });
  await page.evaluate(() => document.fonts.ready.then(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))));
  return { page, context, errors, requests };
}
