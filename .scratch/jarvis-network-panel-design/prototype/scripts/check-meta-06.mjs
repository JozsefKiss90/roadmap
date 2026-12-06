/**
 * Ticket 06's checks: the L1 atmosphere inside the meta prototype, offline, in Playwright. Measured
 * facts only, read through the page's test hook (window.metaPanel, and each asset's own report through
 * metaPanel.probe and metaPanel.assetState), never pixels.
 *
 * Spec revision 3 redrew or removed every entry this check was written for (ticket 40 rewrote it):
 *   - L1.1 disc-dust (removed by the owner, 2026-12-04) and L1.2 galaxy-fog (removed by spec revision 3,
 *     D2) must stay gone. The fog rows (zero density in the centre, the cards, the low-tier card) are
 *     retired with L1.2;
 *   - L1.3 ambient-glow is the direction frame's platform (D8, ticket 33): one translucent face under
 *     the plane, no lights and no motion ([designed: 33]);
 *   - L1.4 rim-glow is the tier stacks (D9, ruling R2, ticket 34): one voxel per implemented tool on
 *     each tier, in a band between the two orbits; hovering a tier lights its stack ([designed: 34]),
 *     where v1 tinted the arch's arc. The stacks hold still in both motion settings ([designed: 34]).
 * What did not change is held as before: both are drawn for real at the registry's status and version,
 * every other asset as the registry says, nothing of L1 inside the reserved centre, the hover follows
 * the pointer and leaving the panel clears it, in both motion settings.
 *
 * It builds the test-only dist/meta.approve-test.html with the L1 assets treated as approved (never
 * dist/meta.html), unless --no-build.
 *
 * Usage, from the prototype folder: node scripts/check-meta-06.mjs [--no-build]
 */
import { execFileSync } from 'node:child_process';
import mock from '../src/data/mock.json' with { type: 'json' };
import { launchBrowser, openAsset, prototypeDir } from './page.mjs';
import { expectedMode, record } from './expected.mjs';
import { RADII } from '../src/layout/index.ts';

const L1 = ['l1-ambient-glow', 'l1-rim-glow'];
const CODES = ['L1.3', 'L1.4'];
/** Removed: L1.1 by the owner (2026-12-04), L1.2 by spec revision 3 (D2). */
const REMOVED = { 'L1.1': 'l1-disc-dust', 'L1.2': 'l1-galaxy-fog' };

if (!process.argv.includes('--no-build')) {
  execFileSync(process.execPath, ['scripts/build-meta.mjs', '--approve', L1.join(',')], { cwd: prototypeDir, stdio: 'inherit' });
}

/** Each tier's implemented tools in the mock data, read here in Node. */
const DONE = {};
for (const tool of mock.tools) DONE[tool.tier] = (DONE[tool.tier] ?? 0) + (mock.mock.status[tool.id] === 'implemented' ? 1 : 0);

let failed = 0;
/** @param {boolean} ok @param {string} what */
function verdict(ok, what) {
  if (!ok) failed += 1;
  console.log(`  ${ok ? 'PASS' : 'FAIL'}  ${what}`);
}
const clean = (o) => o.errors.length === 0 && o.requests.length === 0;
const dirt = (o) => [...o.errors, ...o.requests].join(' | ').slice(0, 300);
const frame = (page) => page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r(null)))));
const wait = (page, ms) => page.evaluate((t) => new Promise((r) => setTimeout(r, t)), ms);

const browser = await launchBrowser();
/** Opens the test build, waits for ready and rest, runs `inspect`, closes it, and returns its console. */
async function visit(fragment, inspect, { reducedMotion = 'reduce' } = {}) {
  const opened = await openAsset(browser, 'meta.approve-test', { fragment, width: 1440, height: 900, reducedMotion });
  try {
    await opened.page.waitForFunction(() => window.metaPanel?.ready && window.metaPanel.atRest(), null, { timeout: 15_000 });
    await inspect(opened.page);
    return opened;
  } finally {
    await opened.context.close();
  }
}

try {
  // ---------- 1. the real assets, in the panel ----------
  console.log('The L1 assets, treated as approved (test build)');
  let assets = [], violations = [], heights = {}, probes = {}, states = {}, removedProbes = {};
  const first = await visit('', async (page) => {
    await frame(page);
    ({ assets, violations, heights, probes, states, removedProbes } = await page.evaluate(([codes, removed]) => ({
      assets: window.metaPanel.assets(),
      violations: window.metaPanel.centreViolations(),
      heights: Object.fromEntries(codes.map((c) => [c, window.metaPanel.heights(c)])),
      probes: Object.fromEntries(codes.map((c) => [c, window.metaPanel.probe(c) ?? null])),
      states: Object.fromEntries(codes.map((c) => [c, window.metaPanel.assetState(c) ?? null])),
      removedProbes: Object.fromEntries(removed.map((c) => [c, window.metaPanel.probe(c) ?? null])),
    }), [CODES, Object.keys(REMOVED)]));
  });
  verdict(clean(first), `reaches ready offline with no console error and no request${clean(first) ? '' : `: ${dirt(first)}`}`);
  const l1 = assets.filter((a) => CODES.includes(a.code));
  verdict(l1.length === 2 && l1.every((a) => a.mode === 'real' && a.present && a.group === a.id && a.tag === null && a.status === record(a.code).status && a.version === record(a.code).version),
    `L1.3 and L1.4 draw their real factories (${l1.map((a) => `${a.code} ${a.mode}, ${a.status} at ${a.version}`).join('; ')}), status and version as the registry has them`);
  verdict(assets.filter((a) => a.drawnBy === 'three' && !CODES.includes(a.code)).every((a) => a.mode === expectedMode(a.code, L1)), 'every other 3D asset is drawn as the registry says (stand-in until approved)');
  verdict(!violations.some((v) => CODES.includes(v.code)), `no L1 asset draws a vertex inside the reserved centre${violations.length ? ` (violations: ${JSON.stringify(violations)})` : ''}`);

  // ---------- 2. removed entries stay gone ----------
  console.log('L1.1 disc-dust and L1.2 galaxy-fog (removed)');
  verdict(Object.entries(REMOVED).every(([code, id]) => !assets.some((a) => a.code === code || a.id === id) && removedProbes[code] === null),
    `L1.1 disc-dust and L1.2 galaxy-fog are gone: not in the registry the page reads, nothing drawn for them (probes ${JSON.stringify(removedProbes)})`);

  // ---------- 3. L1.3: the platform (D8) ----------
  console.log('L1.3 ambient-glow (the platform, D8)');
  const passes = probes['L1.3']?.look?.passes ?? [];
  const face = passes.find((p) => p.name === 'ambient-glow:platform');
  verdict(!!face && face.transparent && face.depthWrite === false && face.bloom === 'none',
    `the platform is one translucent face, no depth write, off the bloom layer (D5, D8): ${JSON.stringify(face && { opacity: face.opacity, depthWrite: face.depthWrite, bloom: face.bloom })}`);
  verdict(heights['L1.3']?.vertices > 0 && heights['L1.3'].max < 0, `the platform lies under the plane, so every mark stands on it (y ${heights['L1.3']?.min?.toFixed(3)} to ${heights['L1.3']?.max?.toFixed(3)})`);
  verdict(passes.filter((p) => p.role === 'host' && p.transparent && /platform/.test(p.name)).length === 1, 'one platform face, no lights or breathing layer of its own ([designed: 33])');

  // ---------- 4. L1.4: the tier stacks (D9, R2) ----------
  console.log('L1.4 rim-glow (the tier stacks, D9 and R2)');
  const stacks = states['L1.4']?.stacks ?? {};
  verdict(Object.entries(DONE).every(([tier, n]) => stacks[tier]?.count === n) && probes['L1.4']?.cubes === Object.values(DONE).reduce((a, b) => a + b, 0),
    `one cube per implemented tool on each tier (${Object.entries(stacks).map(([t, s]) => `${t} ${s.count}`).join(', ')}; mock data ${Object.entries(DONE).map(([t, n]) => `${t} ${n}`).join(', ')})`);
  verdict(heights['L1.4']?.vertices > 0 && heights['L1.4'].min >= 0 && heights['L1.4'].min < 0.005, `the stacks stand on the plane, nothing below it (lowest y ${heights['L1.4']?.min?.toFixed(4)})`);
  const r = states['L1.4']?.radius;
  verdict(r > RADII.halos[0] && r < RADII.halos[1] && r > RADII.cellOuter, `they stand between the two orbits, clear of the cluster gems (r ${r}, orbits ${RADII.halos.join(' and ')})`);
  verdict(Object.values(stacks).every((x) => x.light === 0), 'with no hover, no stack is lit');
  for (const mode of ['reduce', 'no-preference']) {
    const seen = [];
    const hovered = await visit('', async (page) => {
      for (const tier of ['T3', 'T5']) {
        await page.locator(`.g-label[data-focus="${tier}"]`).hover();
        // the tier light eases in full motion (states.ts): wait until it has settled on this tier alone
        await page.waitForFunction((t) => Object.entries(window.metaPanel.assetState('L1.4').stacks).every(([id, x]) => (id === t ? x.light > 0 : x.light === 0)), tier, { timeout: 5000 }).catch(() => {});
        await frame(page);
        seen.push(await page.evaluate(() => ({ tierHover: window.metaPanel.state().tierHover, stacks: window.metaPanel.assetState('L1.4').stacks })));
      }
      await page.mouse.move(2, 2);
      await page.waitForFunction(() => Object.values(window.metaPanel.assetState('L1.4').stacks).every((s) => s.light === 0), null, { timeout: 5000 }).catch(() => {});
      seen.push(await page.evaluate(() => ({ tierHover: window.metaPanel.state().tierHover, stacks: window.metaPanel.assetState('L1.4').stacks })));
    }, { reducedMotion: mode });
    const lit = (st) => Object.entries(st.stacks).filter(([, x]) => x.light > 0).map(([t]) => t);
    // a hovered tier is lit part way (l2-tier-plate.ts hoverLight; a focused one fully, check-21/34)
    const ok = (st, t) => st.tierHover === t && st.stacks[t].light > 0 && lit(st).join() === t;
    verdict(clean(hovered) && ok(seen[0], 'T3') && ok(seen[1], 'T5'),
      `${mode === 'reduce' ? 'reduced motion' : 'full motion'}: hovering the T3 then the T5 label lights exactly that tier's stack (${seen.slice(0, 2).map((st) => lit(st).join('+') || 'none').join(', ')})`);
    verdict(seen[2].tierHover === null && lit(seen[2]).length === 0, `leaving the panel clears it (${lit(seen[2]).join('+') || 'none lit'})`);
  }

  // ---------- 5. motion: both hold still ([designed: 33], [designed: 34]) ----------
  console.log('Motion');
  const sample = (page) => page.evaluate((codes) => JSON.stringify(codes.map((c) => [window.metaPanel.assetState(c), window.metaPanel.heights(c)])), CODES);
  for (const mode of ['reduce', 'no-preference']) {
    let a = null, b = null;
    await visit('', async (page) => {
      await frame(page);
      a = await sample(page);
      await wait(page, 900);
      await frame(page);
      b = await sample(page);
    }, { reducedMotion: mode });
    verdict(a === b, `${mode === 'reduce' ? 'reduced' : 'full'} motion: the platform and the stacks hold still at rest (v1's breathing and travelling light are gone, as the frame has none)`);
  }
} finally {
  await browser.close();
}
console.log(failed === 0 ? 'all checks pass' : `${failed} check(s) failed`);
if (failed > 0) process.exitCode = 1;
