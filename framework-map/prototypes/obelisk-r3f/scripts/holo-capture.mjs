/**
 * Photographs the built page with the obelisk (dist/obelisk-hologram.html) in each of its states,
 * into captures/, and fails if a state logs an error to the console.
 *
 * Usage, from this folder: node scripts/holo-capture.mjs [name ...]
 */
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { launchBrowser, prototypeDir } from './page.mjs';

const named = process.argv.slice(2);
const built = pathToFileURL(path.join(prototypeDir, 'dist', 'obelisk-hologram.html')).href;
const desktop = { width: 1920, height: 1080 };

/** @type {{ name: string, fragment: string, width: number, height: number, act?: (page: import('playwright').Page) => Promise<void> }[]} */
const shots = [
  { name: 'hologram-outline-1920x1080', fragment: 'stack=on&holo=outline', ...desktop },
  { name: 'hologram-outline-tier-1920x1080', fragment: 'stack=on&tier=T6&holo=outline', ...desktop },
  { name: 'hologram-search-1920x1080', fragment: 'stack=on&holo=search', ...desktop, act: (page) => page.locator('.field input').fill('graph') },
  { name: 'hologram-lens-1920x1080', fragment: 'stack=on&holo=lens&lens=role:A', ...desktop },
  { name: 'hologram-filters-1920x1080', fragment: 'stack=on&holo=filters&kind=MCP server', ...desktop },
  {
    name: 'hologram-tool-1920x1080',
    fragment: 'stack=on&cluster=3D&holo=outline',
    ...desktop,
    act: async (page) => {
      await page.locator('.tree .twigs .twigs .row').first().click();
    },
  },
  { name: 'hologram-off-1920x1080', fragment: 'stack=on', ...desktop },
  { name: 'hologram-alone-1920x1080', fragment: '', ...desktop },
  { name: 'hologram-alone-1536x730', fragment: '', width: 1536, height: 730 },
  { name: 'hologram-called-1920x1080', fragment: '', ...desktop, act: (page) => page.getByRole('button', { name: 'Call up the stack' }).click() },
  { name: 'hologram-tier-hover-1920x1080', fragment: 'stack=on', ...desktop, act: (page) => page.getByRole('button', { name: /^Tier V ·/ }).hover() },
  { name: 'hologram-tier-pressed-1920x1080', fragment: 'stack=on', ...desktop, act: (page) => page.getByRole('button', { name: /^Tier V ·/ }).click() },
  { name: 'hologram-no-legend-1920x1080', fragment: 'stack=on&legend=off', ...desktop },
  { name: 'hologram-laptop-1536x730', fragment: 'stack=on', width: 1536, height: 730 },
  { name: 'hologram-laptop-filters-1536x730', fragment: 'stack=on&holo=filters&kind=MCP server', width: 1536, height: 730 },
  { name: 'hologram-narrow-1180x800', fragment: 'stack=on&holo=filters', width: 1180, height: 800 },
  { name: 'hologram-tablet-1024x768', fragment: 'stack=on', width: 1024, height: 768 },
  { name: 'hologram-phone-844x390', fragment: 'stack=on', width: 844, height: 390 },
  { name: 'hologram-phone-tier-844x390', fragment: 'stack=on&tier=T3', width: 844, height: 390 },
  { name: 'hologram-phone-cluster-844x390', fragment: 'stack=on&tier=T6&cluster=6D', width: 844, height: 390 },
  { name: 'hologram-phone-cluster-small-844x390', fragment: 'stack=on&tier=T7&cluster=7B', width: 844, height: 390 },
  { name: 'hologram-phone-tool-844x390', fragment: 'stack=on&select=tool:playwright-mcp-microsoft-playwright-mcp', width: 844, height: 390 },
  { name: 'hologram-turned-cluster-390x844', fragment: 'stack=on&tier=T6&cluster=6D', width: 390, height: 844 },
  { name: 'hologram-tablet-cluster-768x1024', fragment: 'stack=on&tier=T6&cluster=6D', width: 768, height: 1024 },
  { name: 'hologram-phone-alone-844x390', fragment: '', width: 844, height: 390 },
  { name: 'hologram-turned-390x844', fragment: 'stack=on', width: 390, height: 844 },
  { name: 'hologram-light-1920x1080', fragment: 'stack=on&theme=light', ...desktop },
  { name: 'hologram-light-alone-1920x1080', fragment: 'theme=light', ...desktop },
  { name: 'hologram-light-tier-1920x1080', fragment: 'stack=on&tier=T6&holo=outline&theme=light', ...desktop },
  { name: 'hologram-light-cluster-1920x1080', fragment: 'stack=on&cluster=3D&holo=filters&kind=MCP server&theme=light', ...desktop },
  {
    name: 'hologram-light-tool-1920x1080',
    fragment: 'stack=on&cluster=3D&holo=outline&theme=light',
    ...desktop,
    act: async (page) => {
      await page.locator('.tree .twigs .twigs .row').first().click();
    },
  },
  { name: 'hologram-light-switched-1920x1080', fragment: 'stack=on', ...desktop, act: (page) => page.getByRole('button', { name: 'Light mode' }).click() },
  { name: 'hologram-light-phone-844x390', fragment: 'stack=on&theme=light', width: 844, height: 390 },
  // What the production map tells of clusters, tools and needs.
  { name: 'hologram-names-tier-1920x1080', fragment: 'stack=on&tier=T3', ...desktop },
  { name: 'hologram-names-cluster-1920x1080', fragment: 'stack=on&cluster=3D', ...desktop },
  { name: 'hologram-about-cluster-1920x1080', fragment: 'stack=on&select=3D', ...desktop },
  { name: 'hologram-about-tool-1920x1080', fragment: 'stack=on&select=tool:playwright-mcp-microsoft-playwright-mcp', ...desktop },
  { name: 'hologram-about-need-1920x1080', fragment: 'stack=on&select=N01&lens=need:N01', ...desktop },
  { name: 'hologram-lens-need-1920x1080', fragment: 'stack=on&holo=lens&lens=need:N01', ...desktop },
  { name: 'hologram-lens-phase-1920x1080', fragment: 'stack=on&holo=lens&lens=phase:P1', ...desktop },
  { name: 'hologram-filters-committed-1920x1080', fragment: 'stack=on&holo=filters&decision=Core v1|Core later|Build', ...desktop },
  { name: 'hologram-outline-lens-1920x1080', fragment: 'stack=on&tier=T3&holo=outline&lens=role:T', ...desktop },
  { name: 'hologram-light-names-cluster-1920x1080', fragment: 'stack=on&select=3D&theme=light', ...desktop },
  { name: 'hologram-names-laptop-1536x730', fragment: 'stack=on&cluster=3D', width: 1536, height: 730 },
];

const atRest = async (/** @type {import('playwright').Page} */ page) => {
  await page.waitForFunction(() => window.obelisk?.isMoving() === false && document.documentElement.dataset.stone !== 'moving', null, { timeout: 30_000 });
  await page.waitForTimeout(1300);
};

const browser = await launchBrowser();
let failed = false;
try {
  for (const shot of shots) {
    if (named.length > 0 && !named.some((name) => shot.name.includes(name))) continue;
    const context = await browser.newContext({ viewport: { width: shot.width, height: shot.height }, deviceScaleFactor: 1 });
    const page = await context.newPage();
    /** @type {string[]} */
    const errors = [];
    page.on('console', (message) => message.type() === 'error' && errors.push(message.text()));
    page.on('pageerror', (error) => errors.push(error.message));
    try {
      await page.goto(`${built}#${shot.fragment}`, { timeout: 60_000 });
      await page.waitForSelector('html[data-ready="true"]', { state: 'attached', timeout: 60_000 });
      await atRest(page);
      if (shot.act) {
        await shot.act(page);
        await atRest(page);
      }
      await page.screenshot({ path: path.join(prototypeDir, 'captures', `${shot.name}.png`), timeout: 60_000 });
      if (errors.length > 0) throw new Error(`console errors: ${errors.join(' | ').slice(0, 300)}`);
      console.log(`${shot.name}.png`);
    } catch (error) {
      failed = true;
      console.log(`${shot.name}: FAILED  ${String(error).split('\n')[0]}`);
    } finally {
      await context.close();
    }
  }
} finally {
  await browser.close();
}
if (failed) process.exitCode = 1;
