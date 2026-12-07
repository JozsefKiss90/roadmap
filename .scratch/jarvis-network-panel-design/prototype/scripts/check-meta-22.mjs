/**
 * L9.7 light-scene (the owner's request of 2026-12-07: "a version with a light mode … inverting the colour
 * of the background, backdrop grid and HUD"), offline, in Playwright. check-meta-21 holds the redesign's
 * dark scene in both page themes and leaves L9.7 out of its build (ids-21.mjs MODES); this check builds
 * with every asset real and L9.7 on (dist/meta.approve-22.html), and holds:
 *   - the dark page theme keeps the dark scene and the dark HUD;
 *   - the light page theme paints the scene in the light theme: the panel reports it, the stage carries
 *     data-scene=light, the void reads as the light palette's paper, and the HUD resolves the light roles;
 *   - every HUD text holds WCAG AA (4.5:1) against its glass over the paper;
 *   - the theme switch goes both ways live, with no console error;
 *   - the shipped dist/meta.html draws the light scene in the light page theme: the owner approved L9.7 with layout v3 (2026-12-07).
 *
 * Usage, from the prototype folder: node scripts/check-meta-22.mjs [--no-build]
 * It builds dist/meta.html and dist/meta.approve-22.html first, unless --no-build.
 */
import { execFileSync } from 'node:child_process';
import { copyFileSync } from 'node:fs';
import path from 'node:path';
import { launchBrowser, openAsset, PANEL, prototypeDir, settle } from './page.mjs';
import { allIds } from './ids-21.mjs';
import { PALETTE } from '../src/look/palette.ts';

const TEST_PAGE = 'meta.approve-22';
const AA = 4.5;

if (!process.argv.includes('--no-build')) {
  const run = (...args) => execFileSync(process.execPath, args, { cwd: prototypeDir, stdio: 'inherit' });
  run('scripts/build-meta.mjs');
  run('scripts/build-meta.mjs', '--approve', [...allIds(), 'l9-light-scene'].join(','));
  copyFileSync(path.join(prototypeDir, 'dist', 'meta.approve-test.html'), path.join(prototypeDir, 'dist', `${TEST_PAGE}.html`));
}

let failed = 0;
/** @param {boolean} ok @param {string} what */
function verdict(ok, what) {
  if (!ok) failed += 1;
  console.log(`  ${ok ? 'PASS' : 'FAIL'}  ${what}`);
}
const clean = (/** @type {any} */ o) => o.errors.length === 0 && o.requests.length === 0;
const dirt = (/** @type {any} */ o) => [...o.errors, ...o.requests].join(' | ').slice(0, 300);
const channels = (/** @type {string} */ hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

/** What the page shows of the scene theme and the HUD's roles, read in the page. */
function read() {
  const stage = document.querySelector('.stagebody');
  const ctl = document.querySelector('.g-ctl');
  const css = ctl ? getComputedStyle(ctl) : null;
  return {
    scene: window.metaPanel.motion().scene,
    stage: stage?.dataset.scene ?? null,
    glass: css?.getPropertyValue('--hud-glass').trim().toUpperCase() ?? null,
    text: css?.getPropertyValue('--hud-text').trim().toUpperCase() ?? null,
  };
}

/**
 * Every text-bearing element of the HUD (`.hud`, `.g-labels`) with its ink and the colour under it: the
 * fills of its ancestors up to the overlay, composited over `paper`. WCAG contrast of the ink over that.
 */
function contrast(/** @type {string} */ paper) {
  // the legacy colour functions give 0 to 255; color-mix() computes to color(srgb r g b / a), its channels in 0 to 1
  const parse = (/** @type {string} */ c) => {
    const m = c.match(/[\d.]+/g)?.map(Number) ?? [0, 0, 0, 0];
    const k = c.startsWith('color(') ? 255 : 1;
    return [m[0] * k, m[1] * k, m[2] * k, m.length > 3 ? m[3] : 1];
  };
  const over = (/** @type {number[]} */ top, /** @type {number[]} */ bottom) => [0, 1, 2].map((i) => top[i] * top[3] + bottom[i] * (1 - top[3]));
  const lin = (/** @type {number} */ c) => { c /= 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
  const lum = (/** @type {number[]} */ c) => 0.2126 * lin(c[0]) + 0.7152 * lin(c[1]) + 0.0722 * lin(c[2]);
  const ratio = (/** @type {number[]} */ a, /** @type {number[]} */ b) => { const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x); return (hi + 0.05) / (lo + 0.05); };
  const base = [1, 3, 5].map((i) => parseInt(paper.slice(i, i + 2), 16));
  const out = [];
  for (const root of document.querySelectorAll('.hud, .g-labels')) {
    if (root.hidden) continue;
    for (const el of root.querySelectorAll('*')) {
      if (![...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) continue;
      const cs = getComputedStyle(el);
      if (cs.display === 'none' || cs.visibility === 'hidden' || el.closest('[hidden]')) continue;
      const fills = [];
      for (let at = el; at; at = at.parentElement) {
        const fill = parse(getComputedStyle(at).backgroundColor);
        if (fill[3] > 0) fills.push(fill);
        if (at === root) break;
      }
      let bg = base;
      for (const fill of fills.reverse()) bg = over(fill, bg);
      const ink = parse(cs.color);
      out.push({ what: `${el.tagName.toLowerCase()}.${[...el.classList].join('.')}`, sample: el.textContent.trim().slice(0, 18), ratio: Math.round(ratio(over(ink, bg), bg) * 100) / 100 });
    }
  }
  return out;
}

const browser = await launchBrowser();
try {
  /** Opens a build, waits for ready and rest, and runs `inspect`. */
  const visit = async (/** @type {string} */ id, /** @type {string} */ fragment, /** @type {(page: any) => Promise<void>} */ inspect) => {
    const opened = await openAsset(browser, id, { fragment, width: 1440, height: 900, reducedMotion: 'reduce' });
    try {
      await opened.page.waitForFunction(() => window.metaPanel?.ready && window.metaPanel.atRest(), null, { timeout: 20_000 });
      await inspect(opened.page);
      return opened;
    } finally {
      await opened.context.close();
    }
  };
  /** One pixel of the region, past its header at the top left: only the void and its grid are drawn there. */
  const corner = async (/** @type {any} */ page) => {
    const box = await page.locator(PANEL).boundingBox();
    const shot = await page.screenshot({ clip: { x: box.x + 4, y: box.y + 44, width: 1, height: 1 }, type: 'png' });
    return page.evaluate(async (/** @type {string} */ b64) => {
      const img = new Image();
      img.src = `data:image/png;base64,${b64}`;
      await img.decode();
      const c = document.createElement('canvas');
      c.width = c.height = 1;
      const g = c.getContext('2d');
      g.drawImage(img, 0, 0);
      return [...g.getImageData(0, 0, 1, 1).data.slice(0, 3)];
    }, shot.toString('base64'));
  };
  const near = (/** @type {number[]} */ a, /** @type {number[]} */ b, tol = 14) => a.every((v, i) => Math.abs(v - b[i]) <= tol);

  console.log('Meta prototype, test build with every asset real and L9.7 light-scene on');
  /** @type {any} */ let dark = null, light = null, paperAt = null, voidAt = null, texts = [];
  const darkOpened = await visit(TEST_PAGE, 'state=mock&theme=dark&legend=on', async (page) => {
    dark = await page.evaluate(read);
    voidAt = await corner(page);
  });
  verdict(clean(darkOpened) && dark.scene.approved && dark.scene.theme === 'dark' && dark.stage === 'dark',
    `the dark page theme keeps the dark scene (scene ${dark.scene.theme}, stage data-scene ${dark.stage})${clean(darkOpened) ? '' : `; ${dirt(darkOpened)}`}`);
  verdict(dark.glass === PALETTE.dark.hudIceGlass && dark.text === PALETTE.dark.hudIceText,
    `the dark page theme keeps the dark HUD: --hud-glass ${dark.glass}, --hud-text ${dark.text} (${PALETTE.dark.hudIceGlass}, ${PALETTE.dark.hudIceText})`);
  verdict(near(voidAt, channels(PALETTE.dark.spaceVoid), 24), `the dark scene's corner is the void: [${voidAt}] (${PALETTE.dark.spaceVoid})`);

  const lightOpened = await visit(TEST_PAGE, 'state=mock&theme=light&legend=on', async (page) => {
    light = await page.evaluate(read);
    paperAt = await corner(page);
    texts = await page.evaluate(contrast, PALETTE.light.spaceVoid);
  });
  verdict(clean(lightOpened) && light.scene.theme === 'light' && light.scene.page === 'light' && light.stage === 'light',
    `the light page theme paints the light scene (scene ${light.scene.theme}, stage data-scene ${light.stage})${clean(lightOpened) ? '' : `; ${dirt(lightOpened)}`}`);
  // the grade's vignette (L9.2) darkens the corner a little in both themes: the same tolerance as the void's
  verdict(near(paperAt, channels(PALETTE.light.spaceVoid), 24), `the light scene's corner is paper, not the void: [${paperAt}] (${PALETTE.light.spaceVoid})`);
  verdict(light.glass === PALETTE.light.hudIceGlass && light.text === PALETTE.light.hudIceText,
    `the HUD over the light scene resolves the light roles: --hud-glass ${light.glass}, --hud-text ${light.text} (${PALETTE.light.hudIceGlass}, ${PALETTE.light.hudIceText})`);
  const low = texts.filter((/** @type {any} */ t) => t.ratio < AA);
  const worst = [...texts].sort((a, b) => a.ratio - b.ratio)[0];
  verdict(texts.length >= 20 && low.length === 0,
    `every HUD text holds WCAG AA (${AA}:1) against its glass over the paper: ${texts.length} texts, lowest ${worst?.ratio}:1 (${worst?.what} "${worst?.sample}")${low.length ? `; below: ${low.slice(0, 6).map((/** @type {any} */ t) => `${t.what} "${t.sample}" ${t.ratio}`).join('; ')}` : ''}`);

  /** @type {any} */ let there = null, back = null;
  const toggled = await visit(TEST_PAGE, 'state=mock&theme=dark', async (page) => {
    await page.locator('[data-set="theme=light"]').click();
    await settle(page);
    there = await page.evaluate(read);
    await page.locator('[data-set="theme=dark"]').click();
    await settle(page);
    back = await page.evaluate(read);
  });
  verdict(clean(toggled) && there.scene.theme === 'light' && there.stage === 'light' && back.scene.theme === 'dark' && back.stage === 'dark' && back.glass === PALETTE.dark.hudIceGlass,
    `the switch goes both ways live: dark to light (${there.scene.theme}, ${there.stage}) and back (${back.scene.theme}, ${back.stage})${clean(toggled) ? '' : `; ${dirt(toggled)}`}`);

  /** @type {any} */ let shipped = null;
  await visit('meta', 'state=mock&theme=light', async (page) => { shipped = await page.evaluate(read); });
  verdict(shipped.scene.approved && shipped.scene.theme === 'light' && shipped.stage === 'light',
    `the shipped dist/meta.html draws the light scene in the light page theme: L9.7 approved with layout v3 (approved ${shipped.scene.approved}, scene ${shipped.scene.theme})`);
} finally {
  await browser.close();
}
console.log(failed === 0 ? 'all checks pass' : `${failed} check(s) failed`);
if (failed > 0) process.exitCode = 1;
