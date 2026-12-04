/**
 * Ticket 05's checks (L0.2 far-starfield, L0.3 nebula-veils, L0.4 shooting-star), offline, in
 * Playwright. Measured facts only, through the test hooks, never pixels:
 *
 *   1. Parallax, on the far-starfield's asset page (window.assetPage.worldRotations): after an orbit
 *      drag, each shell has turned by a different angle, so the shells slide against each other.
 *   2. The meta prototype, in a test-only build that treats the three as approved
 *      (build-meta --approve, copied to dist/meta.approve-05.html), through window.metaPanel:
 *      - the three are drawn for real, present, as background entries, with no console error;
 *      - high tier: three star shells and the nebula veils drawn;
 *      - low tier (#tier=low): one star shell and no nebula;
 *      - reduced motion: no shooting star, over a watch of a second;
 *      - the shipped dist/meta.html draws each as the registry says: its stand-in until the owner
 *        approves it at its version, its real factory once approved.
 *
 * Usage, from the prototype folder: node scripts/check-meta-05.mjs [--no-build]
 * It builds dist/l0-far-starfield.html, dist/meta.html and dist/meta.approve-05.html first, unless --no-build.
 */
import { execFileSync } from 'node:child_process';
import { copyFileSync } from 'node:fs';
import path from 'node:path';
import { launchBrowser, openAsset, prototypeDir } from './page.mjs';
import { describe, expectedMode, record } from './expected.mjs';

const IDS = ['l0-far-starfield', 'l0-nebula-veils', 'l0-shooting-star'];
const CODES = ['L0.2', 'L0.3', 'L0.4'];
const TEST_PAGE = 'meta.approve-05';

if (!process.argv.includes('--no-build')) {
  const run = (...args) => execFileSync(process.execPath, args, { cwd: prototypeDir, stdio: 'inherit' });
  run('scripts/build.mjs', 'l0-far-starfield');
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
/** The angle (radians) between two [x, y, z, w] quaternions. */
const angle = (a, b) => 2 * Math.acos(Math.min(1, Math.abs(a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3])));

const browser = await launchBrowser();
try {
  // ---------- 1. parallax on the asset page ----------
  console.log('L0.2 far-starfield: per-shell parallax (asset page)');
  {
    const opened = await openAsset(browser, 'l0-far-starfield', { fragment: 'view=panel', reducedMotion: 'reduce' });
    try {
      const { page } = opened;
      const shells = () => page.evaluate(() => window.assetPage.worldRotations().filter((e) => e.name.startsWith('far-starfield:shell-')));
      const frames = () => page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(() => r(null))))));
      await frames();
      const before = await shells();
      // an orbit: drag across the canvas (orbit controls; no damping under reduced motion)
      await page.mouse.move(700, 450);
      await page.mouse.down();
      for (let x = 700; x >= 300; x -= 20) await page.mouse.move(x, 430);
      await page.mouse.up();
      await frames();
      const after = await shells();
      const turned = before.map((b, i) => ({ name: b.name.replace('far-starfield:shell-', ''), by: angle(b.quaternion, after[i].quaternion) }));
      const distinct = turned.every((a, i) => turned.every((b, j) => i === j || Math.abs(a.by - b.by) > 0.02));
      verdict(clean(opened) && before.length === 3 && distinct && turned.some((t) => t.by > 0.05),
        `after an orbit each shell turned by its own angle: ${turned.map((t) => `${t.name} ${t.by.toFixed(3)} rad`).join(', ')}${clean(opened) ? '' : `; ${dirt(opened)}`}`);
    } finally {
      await opened.context.close();
    }
  }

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

  console.log('Meta prototype, test build treating L0.2 to L0.4 as approved');
  let assets = [];
  let high = { shells: -1, veils: -1, streaks: -1 };
  const full = await visit(TEST_PAGE, '', 'no-preference', async (page) => {
    assets = await page.evaluate(() => window.metaPanel.assets());
    high = { shells: await shown(page, 'L0.2'), veils: await shown(page, 'L0.3'), streaks: (await page.evaluate(() => window.metaPanel.drawables('L0.4'))).length };
  });
  for (const [i, code] of CODES.entries()) {
    const a = assets.find((each) => each.code === code);
    verdict(clean(full) && !!a && a.mode === 'real' && a.present && a.background && a.group === IDS[i] && a.tag === null && a.objects > 0,
      `${code} is drawn by its real factory, present as a background entry, group "${a?.group}"${clean(full) ? '' : `; ${dirt(full)}`}`);
  }
  verdict(high.shells === 3 && high.veils >= 2 && high.veils <= 3 && high.streaks === 1,
    `high tier: ${high.shells} star shells, ${high.veils} nebula veils, ${high.streaks} streak mesh`);

  let low = { shells: -1, veils: -1 };
  const lowOpened = await visit(TEST_PAGE, 'tier=low', 'no-preference', async (page) => {
    low = { shells: await shown(page, 'L0.2'), veils: await shown(page, 'L0.3') };
  });
  verdict(clean(lowOpened) && low.shells === 1 && low.veils === 0, `low tier: ${low.shells} star shell, ${low.veils} nebula veils${clean(lowOpened) ? '' : `; ${dirt(lowOpened)}`}`);

  let reduced = { streak: -1, shells: -1 };
  const reducedOpened = await visit(TEST_PAGE, '', 'reduce', async (page) => {
    let most = 0;
    for (let k = 0; k < 10; k += 1) {
      most = Math.max(most, await shown(page, 'L0.4'));
      await page.waitForTimeout(100);
    }
    reduced = { streak: most, shells: await shown(page, 'L0.2') };
  });
  verdict(clean(reducedOpened) && reduced.streak === 0 && reduced.shells === 3, `reduced motion: no shooting star over 1 s (${reduced.streak} drawn), the stars still there (${reduced.shells} shells)`);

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
