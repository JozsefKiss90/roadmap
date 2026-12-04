/**
 * Ticket 06's checks: the L1 galactic atmosphere (L1.2 galaxy-fog, L1.3 ambient-glow, L1.4 rim-glow;
 * L1.1 disc-dust was removed by the owner, 2026-12-04, and must stay gone) inside the meta prototype, offline, in Playwright. Measured facts only, read through
 * the page's test hook (window.metaPanel, and each asset's own report through metaPanel.probe(code))
 * and the asset page's hook (window.assetPage), never pixels.
 *
 * It builds the test-only dist/meta.approve-test.html with the three L1 assets treated as approved
 * (never dist/meta.html), unless --no-build.
 *
 * Usage, from the prototype folder: node scripts/check-meta-06.mjs [--no-build]
 */
import { execFileSync } from 'node:child_process';
import { launchBrowser, openAsset, prototypeDir } from './page.mjs';
import { expectedMode, record } from './expected.mjs';
import { ARCH_HEIGHT, RIM_BAND } from '../src/assets/l1-rim-glow/arc.ts';
import { RADII } from '../src/layout/index.ts';

const L1 = ['l1-galaxy-fog', 'l1-ambient-glow', 'l1-rim-glow'];
const CODES = ['L1.2', 'L1.3', 'L1.4'];
const PROBED = ['L1.1', ...CODES];
if (!process.argv.includes('--no-build')) {
  execFileSync(process.execPath, ['scripts/build-meta.mjs', '--approve', L1.join(',')], { cwd: prototypeDir, stdio: 'inherit' });
  for (const id of ['l1-galaxy-fog']) execFileSync(process.execPath, ['scripts/build.mjs', id], { cwd: prototypeDir, stdio: 'inherit' });
}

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
  // ---------- 1. the four real assets, in the panel ----------
  console.log('The L1 assets, treated as approved (test build)');
  let assets = [], violations = [], rimHeights = null, probes = {};
  const first = await visit('', async (page) => {
    await frame(page);
    ({ assets, violations, rimHeights, probes } = await page.evaluate((codes) => ({
      assets: window.metaPanel.assets(),
      violations: window.metaPanel.centreViolations(),
      rimHeights: window.metaPanel.heights('L1.4'),
      probes: Object.fromEntries(codes.map((c) => [c, window.metaPanel.probe(c) ?? null])),
    }), PROBED));
  });
  verdict(clean(first), `reaches ready offline with no console error and no request${clean(first) ? '' : `: ${dirt(first)}`}`);
  const l1 = assets.filter((a) => CODES.includes(a.code));
  verdict(l1.length === 3 && l1.every((a) => a.mode === 'real' && a.present && a.group === a.id && a.tag === null && a.status === record(a.code).status && a.version === record(a.code).version),
    `L1.2 to L1.4 draw their real factories (${l1.map((a) => `${a.code} ${a.mode}, ${a.status} at ${a.version}`).join('; ')}), status and version as the registry has them`);
  verdict(assets.filter((a) => a.drawnBy === 'three' && !CODES.includes(a.code)).every((a) => a.mode === expectedMode(a.code, L1)), 'every other 3D asset is drawn as the registry says (stand-in until approved)');
  verdict(!violations.some((v) => CODES.includes(v.code)), `no L1 asset draws a vertex inside the reserved centre${violations.length ? ` (violations: ${JSON.stringify(violations)})` : ''}`);

  // ---------- 2. disc dust: removed by the owner (2026-12-04) ----------
  console.log('L1.1 disc-dust (removed)');
  verdict(!assets.some((a) => a.code === 'L1.1' || a.id === 'l1-disc-dust') && probes['L1.1'] === null,
    `L1.1 disc-dust is gone: not in the registry the page reads, nothing drawn for it (probe ${JSON.stringify(probes['L1.1'])})`);

  // ---------- 3. galaxy fog: zero density inside the reserved centre ----------
  console.log('L1.2 galaxy-fog');
  const fog = probes['L1.2'];
  verdict(fog.innerRadius >= fog.centreRadius - 1e-4, `no fog card vertex lies inside the centre: innermost r = ${fog.innerRadius.toFixed(3)} ≥ ${fog.centreRadius} (float tolerance 1e-4, as centreViolations)`);
  verdict(fog.shaderProfile.inner === fog.centreRadius, `the shader's density mask starts at the centre radius (${fog.shaderProfile.inner})`);
  const inside = fog.samples.filter((s) => s.r < fog.centreRadius);
  verdict(inside.length > 0 && inside.every((s) => s.density === 0), `density sampled inside the centre is 0 at ${inside.length} radii (r = 0..${inside.at(-1)?.r})`);
  const peak = fog.samples.reduce((best, s) => (s.density > best.density ? s : best));
  verdict(peak.r > 160 && peak.r < 360, `densest mid-disc: peak at r = ${peak.r}`);
  verdict(fog.cards === 2, `two fog cards on the high tier (${fog.cards})`);

  // ---------- 4. ambient glow: lights, the floor, no specimen in the panel ----------
  console.log('L1.3 ambient-glow');
  const amb = probes['L1.3'];
  const ambAsset = l1.find((a) => a.code === 'L1.3');
  verdict(amb.lights.hemisphere > 0 && amb.lights.key > 0 && amb.lights.rim > 0, `hemisphere, key and rim lights are lit (${JSON.stringify(amb.lights)})`);
  verdict(ambAsset.objects === 4, `the panel gets three lights and the floor, no preview specimen (${ambAsset.objects} objects)`);

  // ---------- 5. the rim: v2 (the owner, ticket 19) a carved obsidian arch standing on the plane; hovering a tier tints its arc ----------
  console.log('L1.4 rim (v2: carved obsidian arch)');
  verdict(rimHeights && rimHeights.vertices > 0 && Math.abs(rimHeights.min) < 1e-6 && rimHeights.max > 0.5 * ARCH_HEIGHT && rimHeights.max <= ARCH_HEIGHT + 0.002,
    `the arch stands on y = 0 and rises to its crest, nothing below the plane (${rimHeights?.min} to ${rimHeights?.max?.toFixed(4)}, crest ${ARCH_HEIGHT})`);
  const arch = probes['L1.4'].arch;
  verdict(arch && arch.body.opaque && !arch.body.bloom && arch.line.bloom && arch.carved === 1 && arch.runs >= 10,
    `its body is opaque obsidian off the bloom layer, only the edge line blooms, its profile carved (${JSON.stringify(arch)})`);
  verdict(probes['L1.4'].band.inner > RADII.halos[0] && probes['L1.4'].band.outer < RADII.halos[1] && probes['L1.4'].band.inner > RADII.cellOuter && RIM_BAND.inner > RADII.sigilRing + 22,
    `it rings the disc between the two orbits, clear of the cluster gems and the bezel (${probes['L1.4'].band.inner} to ${probes['L1.4'].band.outer})`);
  verdict(probes['L1.4'].tinted === null, 'with no hover, no arc is tinted');
  for (const mode of ['reduce', 'no-preference']) {
    const seen = [];
    const hovered = await visit('', async (page) => {
      for (const tier of ['T3', 'T5']) {
        await page.locator(`.g-label[data-focus="${tier}"]`).hover();
        await page.waitForFunction((t) => window.metaPanel.probe('L1.4').tinted === t, tier, { timeout: 5000 }).catch(() => {});
        await frame(page);
        seen.push(await page.evaluate(() => ({ tierHover: window.metaPanel.state().tierHover, rim: window.metaPanel.probe('L1.4') })));
      }
      await page.mouse.move(2, 2);
      await page.waitForFunction(() => window.metaPanel.probe('L1.4').tinted === null, null, { timeout: 5000 }).catch(() => {});
      seen.push(await page.evaluate(() => ({ tierHover: window.metaPanel.state().tierHover, rim: window.metaPanel.probe('L1.4') })));
    }, { reducedMotion: mode });
    const wedges = await (async () => {
      const { galaxyLayout } = await import('../src/layout/index.ts');
      const mock = (await import('../src/data/mock.json', { with: { type: 'json' } })).default;
      return Object.fromEntries(galaxyLayout(mock).wedges.map((w) => [w.id, [w.a0, w.a1]]));
    })();
    const ok = (s, t) => s.tierHover === t && s.rim.tinted === t && s.rim.arc[0] === wedges[t][0] && s.rim.arc[1] === wedges[t][1];
    verdict(clean(hovered) && ok(seen[0], 'T3') && ok(seen[1], 'T5'),
      `${mode === 'reduce' ? 'reduced motion' : 'full motion'}: hovering the T3 then the T5 label tints exactly that tier's arc (${seen.slice(0, 2).map((s) => s.rim.tinted).join(', ')})`);
    verdict(seen[2].tierHover === null && seen[2].rim.tinted === null, `leaving the panel clears the tint (${seen[2].rim.tinted})`);
  }

  // ---------- 6. motion: still under reduced motion, alive without ----------
  console.log('Motion');
  const sample = (page) => page.evaluate((codes) => codes.map((c) => window.metaPanel.probe(c)), CODES);
  // CODES is L1.2, L1.3, L1.4 (L1.1's dust flow went with L1.1)
  const key = (p) => JSON.stringify([p[0].breath, p[1].breath, p[2].phase]);
  for (const mode of ['reduce', 'no-preference']) {
    let a = null, b = null;
    await visit('', async (page) => {
      await frame(page);
      a = await sample(page);
      await wait(page, 900);
      await frame(page);
      b = await sample(page);
    }, { reducedMotion: mode });
    if (mode === 'reduce') {
      verdict(key(a) === key(b) && a[0].breath === 1 && a[1].breath === 1, `reduced motion: no breathing, the rim's carving light holds still (${key(a)})`);
    } else {
      const moved = [a[0].breath !== b[0].breath, a[1].breath !== b[1].breath, a[2].phase !== b[2].phase];
      verdict(moved.every(Boolean), `full motion: the fog and the light breathe, the rim's carving light travels (${moved.join(', ')})`);
    }
  }

  // ---------- 7. the fog's low tier draws one card ----------
  console.log('L1.2 on the low tier (asset page)');
  const low = await openAsset(browser, 'l1-galaxy-fog', { fragment: 'tier=low' });
  try {
    const seen = await low.page.evaluate(() => ({
      cards: window.assetPage.scene().filter((e) => e.name.startsWith('galaxy-fog:card') && e.visible).length,
      calls: window.assetPage.drawCalls(),
    }));
    verdict(clean(low) && seen.cards === 1 && seen.calls === 1, `low tier: ${seen.cards} fog card visible, ${seen.calls} draw call`);
  } finally {
    await low.context.close();
  }
} finally {
  await browser.close();
}
console.log(failed === 0 ? 'all checks pass' : `${failed} check(s) failed`);
if (failed > 0) process.exitCode = 1;
