/**
 * Ticket 32 (spec revision 3, D15 and AC-9): captures the composed set beside the direction frame.
 * Each state is shot twice from the approve-all test build (dist/meta.approve-test.html, every asset
 * drawn by its real factory): once as composed, once with the test-only fragment `#direction=s0`
 * (the S0 drawings), and the two are laid side by side in one image, composed on the left and the
 * frame on the right, at the same camera.
 *
 *   themes   dark, light
 *   tiers    high, low (the fragment's `tier`, which forces the effects tier)
 *   states   rest; focus-tool (focus=tool:autoresearch); hover-gem (the real pointer on gem 7C)
 *   size     1440 x 900 at DPR 2, reduced motion, at rest, stand-in tags off
 *
 * Output, under captures/direction-32/ in the prototype:
 *   <theme>--<tier>--<state>--composed@2x.png   the panel region, composed
 *   <theme>--<tier>--<state>--s0@2x.png         the panel region, #direction=s0
 *   <theme>--<tier>--<state>--side@2x.png       the two side by side
 *   index.json                                   per shot: the fragment, the hook's state, whether a hover took, errors
 *
 * The hover is made by moving the real pointer onto the gem's screen place (metaPanel.screenOf). On
 * the composed side the run fails unless the hook reports that hover. The S0 drawings carry no pick
 * targets, so on the frame's side the pointer is put at the same place and whether a hover took is
 * only recorded.
 *
 * Usage, from the prototype folder: node scripts/capture-direction.mjs [--no-build] [--only <name prefix>]
 * It writes dist/meta.approve-test.html, as every check-meta script does: never run two at once.
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { allIds } from './ids-21.mjs';
import { launchBrowser, prototypeDir, settle } from './page.mjs';

const OUT = path.join(prototypeDir, 'captures', 'direction-32');
const FILE = path.join(prototypeDir, 'dist', 'meta.approve-test.html');
const W = 1440, H = 900, DPR = 2;
const GEM = '7C';
const THEMES = ['dark', 'light'];
const TIERS = ['high', 'low'];
const STATES = [
  { name: 'rest', fragment: '' },
  { name: 'focus-tool', fragment: 'focus=tool:autoresearch' },
  { name: 'hover-gem', fragment: '', hover: GEM },
  { name: 'focus-implemented', fragment: 'focus=tool:gas-town' },
];

const argv = process.argv.slice(2);
const only = argv.includes('--only') ? (argv[argv.indexOf('--only') + 1] ?? '') : '';
if (!argv.includes('--no-build')) execFileSync(process.execPath, ['scripts/build-meta.mjs', '--approve', allIds().join(',')], { cwd: prototypeDir, stdio: 'inherit' });
mkdirSync(OUT, { recursive: true });

/**
 * One shot of the panel region. Returns what the hook says of the state, and whether the hover took.
 * @param {import('playwright').Browser} browser
 */
async function shoot(browser, fragment, file, hover, mustHover) {
  const context = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: DPR, reducedMotion: 'reduce', offline: true });
  const page = await context.newPage();
  /** @type {string[]} */
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  try {
    const url = new URL(pathToFileURL(FILE).href);
    url.hash = fragment;
    await page.goto(url.href);
    await page.waitForFunction(() => window.metaPanel?.ready && window.metaPanel.atRest(), null, { timeout: 60_000 });
    await page.evaluate(() => document.fonts.ready);
    await settle(page);
    let took = null;
    if (hover) {
      const at = await page.evaluate((id) => window.metaPanel.screenOf(id), hover);
      if (!at) throw new Error(`${fragment}: the panel does not place ${hover}`);
      const frames = await page.evaluate(() => window.metaPanel.state().frames);
      await page.mouse.move(at.x, at.y);
      took = await page.waitForFunction(([id, before]) => { const s = window.metaPanel.state(); return s.hover === id && s.frames > before; }, [hover, frames], { timeout: mustHover ? 10_000 : 2_000 }).then(() => true, () => false);
      if (mustHover && !took) throw new Error(`${fragment}: the hover on ${hover} did not take`);
      await page.waitForFunction(() => window.metaPanel.atRest(), null, { timeout: 10_000 });
    }
    await settle(page);
    await settle(page);
    await page.locator('.region').screenshot({ path: file, scale: 'device' });
    const s = await page.evaluate(() => { const x = window.metaPanel.state(); return { theme: document.documentElement.dataset.theme ?? null, tier: window.metaPanel.effects()?.tier ?? null, focus: x.focusId ?? null, hover: x.hover ?? null }; });
    return { state: s, hoverTook: took, errors };
  } finally {
    await context.close();
  }
}

/**
 * Lays two PNGs side by side with a label over each, in a page of exactly their size (DPR 1).
 * @param {import('playwright').Browser} browser
 */
async function sideBySide(browser, left, right, file, labels) {
  const size = (/** @type {Buffer} */ png) => ({ w: png.readUInt32BE(16), h: png.readUInt32BE(20) });
  const a = readFileSync(left), b = readFileSync(right);
  const sa = size(a), sb = size(b), gap = 24, band = 56;
  const width = sa.w + gap + sb.w, height = Math.max(sa.h, sb.h) + band;
  const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 1 });
  const page = await context.newPage();
  try {
    const img = (/** @type {Buffer} */ png) => `data:image/png;base64,${png.toString('base64')}`;
    await page.setContent(`<!doctype html><html><body style="margin:0;background:black;color:white;font:600 26px/1 ui-monospace,monospace">
      <div style="display:flex;gap:${gap}px">
        <figure style="margin:0"><figcaption style="height:${band}px;line-height:${band}px;padding-left:12px">${labels[0]}</figcaption><img src="${img(a)}" width="${sa.w}" height="${sa.h}" style="display:block"></figure>
        <figure style="margin:0"><figcaption style="height:${band}px;line-height:${band}px;padding-left:12px">${labels[1]}</figcaption><img src="${img(b)}" width="${sb.w}" height="${sb.h}" style="display:block"></figure>
      </div></body></html>`);
    await page.evaluate(() => Promise.all([...document.images].map((i) => i.decode())));
    await page.screenshot({ path: file, fullPage: true });
  } finally {
    await context.close();
  }
}

const browser = await launchBrowser();
/** @type {any[]} */
const index = [];
let failed = 0;
try {
  for (const theme of THEMES) for (const tier of TIERS) for (const shot of STATES) {
    const name = `${theme}--${tier}--${shot.name}`;
    if (!name.startsWith(only)) continue;
    const base = ['state=mock', `theme=${theme}`, `tier=${tier}`, 'tags=off', shot.fragment].filter(Boolean).join('&');
    const files = {
      composed: path.join(OUT, `${name}--composed@${DPR}x.png`),
      s0: path.join(OUT, `${name}--s0@${DPR}x.png`),
      side: path.join(OUT, `${name}--side@${DPR}x.png`),
    };
    try {
      const composed = await shoot(browser, base, files.composed, shot.hover, true);
      const s0 = await shoot(browser, `direction=s0&${base}`, files.s0, shot.hover, false);
      await sideBySide(browser, files.composed, files.s0, files.side, [`composed (real factories): ${name}`, `direction frame (#direction=s0): ${name}`]);
      const wrong = [composed, s0].filter((r) => r.state.theme !== theme || r.state.tier !== tier);
      const dirty = [...composed.errors, ...s0.errors];
      if (wrong.length || dirty.length) failed += 1;
      index.push({ name, fragment: base, composed: composed.state, s0: s0.state, hoverTook: shot.hover ? { composed: composed.hoverTook, s0: s0.hoverTook } : null, errors: dirty, files: Object.fromEntries(Object.entries(files).map(([k, f]) => [k, path.relative(OUT, f)])) });
      console.log(`${name}: ${wrong.length ? `NOT IN STATE (${JSON.stringify(wrong.map((r) => r.state))})` : 'ok'}${shot.hover ? ` (hover composed ${composed.hoverTook}, s0 ${s0.hoverTook})` : ''}${dirty.length ? ` ERRORS: ${dirty.slice(0, 3).join(' | ')}` : ''}`);
    } catch (error) {
      failed += 1;
      console.log(`${name}: FAILED ${error instanceof Error ? error.message.split('\n')[0] : error}`);
    }
  }
} finally {
  await browser.close();
}
writeFileSync(path.join(OUT, 'index.json'), `${JSON.stringify({ size: { width: W, height: H, dpr: DPR }, source: 'dist/meta.approve-test.html', shots: index }, null, 1)}\n`);
console.log(failed ? `${failed} shot(s) failed` : `all ${index.length} states captured in ${path.relative(prototypeDir, OUT)}`);
if (failed) process.exitCode = 1;
