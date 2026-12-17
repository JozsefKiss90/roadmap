/**
 * Captures the mock-up, offline, in the prototype's Playwright (read-only use of its node_modules):
 *
 *   node capture.mjs
 *
 *   captures/mock-rest-1440-dark.png     the panel region at rest, 1440 x 900, reduced motion: the
 *                                        framing of the design loop's pass-4-rest-1440-dark.png
 *   captures/mock-focus-1440-dark.png    the page as it opens (#focus=3B), motion on
 *   captures/page-focus-1440-dark.png    the whole 1440 x 900 page as it opens
 *   captures/crystal-*.png               crystal.html, motion on and reduced (dark), and crystal-light.png
 *   captures/mock-rest-1440-light.png    the rest frame on the light scene (L9.7, #theme=light)
 *   captures/page-focus-1440-light.png   the whole page as it opens, light
 *   captures/today-rest-1440-dark.png    today's sources (captures/today.html), the same framing
 *   compare.png                          pass 4, today's sources and the mock-up, side by side
 *
 * and prints the measured checks: no page errors, the pulse at 0 under reduced motion and beating
 * without it, the unlit crystal edge cohort's luminance against the lit one's (a third at most), and
 * the Light | Dark keys: they show, and switching repaints every grain outside the obsidian (multiply on paper,
 * additive on the void), while the crystal grains inside it stay additive.
 */
import { mkdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const proto = path.resolve(here, '..', 'jarvis-network-panel-design', 'prototype');
const { launchBrowser } = await import(pathToFileURL(path.join(proto, 'scripts', 'page.mjs')).href);
const out = path.join(here, 'captures');
mkdirSync(out, { recursive: true });
const index = pathToFileURL(path.join(here, 'index.html')).href;
const crystal = pathToFileURL(path.join(here, 'crystal.html')).href;
const today = path.join(here, '..', 'jarvis-network-panel-design', 'design-loop', 'pass-4-rest-1440-dark.png');

const browser = await launchBrowser();
const checks = [];
const check = (name, ok, detail) => { checks.push({ name, ok, detail }); };

async function open(url, { reduced, width = 1440, height = 900 }) {
  const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 1, reducedMotion: reduced ? 'reduce' : 'no-preference', offline: true });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('GL Driver Message')) errors.push(m.text()); });
  await page.goto(url);
  await page.waitForSelector('html[data-ready="true"]', { state: 'attached', timeout: 60_000 });
  return { page, context, errors };
}

/** The panel region, as observe.mjs frames it: scrolled to the top, clipped to the viewport. */
async function panelShot(page, file) {
  await page.waitForFunction(() => window.metaPanel?.ready && window.metaPanel.atRest(), null, { timeout: 30_000 });
  await page.evaluate(() => document.querySelector('[data-region=centre]').scrollIntoView({ block: 'start' }));
  await page.waitForTimeout(400);
  const clip = await page.evaluate(() => { const r = document.querySelector('[data-region=centre]').getBoundingClientRect(); return { x: r.x, y: r.y, width: r.width, height: Math.min(r.height, innerHeight - r.y) }; });
  await page.screenshot({ path: path.join(out, file), clip });
  return clip;
}

const beats = (page) => page.evaluate(async () => {
  const seen = [];
  for (let i = 0; i < 12; i += 1) {
    await new Promise((r) => setTimeout(r, 70));
    let value = null;
    window.__holo.scene.traverse((o) => { if (o.name === 'crystals:grains') value = o.material.uniforms.uBeat.value; });
    seen.push(value);
  }
  return seen;
});

// ---------- today's sources at the same framing (build.mjs today) ----------
{
  const { page, context, errors } = await open(`${pathToFileURL(path.join(out, 'today.html')).href}#theme=dark`, { reduced: true });
  await panelShot(page, 'today-rest-1440-dark.png');
  check('today\'s page opens clean', errors.length === 0, errors.join(' | ') || 'no errors');
  await context.close();
}

// ---------- the rest frame, reduced motion (the reference's framing) ----------
{
  const { page, context, errors } = await open(`${index}#theme=dark`, { reduced: true });
  const clip = await panelShot(page, 'mock-rest-1440-dark.png');
  const seen = await beats(page);
  check('rest page opens clean', errors.length === 0, errors.join(' | ') || 'no errors');
  check('reduced motion: the pulse holds at 0 (edges at their mean)', seen.every((b) => b === 0), `uBeat ${[...new Set(seen)].join(', ')}`);
  check('panel region framing', clip.width === 808, `${clip.width} x ${clip.height}`);
  await context.close();
}

// ---------- as it opens: one cluster focused, motion on ----------
{
  const { page, context, errors } = await open(index, { reduced: false });
  await page.waitForTimeout(2500);
  await panelShot(page, 'mock-focus-1440-dark.png');
  await page.evaluate(() => scrollTo(0, 0));
  await page.waitForTimeout(300);
  await page.screenshot({ path: path.join(out, 'page-focus-1440-dark.png') });
  const seen = await beats(page);
  check('focused page opens clean', errors.length === 0, errors.join(' | ') || 'no errors');
  const hash = await page.evaluate(() => location.hash);
  check('opens focused on 3B, dark', new URLSearchParams(hash.slice(1)).get('focus') === '3B' && new URLSearchParams(hash.slice(1)).get('theme') === 'dark', hash);
  check('the theme toggle shows', await page.evaluate(() => { const keys = [...document.querySelectorAll('#proto [data-set^="theme="]')]; return keys.length === 2 && keys.every((b) => !!b.offsetParent); }), 'the Light | Dark keys');
  // switch to light and back: every grain object outside the obsidian follows the scene (L9.7); the crystal
  // grains inside the obsidian (issue 01) stay additive, since inside the stone it is dark in either theme
  const inStone = new Set(['crystals:grains', 'crystals:grains-unlit']);
  const blends = () => page.evaluate((inside) => {
    const out = [], stone = [];
    const kind = (m) => m.blending === 5 && m.blendSrc === 208 ? 'multiply' : m.blending === 2 ? 'additive' : `other ${m.blending}`;
    window.__holo.scene.traverse((o) => {
      if (!(o.name.endsWith(':grains') || o.name.startsWith('crystals:'))) return;
      (inside.includes(o.name) ? stone : out).push(kind(o.material));
    });
    return { scene: document.querySelector('[data-scene]')?.dataset.scene, blends: [...new Set(out)], count: out.length, stone: [...new Set(stone)], stoneCount: stone.length };
  }, [...inStone]);
  await page.click('#proto [data-set="theme=light"]');
  await page.waitForTimeout(500);
  const light = await blends();
  await page.click('#proto [data-set="theme=dark"]');
  await page.waitForTimeout(500);
  const dark = await blends();
  check('Light key: the scene turns to paper and every grain outside the obsidian multiplies', light.scene === 'light' && light.blends.join() === 'multiply' && light.count >= 5, JSON.stringify(light));
  check('Light key: the crystal grains inside the obsidian stay additive', light.stone.join() === 'additive' && light.stoneCount === 2, JSON.stringify(light));
  check('Dark key: back to the void, every grain additive', dark.scene === 'dark' && dark.blends.join() === 'additive' && dark.stone.join() === 'additive', JSON.stringify(dark));
  check('motion: the pulse beats', new Set(seen.map((b) => b.toFixed(3))).size > 3, `${new Set(seen.map((b) => b.toFixed(2))).size} distinct beat values in 12 samples`);
  await context.close();
}

// ---------- the light scene (L9.7): the rest frame and the page as it opens ----------
{
  const { page, context, errors } = await open(`${index}#theme=light`, { reduced: true });
  await panelShot(page, 'mock-rest-1440-light.png');
  check('light rest page opens clean', errors.length === 0, errors.join(' | ') || 'no errors');
  await context.close();
}
{
  const { page, context, errors } = await open(`${index}#focus=3B&theme=light`, { reduced: false });
  await page.waitForTimeout(2500);
  await page.screenshot({ path: path.join(out, 'page-focus-1440-light.png') });
  const scene = await page.evaluate(() => document.querySelector('[data-scene]')?.dataset.scene);
  check('light focused page opens clean, on a light scene', errors.length === 0 && scene === 'light', errors.join(' | ') || `scene ${scene}`);
  await context.close();
}
{
  const { page, context, errors } = await open(`${crystal}#theme=light`, { reduced: false });
  await page.waitForTimeout(1500);
  await page.screenshot({ path: path.join(out, 'crystal-light.png') });
  check('crystal page opens clean (light)', errors.length === 0, errors.join(' | ') || 'no errors');
  await context.close();
}

// ---------- the crystal close-ups ----------
for (const reduced of [false, true]) {
  const { page, context, errors } = await open(crystal, { reduced, width: 1440, height: 900 });
  await page.waitForTimeout(reduced ? 300 : 1500);
  await page.screenshot({ path: path.join(out, `crystal-${reduced ? 'reduced' : 'motion'}.png`) });
  check(`crystal page opens clean (${reduced ? 'reduced' : 'motion'})`, errors.length === 0, errors.join(' | ') || 'no errors');
  if (!reduced) {
    const ratio = await page.evaluate(() => window.holoCrystal.edgeLuminanceRatio());
    check('unlit edge luminance at most a third of the lit edge\'s', ratio <= 1 / 3, `unlit / lit = ${ratio.toFixed(3)}`);
  }
  await context.close();
}

// ---------- compare.png: today beside the mock-up ----------
{
  const context = await browser.newContext({ viewport: { width: 808 * 3 + 64, height: 640 + 64 }, deviceScaleFactor: 1, offline: true });
  const page = await context.newPage();
  const b64 = (file) => `data:image/png;base64,${readFileSync(file).toString('base64')}`;
  await page.setContent(`<!DOCTYPE html><html><body style="margin:0;background:#05040c;color:#c9c3e6;font:500 13px/1 ui-monospace,monospace;display:flex;gap:16px;padding:16px;box-sizing:border-box">
    <figure style="margin:0"><figcaption style="margin-bottom:12px">CURRENT PANEL · design loop pass 4 · rest · 1440 dark</figcaption><img src="${b64(today)}" width="808"></figure>
    <figure style="margin:0"><figcaption style="margin-bottom:12px">TODAY'S SOURCES · the mock-up's starting point · rest · 1440 dark</figcaption><img src="${b64(path.join(out, 'today-rest-1440-dark.png'))}" width="808"></figure>
    <figure style="margin:0"><figcaption style="margin-bottom:12px">HOLOGRAPHIC MOCK-UP · rest · 1440 dark · same framing</figcaption><img src="${b64(path.join(out, 'mock-rest-1440-dark.png'))}" width="808"></figure>
  </body></html>`);
  await page.waitForTimeout(200);
  await page.screenshot({ path: path.join(here, 'compare.png'), fullPage: true });
  await context.close();
}

await browser.close();
for (const c of checks) console.log(`${c.ok ? 'PASS' : 'FAIL'}  ${c.name}: ${c.detail}`);
if (checks.some((c) => !c.ok)) process.exitCode = 1;
