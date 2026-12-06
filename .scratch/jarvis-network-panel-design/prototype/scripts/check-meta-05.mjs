/**
 * Ticket 05's checks, offline, in Playwright. Measured facts only, through the test hooks, never pixels.
 *
 * Spec revision 3 (D2, AC-2) removed L0.2 far-starfield and L0.3 nebula-veils: their rows (the
 * per-shell parallax on the far-starfield's asset page, the shells and veils per tier) are retired with
 * them (ticket 40), and this check now holds that both are gone. L0.4 shooting-star stays, redrawn by
 * ticket 33 as the signal packet: one lime voxel gliding a ground-grid line, high tier only, none under
 * reduced motion ([designed: 33], src/look/assets/l0-shooting-star.ts). In a test-only build that treats
 * L0.4 as approved (build-meta --approve, copied to dist/meta.approve-05.html), through window.metaPanel:
 *   - L0.2 and L0.3 are not composed: no asset, nothing drawn for them;
 *   - L0.4 is drawn for real, present, as a background entry, with no console error;
 *   - high tier, full motion: a glide started through its probe shows the packet;
 *   - low tier (#tier=low): a started glide shows nothing;
 *   - reduced motion: no packet over a watch of a second, and a started glide shows nothing;
 *   - the shipped dist/meta.html draws L0.4 as the registry says: its stand-in until the owner approves
 *     it at its version, its real factory once approved.
 *
 * Usage, from the prototype folder: node scripts/check-meta-05.mjs [--no-build]
 * It builds dist/meta.html and dist/meta.approve-05.html first, unless --no-build.
 */
import { execFileSync } from 'node:child_process';
import { copyFileSync } from 'node:fs';
import path from 'node:path';
import { launchBrowser, openAsset, prototypeDir } from './page.mjs';
import { describe, expectedMode, record } from './expected.mjs';

const IDS = ['l0-shooting-star'];
const CODES = ['L0.4'];
/** Removed by spec revision 3 (D2): must stay gone. */
const REMOVED = { 'L0.2': 'l0-far-starfield', 'L0.3': 'l0-nebula-veils' };
const TEST_PAGE = 'meta.approve-05';

if (!process.argv.includes('--no-build')) {
  const run = (...args) => execFileSync(process.execPath, args, { cwd: prototypeDir, stdio: 'inherit' });
  run('scripts/build-meta.mjs');
  run('scripts/build-meta.mjs', '--approve', IDS.join(','));
  // its own copy, so another check rebuilding meta.approve-test.html cannot change what this one reads
  copyFileSync(path.join(prototypeDir, 'dist', 'meta.approve-test.html'), path.join(prototypeDir, 'dist', `${TEST_PAGE}.html`));
}

let failed = 0;
/** @param {boolean} ok @param {string} what */
function verdict(ok, what) {
  if (!ok) failed += 1;
  console.log(`  ${ok ? 'PASS' : 'FAIL'}  ${what}`);
}
const clean = (o) => o.errors.length === 0 && o.requests.length === 0;
const dirt = (o) => [...o.errors, ...o.requests].join(' | ').slice(0, 300);

const browser = await launchBrowser();
try {
  // ---------- 2. the meta prototype ----------
  /** Opens a meta build, waits for ready and rest, and runs `inspect`. */
  const visit = async (id, fragment, reducedMotion, inspect) => {
    const opened = await openAsset(browser, id, { fragment, width: 1440, height: 900, reducedMotion });
    try {
      await opened.page.waitForFunction(() => window.metaPanel?.ready && window.metaPanel.atRest(), null, { timeout: 20_000 });
      await inspect(opened.page);
      return opened;
    } finally {
      await opened.context.close();
    }
  };
  const shown = (page, code) => page.evaluate((c) => window.metaPanel.drawables(c).filter((d) => d.visible).length, code);

  console.log('Meta prototype, test build treating L0.4 as approved');
  /** Starts a glide half way through (the factory's probe seam, as check-21/33), then reads whether the packet shows. */
  const glide = async (page) => {
    await page.evaluate(() => window.metaPanel.probe('L0.4').start());
    await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r(null)))));
    return shown(page, 'L0.4');
  };
  let assets = [];
  let high = -1;
  const full = await visit(TEST_PAGE, '', 'no-preference', async (page) => {
    assets = await page.evaluate(() => window.metaPanel.assets());
    high = await glide(page);
  });
  verdict(Object.entries(REMOVED).every(([code, id]) => !assets.some((a) => a.code === code || a.id === id)),
    'L0.2 far-starfield and L0.3 nebula-veils are gone (spec revision 3, D2): not composed, nothing drawn for them');
  for (const [i, code] of CODES.entries()) {
    const a = assets.find((each) => each.code === code);
    verdict(clean(full) && !!a && a.mode === 'real' && a.present && a.background && a.group === IDS[i] && a.tag === null && a.objects > 0,
      `${code} is drawn by its real factory, present as a background entry, group "${a?.group}"${clean(full) ? '' : `; ${dirt(full)}`}`);
  }
  verdict(high === 1, `high tier, full motion: a glide shows the packet (${high} drawn)`);

  let low = -1;
  const lowOpened = await visit(TEST_PAGE, 'tier=low', 'no-preference', async (page) => { low = await glide(page); });
  verdict(clean(lowOpened) && low === 0, `low tier: a glide shows no packet (${low} drawn)${clean(lowOpened) ? '' : `; ${dirt(lowOpened)}`}`);

  let reduced = { watched: -1, forced: -1 };
  const reducedOpened = await visit(TEST_PAGE, '', 'reduce', async (page) => {
    let most = 0;
    for (let k = 0; k < 10; k += 1) {
      most = Math.max(most, await shown(page, 'L0.4'));
      await page.waitForTimeout(100);
    }
    reduced = { watched: most, forced: await glide(page) };
  });
  verdict(clean(reducedOpened) && reduced.watched === 0 && reduced.forced === 0, `reduced motion: no packet over 1 s (${reduced.watched} drawn), nor when a glide is started (${reduced.forced})`);

  let shipped = [];
  await visit('meta', '', 'reduce', async (page) => {
    shipped = await page.evaluate(() => window.metaPanel.assets());
  });
  verdict(CODES.every((code) => { const a = shipped.find((each) => each.code === code); return a?.mode === expectedMode(code) && a.status === record(code).status && a.version === record(code).version; }),
    `the shipped dist/meta.html draws each as the registry says (${CODES.map((code) => `${describe(code)}: ${shipped.find((each) => each.code === code)?.mode}`).join(', ')})`);
} finally {
  await browser.close();
}
console.log(failed === 0 ? 'all checks pass' : `${failed} check(s) failed`);
if (failed > 0) process.exitCode = 1;
