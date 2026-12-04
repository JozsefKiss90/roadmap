/**
 * Ticket 06's checks: the L1 galactic atmosphere (L1.1 disc-dust, L1.2 galaxy-fog, L1.3 ambient-glow,
 * L1.4 rim-glow) inside the meta prototype, offline, in Playwright. Measured facts only, read through
 * the page's test hook (window.metaPanel, and each asset's own report through metaPanel.probe(code))
 * and the asset page's hook (window.assetPage), never pixels.
 *
 * It builds the test-only dist/meta.approve-test.html with the four L1 assets treated as approved
 * (never dist/meta.html), unless --no-build.
 *
 * Usage, from the prototype folder: node scripts/check-meta-06.mjs [--no-build]
 */
import { execFileSync } from 'node:child_process';
import { launchBrowser, openAsset, prototypeDir } from './page.mjs';

const L1 = ['l1-disc-dust', 'l1-galaxy-fog', 'l1-ambient-glow', 'l1-rim-glow'];
const CODES = ['L1.1', 'L1.2', 'L1.3', 'L1.4'];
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
      probes: Object.fromEntries(codes.map((c) => [c, window.metaPanel.probe(c)])),
    }), CODES));
  });
  verdict(clean(first), `reaches ready offline with no console error and no request${clean(first) ? '' : `: ${dirt(first)}`}`);
  const l1 = assets.filter((a) => CODES.includes(a.code));
  verdict(l1.length === 4 && l1.every((a) => a.mode === 'real' && a.present && a.group === a.id && a.tag === null && a.status === 'in review' && a.version === 'v1'),
    `L1.1 to L1.4 draw their real factories (${l1.map((a) => `${a.code} ${a.mode}`).join(', ')}), all "in review" at v1`);
  verdict(assets.filter((a) => a.drawnBy === 'three' && !CODES.includes(a.code)).every((a) => a.mode === 'stand-in'), 'every other 3D asset stays a stand-in');
  verdict(!violations.some((v) => CODES.includes(v.code)), `no L1 asset draws a vertex inside the reserved centre${violations.length ? ` (violations: ${JSON.stringify(violations)})` : ''}`);

  // ---------- 2. disc dust: arms in their wedges, clear of the centre, dimmed by focus ----------
  console.log('L1.1 disc-dust');
  const dust = probes['L1.1'];
  verdict(dust.sprites === 4000 && dust.arms === 8, `${dust.sprites} sprites on ${dust.arms} arms, one per tier wedge (high tier)`);
  verdict(dust.outside === 0, `every sprite lies inside its own tier wedge (${dust.outside} outside)`);
  verdict(dust.minRadius > 70, `no sprite reaches the reserved centre: innermost sprite edge at r = ${dust.minRadius.toFixed(1)} > 70`);
  verdict(dust.dim === 1, `at rest the dust is not dimmed (dim ${dust.dim})`);
  let focused = null;
  await visit('focus=T3', async (page) => { await frame(page); focused = await page.evaluate(() => window.metaPanel.probe('L1.1')); });
  verdict(focused.dim < 0.5, `focus (T3) dims the dust: dim ${focused.dim}`);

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

  // ---------- 5. rim glow: on the plane; hovering a tier tints its arc ----------
  console.log('L1.4 rim-glow');
  verdict(rimHeights && rimHeights.vertices > 0 && Math.abs(rimHeights.min) < 1e-6 && Math.abs(rimHeights.max) < 1e-6, `the band lies on y = 0 (${rimHeights?.min} to ${rimHeights?.max})`);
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
  const key = (p) => JSON.stringify([p[0].checksum, p[1].breath, p[2].breath, p[3].phase]);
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
      verdict(key(a) === key(b) && a[1].breath === 1 && a[2].breath === 1, `reduced motion: no flow, no breathing, no hue travel (${key(a)})`);
    } else {
      const moved = [a[0].checksum !== b[0].checksum, a[1].breath !== b[1].breath, a[2].breath !== b[2].breath, a[3].phase !== b[3].phase];
      verdict(moved.every(Boolean), `full motion: the dust flows, the fog and the light breathe, the rim's hue travels (${moved.join(', ')})`);
      verdict(b[0].outside === 0 && b[0].minRadius > 70, `after flowing, every sprite is still in its wedge and clear of the centre (${b[0].outside} outside, min r ${b[0].minRadius.toFixed(1)})`);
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
