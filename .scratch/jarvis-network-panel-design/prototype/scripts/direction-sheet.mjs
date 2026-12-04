/**
 * The direction sheet (ticket 03): build it to one offline file, check it, capture it.
 *
 *   node scripts/direction-sheet.mjs            build, check and capture
 *   node scripts/direction-sheet.mjs build      dist/direction-sheet.html only
 *   node scripts/direction-sheet.mjs check      offline, both themes: ready, no console error, no
 *                                               request, and the measured facts below
 *   node scripts/direction-sheet.mjs capture    captures/direction-sheet/<theme>--<W>x<H>.png
 *
 * The check reads the page's test hook (window.directionSheet), never pixels.
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { GLYPH_NAMES, PALETTE } from '../src/look/index.ts';
import { launchBrowser, openAsset, prototypeDir, settle } from './page.mjs';

const ID = 'direction-sheet';
const THEMES = ['dark', 'light'];
const SIZES = [{ width: 1440, height: 900 }];
const steps = process.argv.slice(2).filter((arg) => !arg.startsWith('--'));
const run = (step) => steps.length === 0 || steps.includes(step);
let failed = 0;

function build() {
  const vite = path.join(prototypeDir, 'node_modules', 'vite', 'bin', 'vite.js');
  const dist = path.join(prototypeDir, 'dist');
  const staging = path.join(dist, `.build-${ID}`);
  mkdirSync(dist, { recursive: true });
  execFileSync(process.execPath, [vite, 'build', '--logLevel', 'warn'], {
    cwd: prototypeDir,
    stdio: 'inherit',
    env: { ...process.env, ASSET: '', ENTRY: `pages/${ID}.html`, OUT_DIR: staging },
  });
  const out = path.join(dist, `${ID}.html`);
  renameSync(path.join(staging, 'pages', `${ID}.html`), out);
  rmSync(staging, { recursive: true, force: true });
  console.log(`built dist/${ID}.html  ${(statSync(out).size / 1024 / 1024).toFixed(2)} MB`);
}

function verdict(ok, what) {
  if (!ok) failed += 1;
  console.log(`  ${ok ? 'PASS' : 'FAIL'}  ${what}`);
}

async function check(browser) {
  const swatches = Object.keys(PALETTE.dark).length;
  for (const theme of THEMES) {
    for (const reducedMotion of ['no-preference', 'reduce']) {
      const opened = await openAsset(browser, ID, { fragment: `theme=${theme}`, reducedMotion });
      try {
        await settle(opened.page);
        const seen = await opened.page.evaluate(() => {
          const hook = window.directionSheet;
          return {
            ...hook,
            rootTheme: document.documentElement.dataset.theme,
            glyphItems: document.querySelectorAll('[data-glyph]').length,
            swatchItems: document.querySelectorAll('[data-swatch]').length,
            kindMargins: [...document.querySelectorAll('[data-swatch^="kind"]')].map((el) => Number(el.getAttribute('data-delta-e'))),
            overflow: document.documentElement.scrollWidth > document.documentElement.clientWidth,
          };
        });
        const clean = opened.errors.length === 0 && opened.requests.length === 0;
        const label = `${theme}${reducedMotion === 'reduce' ? ', reduced motion' : ''}`;
        verdict(clean, `${label}: opens offline, ready, no console error, no request${clean ? '' : `: ${[...opened.errors, ...opened.requests].join(' | ').slice(0, 300)}`}`);
        verdict(seen.theme === theme && seen.rootTheme === theme, `${label}: the page is in the ${theme} theme`);
        verdict(seen.reduced === (reducedMotion === 'reduce'), `${label}: reads the reader's motion preference`);
        verdict(seen.swatches === swatches && seen.swatchItems === swatches, `${label}: shows all ${swatches} palette colours (${seen.swatchItems})`);
        verdict(
          seen.glyphItems === GLYPH_NAMES.length && JSON.stringify(seen.glyphCells) === JSON.stringify(GLYPH_NAMES),
          `${label}: shows all ${GLYPH_NAMES.length} glyphs (${seen.glyphItems})`,
        );
        verdict(seen.kindMargins.length === 10 && seen.kindMargins.every((d) => d >= 20), `${label}: every kind colour sits ΔE 20 or more from the decision classes (least ${Math.min(...seen.kindMargins).toFixed(1)})`);
        verdict(seen.bloom.stages === 2 && seen.bloom.selected === 8 && seen.bloom.layer === 11 && seen.drawCalls > 0, `${label}: two bloom stages, ${seen.bloom.selected} objects on bloom layer ${seen.bloom.layer}, ${seen.drawCalls} draw calls`);
        verdict(seen.meanderTiles > 3, `${label}: the meander tiles (${seen.meanderTiles} periods)`);
        verdict(!seen.overflow, `${label}: no horizontal overflow`);
      } finally {
        await opened.context.close();
      }
    }
  }
  // The theme switch drives the fragment and the page.
  const opened = await openAsset(browser, ID, { fragment: 'theme=dark' });
  try {
    await opened.page.getByRole('group', { name: 'Theme' }).getByRole('button', { name: 'Light' }).click();
    await opened.page.waitForFunction(() => window.directionSheet.theme === 'light');
    const pressed = await opened.page.getByRole('button', { name: 'Light' }).getAttribute('aria-pressed');
    verdict(pressed === 'true' && opened.errors.length === 0, 'the theme switch turns the sheet light, with no console error');
  } finally {
    await opened.context.close();
  }
}

async function capture(browser) {
  const outDir = path.join(prototypeDir, 'captures', ID);
  mkdirSync(outDir, { recursive: true });
  for (const theme of THEMES) {
    for (const { width, height } of SIZES) {
      const opened = await openAsset(browser, ID, { fragment: `theme=${theme}`, width, height, reducedMotion: 'reduce' });
      try {
        await settle(opened.page);
        const png = await opened.page.screenshot({ fullPage: true, timeout: 60_000 });
        if (opened.errors.length > 0 || opened.requests.length > 0) throw new Error([...opened.errors, ...opened.requests].join(' | ').slice(0, 300));
        const file = path.join(outDir, `${theme}--${width}x${height}.png`);
        writeFileSync(file, png);
        console.log(`${path.relative(prototypeDir, file)}  ${Math.round(statSync(file).size / 1024)} kB`);
      } catch (error) {
        failed += 1;
        console.log(`${theme} ${width}x${height}: FAILED  ${String(error).split('\n')[0]}`);
      } finally {
        await opened.context.close();
      }
    }
  }
}

if (run('build')) build();
if (run('check') || run('capture')) {
  const browser = await launchBrowser();
  try {
    if (run('check')) {
      console.log(`${ID}: check`);
      await check(browser);
    }
    if (run('capture')) await capture(browser);
  } finally {
    await browser.close();
  }
}
if (run('check')) console.log(failed === 0 ? 'all checks pass' : `${failed} check(s) failed`);
if (failed > 0) process.exitCode = 1;
