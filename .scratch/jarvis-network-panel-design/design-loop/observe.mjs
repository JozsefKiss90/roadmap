/**
 * The design loop's stage 5 (observe) for the HUD restyle (redesign spec D16, D17 step 9): Playwright
 * captures and measures of the Jarvis LAYOUT build, where the real faces (JetBrains Mono, Unbounded)
 * are present. For judging and for the pass record, never for assertions.
 *
 *   views      rest, hover-card (a star hovered), legend (open), tier-hover (the T3 chip hovered),
 *              focus-control (keyboard focus on a control, by Tab)
 *   at         1440 and 1024 px wide, dark and light page theme; the centre region alone
 *   measures   chip boxes and their overlaps, the smallest text, the faces in use, the contrast ratio of
 *              every HUD text colour against its glass, the console
 *
 * Usage, from the prototype folder, after node layout/build.mjs:
 *   node ../design-loop/observe.mjs --pass <n> [--file dist/jarvis-layout.next.html] [--out <dir>] [--no-shots]
 * It writes pass-<n>-<view>-<width>-<theme>.png and pass-<n>-measures.json into the design-loop folder (or --out).
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const proto = path.resolve(here, '..', 'prototype');
const { launchBrowser } = await import(pathToFileURL(path.join(proto, 'scripts', 'page.mjs')).href);
const { PALETTE } = await import(pathToFileURL(path.join(proto, 'src', 'look', 'index.ts')).href);

const arg = (name, fallback) => { const at = process.argv.indexOf(name); return at >= 0 ? process.argv[at + 1] : fallback; };
const pass = arg('--pass', '0');
const file = path.resolve(proto, arg('--file', 'dist/jarvis-layout.next.html'));
const out = path.resolve(arg('--out', here));
const shots = !process.argv.includes('--no-shots');
mkdirSync(out, { recursive: true });

/** What a glass is judged over: the void (nominal), and the brightest mark a chip can sit on (worst case). */
const BACKDROPS = { nominal: PALETTE.dark.cyberVoid, worst: PALETTE.dark.toolGreenCore };

/** In the page: every HUD text's colour, the fill under it, and the two contrast ratios. */
function measure(backdrops) {
  const parse = (text) => {
    const nums = (text.match(/-?[\d.]+(?:e-?\d+)?%?/g) ?? []).map((n) => (n.endsWith('%') ? parseFloat(n) / 100 : parseFloat(n)));
    if (text.startsWith('color(')) return { r: nums[0], g: nums[1], b: nums[2], a: nums[3] ?? 1 };
    return { r: nums[0] / 255, g: nums[1] / 255, b: nums[2] / 255, a: nums[3] ?? 1 };
  };
  const hex = (h) => ({ r: parseInt(h.slice(1, 3), 16) / 255, g: parseInt(h.slice(3, 5), 16) / 255, b: parseInt(h.slice(5, 7), 16) / 255, a: 1 });
  const over = (top, under) => ({ r: top.r * top.a + under.r * (1 - top.a), g: top.g * top.a + under.g * (1 - top.a), b: top.b * top.a + under.b * (1 - top.a), a: 1 });
  const lin = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  const lum = (c) => 0.2126 * lin(c.r) + 0.7152 * lin(c.g) + 0.0722 * lin(c.b);
  const ratio = (a, b) => { const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x); return (hi + 0.05) / (lo + 0.05); };
  /** The fills under an element, nearest first, up to its overlay: its own background, or its ::before's. */
  const fills = (el, root) => {
    const list = [];
    for (let at = el; at; at = at.parentElement) {
      for (const pseudo of [null, '::before']) {
        const cs = getComputedStyle(at, pseudo);
        if (pseudo && (cs.content === 'none' || cs.content === 'normal')) continue;
        const c = parse(cs.backgroundColor);
        if (c.a > 0.01 && Number(cs.opacity) > 0.01) list.push({ ...c, a: c.a * (pseudo ? Number(cs.opacity) : 1) });
      }
      if (at === root) break;
    }
    return list;
  };
  const OVERLAYS = { 'L2.4': '.g-label[data-focus]', 'L2.5': '.g-label[data-wedge="notes"]', 'L8.3': '.g-hover', 'L8.4': '.g-legend', 'L8.5': '.g-ctl', 'L8.6': '.g-word', 'L8.7': '.g-hint', focusLabel: '.g-focus' };
  const rows = [];
  let minText = Infinity;
  for (const [code, selector] of Object.entries(OVERLAYS)) {
    for (const root of document.querySelectorAll(`[data-region=centre] ${selector}`)) {
      if (root.hidden || getComputedStyle(root).display === 'none') continue;
      for (const el of [root, ...root.querySelectorAll('*')]) {
        if (el.closest('svg')) continue;
        if (![...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) continue;
        const cs = getComputedStyle(el);
        if (cs.display === 'none' || cs.visibility === 'hidden') continue;
        const px = parseFloat(cs.fontSize);
        minText = Math.min(minText, px);
        const ink = parse(cs.color);
        const stack = fills(el, root);
        const result = {};
        for (const [name, backdrop] of Object.entries(backdrops)) {
          let bg = hex(backdrop);
          for (const fill of [...stack].reverse()) bg = over(fill, bg);
          result[name] = Math.round(ratio(over(ink, bg), bg) * 100) / 100;
        }
        const what = `${code} ${el === root ? '' : (el.className && typeof el.className === 'string' ? '.' + el.className.split(' ')[0] : el.tagName.toLowerCase())}`.trim();
        const key = `${what}|${cs.color}|${stack.length}`;
        if (!rows.some((r) => r.key === key)) rows.push({ key, what, text: el.textContent.trim().slice(0, 24), px, weight: cs.fontWeight, face: cs.fontFamily.split(',')[0].replace(/["']/g, ''), colour: cs.color, glass: stack.length > 0, ...result });
      }
    }
  }
  const box = (el) => { const r = el.getBoundingClientRect(); return { x: +r.x.toFixed(1), y: +r.y.toFixed(1), w: +r.width.toFixed(1), h: +r.height.toFixed(1) }; };
  const stage = box(document.querySelector('[data-region=centre] .stagebody'));
  const rel = (b) => ({ ...b, x: +(b.x - stage.x).toFixed(1), y: +(b.y - stage.y).toFixed(1) });
  const chips = [...document.querySelectorAll('[data-region=centre] .g-label')].map((el) => ({ id: el.dataset.wedge, ...rel(box(el)) }));
  const others = Object.fromEntries(['.g-hint', '.g-word', '.g-ctl', '.g-legend', '.g-hover.show'].map((s) => { const el = document.querySelector(`[data-region=centre] ${s}`); return [s, el && !el.hidden && !el.classList.contains('gone') ? rel(box(el)) : null]; }));
  const area = (a, b) => Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));
  const overlaps = [];
  chips.forEach((a, i) => {
    chips.slice(i + 1).forEach((b) => { const k = area(a, b); if (k > 0) overlaps.push({ a: a.id, b: b.id, px2: Math.round(k) }); });
    for (const [s, b] of Object.entries(others)) { if (!b) continue; const k = area(a, b); if (k > 0) overlaps.push({ a: a.id, b: s, px2: Math.round(k) }); }
  });
  return {
    stage: { w: stage.w, h: stage.h }, chips, others, overlaps, minText,
    faces: { mono: document.fonts.check('11px "JetBrains Mono"'), display: document.fonts.check('800 40px "Unbounded"'), loaded: [...document.fonts].filter((f) => f.status === 'loaded').map((f) => f.family.replace(/["']/g, '')) },
    contrast: rows.map(({ key, ...row }) => row),
  };
}

async function hoverStar(page) {
  const star = await page.evaluate(() => {
    const h = window.metaPanel;
    return h.free().elements.filter((e) => e.kind === 'tool' && e.base > 0.1).map((e) => ({ id: e.id, at: h.screenOf(e.id) }))
      .find((e) => e.at.canvasX > 380 && e.at.canvasY > 200 && h.pickAt(e.at.canvasX, e.at.canvasY) === e.id && document.elementFromPoint(e.at.x, e.at.y)?.tagName === 'CANVAS');
  });
  await page.mouse.move(star.at.x, star.at.y);
  await page.waitForSelector('.g-hover.show');
}
const VIEWS = [
  ['rest', '', null],
  ['hover-card', '', hoverStar],
  ['legend', 'legend=on', null],
  ['tier-hover', '', async (page) => { await page.locator('.g-label[data-focus="T3"]').hover(); }],
  ['focus-control', '', async (page) => { await page.locator('.g-ctl [data-set="cat=dim"]').focus(); await page.keyboard.press('Tab'); }],
];
const scales = (width, theme, view) => (width === 1440 && theme === 'dark' && (view === 'legend' || view === 'tier-hover') ? [1, 2] : [1]);

const record = { pass: Number(pass), file: path.relative(proto, file), backdrops: BACKDROPS, views: [], errors: 0 };
const browser = await launchBrowser();
try {
  for (const width of [1440, 1024]) for (const theme of ['dark', 'light']) for (const [view, fragment, act] of VIEWS) for (const scale of scales(width, theme, view)) {
    const context = await browser.newContext({ viewport: { width, height: 900 }, deviceScaleFactor: scale, reducedMotion: 'reduce', offline: true });
    const page = await context.newPage();
    const errors = [];
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
    page.on('pageerror', (e) => errors.push(e.message));
    const url = new URL(pathToFileURL(file).href);
    url.hash = [theme === 'dark' ? 'theme=dark' : '', fragment].filter(Boolean).join('&');
    await page.goto(url.href);
    await page.waitForSelector('html[data-ready="true"]', { state: 'attached', timeout: 30_000 });
    await page.waitForFunction(() => window.metaPanel?.ready && window.metaPanel.atRest(), null, { timeout: 30_000 });
    await page.evaluate(() => document.fonts.ready);
    // the region to the top of the viewport first, clear of the fixed prototype bar: a hover that had to scroll
    // the page, or a screenshot that did, would move the panel from under the pointer and drop the hover
    await page.evaluate(() => document.querySelector('[data-region=centre]').scrollIntoView({ block: 'start' }));
    if (act) await act(page);
    await page.waitForFunction(() => window.metaPanel.atRest(), null, { timeout: 30_000 });
    await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r(null)))));
    const name = `pass-${pass}-${view}-${width}-${theme}${scale > 1 ? '@2x' : ''}.png`;
    const clip = await page.evaluate(() => { const r = document.querySelector('[data-region=centre]').getBoundingClientRect(); return { x: r.x, y: r.y, width: r.width, height: Math.min(r.height, innerHeight - r.y) }; });
    if (shots) await page.screenshot({ path: path.join(out, name), clip });
    if (scale === 1) record.views.push({ view, viewport: `${width}x900`, theme, image: name, errors, ...(await page.evaluate(measure, BACKDROPS)) });
    record.errors += errors.length;
    await context.close();
    console.log(`${name}${errors.length ? `  ${errors.length} console error(s): ${errors[0].slice(0, 120)}` : ''}`);
  }
} finally {
  await browser.close();
}
writeFileSync(path.join(out, `pass-${pass}-measures.json`), JSON.stringify(record, null, 1) + '\n');
console.log(`pass-${pass}-measures.json: ${record.views.length} views, ${record.errors} console error(s)`);
