/**
 * Ticket 17's checks: L9.1 selective bloom, L9.2 scanline grade, the effects tiers and the frame-time
 * budget. Offline, in Playwright, measured facts only (the test hooks window.metaPanel and
 * window.assetPage, renderer and composer facts, measured frame times), never pixels:
 *
 *   1. the shipped dist/meta.html: each of L9.1 and L9.2 is on exactly when the owner approved it at its
 *      version (it then follows the tier); with neither approved, no composer runs;
 *   2. the test build (every built asset and L9.1, L9.2 treated as approved), high tier: the composer
 *      runs bloom and the grade; the bloom source pass sees only the bloom layer (its camera layer
 *      mask); every object on that layer belongs to exactly D5's members: implemented voxels and their
 *      outlines (L5.1, L6.1), lit crystal edges and the glint (L4.1; its vertex nodes went with the owner's recolour 3, 2026-12-07), lit dial blocks (L2.3) and need wires (L5.2) since the owner's recolour (2026-12-07), and the
 *      semantic liveness marks (L6.6 to L6.8).
 *      L1.4's stacks, which D5's text also names, are left out: off the bloom as built from the frame. L0.4's packet
 *      and L7 are not D5 members and are not allowed (ticket 40 review; were: L1's glows, L2.3's ignited
 *      glyphs, then all of L5, L6 and L7, L0.4, L1.4 and L2.3); no structure, ring, tile or label is on it;
 *      at rest no dial bar is lit (were: the sigil glyphs unlit);
 *   3. the grade is barely perceptible (its settings; scanlines at 0 since spec revision 3, D5) and static: under reduced motion nothing in
 *      it changes and the panel draws no frame while at rest;
 *   4. the low tier (#tier=low): no composer, no bloom, no grade, every composed asset was last given
 *      tier "low", and the tier-dependent assets show their low variants, in full motion: L0.4's packet
 *      shows for a glide on the high tier and never on the low one, and L4.1's glint shows on the high tier
 *      and stays off on the low one over the same watch (were: star shells, nebula veils and fog cards, which went with L0.2, L0.3 and L1.2, removed
 *      by spec revision 3, D2, and the uDetail uniforms, which no redrawn asset has; ticket 40); switching the fragment
 *      between tiers switches live; the fragment keeps the tier when a control is pressed;
 *   5. the asset preview page blooms the bloom layer only (l3-orbit-halos has nothing on it);
 *   6. the frame-time budget at the Jarvis region size (808 × 640) on both tiers, measured on the
 *      machine's GPU, with full motion so the panel draws every frame;
 *   7. the automatic fallback: on a software renderer (SwiftShader), the auto tier drops to low.
 *
 * Usage, from the prototype folder: node scripts/check-meta-17.mjs [--no-build] [--no-fallback]
 */
import { execFileSync } from 'node:child_process';
import { readdirSync } from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';
import { look } from '../src/look/index.ts';
import bloomLook from '../src/look/assets/l9-selective-bloom.ts';
import { frame, launchBrowser, openAsset, prototypeDir, REGION_SIZE } from './page.mjs';
import { isApproved, record } from './expected.mjs';

const BUILT = readdirSync(path.join(prototypeDir, 'src', 'assets'), { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name);
const IDS = [...BUILT, 'l9-selective-bloom', 'l9-scanline-grade'];
if (!process.argv.includes('--no-build')) {
  execFileSync(process.execPath, ['scripts/build-meta.mjs'], { cwd: prototypeDir, stdio: 'inherit' });
  execFileSync(process.execPath, ['scripts/build-meta.mjs', '--approve', IDS.join(',')], { cwd: prototypeDir, stdio: 'inherit' });
  execFileSync(process.execPath, ['scripts/build.mjs', 'l3-orbit-halos'], { cwd: prototypeDir, stdio: 'inherit' });
  execFileSync(process.execPath, ['scripts/build.mjs', 'l5-tool-star'], { cwd: prototypeDir, stdio: 'inherit' });
}
const W = 1440, H = 900;
// Exactly D5's members (spec revision 3): implemented voxels and their outlines (L5.1, L6.1), lit crystal
// edges and the glint (L4.1; no vertex nodes since the owner's recolour 3, 2026-12-07), the semantic liveness marks (L6.6, L6.7, L6.8). D5 also names the lit dial blocks
// (L2.3) and tier stacks (L1.4); ticket 34 built them off the bloom from the frame, and that D5 correction is
// owner question Q3, so they were not allowed here. The owner's recolour (2026-12-07) puts L2.3's lit dial
// blocks (a partial member: only the lit blocks feed the source) and L5.2's need wire on the bloom layer.
// The owner's request of 2026-12-07 ("a slight glow effect similar to that of the outer halo rings") puts the
// spoke tiles (L2.2) and the authority-ring tiles (L3.1) on the bloom layer too, as the lit dial is: glass tiles,
// each glowing in its own colour (in review, L2.2 v5 and L3.1 v4).
const BLOOM_CODES = /^(L2\.[23]|L3\.1|L4\.1|L5\.[12]|L6\.[1678])$/;
// Redesign (spec D13, "Emissive isolation"): the gem (L4.1) may join the bloom layer, with its edges alone
// (a partial member, never its back pass). These never bloom: the rest of the structure, the environment
// but L0.4's streak, the fog and the floor, the targeting marks.
// (L2.2 and L3.1 left these lists with the owner's glow request of 2026-12-07, above.)
const STRUCTURE = /^(L2\.1|L3\.[2-9]|L4\.2)$/;
const NEVER = /^(L0\.[123]|L1\.[23]|L2\.1|L3\.[2-9]|L4\.2|L8\.\d)$/;
const PARTIAL_ONLY = ['L4.1'];
// L4.1's bloom members by name: its lit edges and its glint alone (recolour 3 removed the vertex nodes, crystals:nodes)
const GEM_MEMBER = /^crystals:(edges|glint):(core|halo)$/;
let failed = 0;
function verdict(ok, what) {
  if (!ok) failed += 1;
  console.log(`  ${ok ? 'PASS' : 'FAIL'}  ${what}`);
}
const clean = (o) => o.errors.length === 0 && o.requests.length === 0;
const dirt = (o) => [...o.errors, ...o.requests].join(' | ').slice(0, 300);
const ms = (v) => (v === null || v === undefined ? 'n/a' : `${v.toFixed(1)} ms`);

const browser = await launchBrowser();
async function visit(id, fragment, inspect, { reducedMotion = 'reduce', on = browser } = {}) {
  const opened = await openAsset(on, id, { fragment, width: W, height: H, reducedMotion });
  try {
    await opened.page.waitForFunction(() => window.metaPanel?.ready && window.metaPanel.atRest(), null, { timeout: 30_000 });
    await frame(opened.page);
    await inspect(opened.page);
    return opened;
  } finally {
    await opened.context.close();
  }
}

/**
 * The tier-dependent assets as drawn now, in full motion: whether L0.4's packet shows for a glide
 * started through its probe, and whether L4.1's glint showed over a watch of 1.5 s. (L1.1's dust count
 * went with L1.1, removed by the owner; L0.2's shells, L0.3's veils and L1.2's fog cards with those
 * entries, removed by spec revision 3, D2: retired, ticket 40.)
 */
const variants = async () => {
  const h = window.metaPanel;
  const shown = (code, name) => h.drawables(code).some((d) => d.visible && (!name || d.name.startsWith(name)));
  const frames = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r(null))));
  let glint = false;
  for (let k = 0; k < 15; k += 1) { glint ||= shown('L4.1', 'crystals:glint'); await new Promise((r) => setTimeout(r, 100)); }
  h.probe('L0.4').start();
  await frames();
  return { packet: shown('L0.4'), glint };
};

try {
  // ---------- 1. the shipped page ----------
  console.log('The shipped page: L9.1 and L9.2 as the registry says');
  let shipped = null;
  const ship = await visit('meta', '', async (page) => {
    shipped = await page.evaluate(() => ({ fx: window.metaPanel.effects(), assets: window.metaPanel.assets().filter((a) => a.code === 'L9.1' || a.code === 'L9.2') }));
  });
  const want = { 'L9.1': isApproved('L9.1'), 'L9.2': isApproved('L9.2') };
  const tierNote = new RegExp(`^(on|off) \\(${shipped.fx.tier} tier\\)$`);
  const effectRight = (a) => a.status === record(a.code).status && a.version === record(a.code).version
    && (want[a.code] ? tierNote.test(a.effect) && a.present === a.effect.startsWith('on') : !a.present && a.effect.startsWith('off (not approved)'));
  verdict(clean(ship) && shipped.assets.length === 2 && shipped.assets.every(effectRight),
    `L9.1 and L9.2 are on only once approved at their version, then by the tier: ${shipped.assets.map((a) => `${a.code} ${a.status} ${a.version}: ${a.effect}`).join('; ')}`);
  const anyFx = want['L9.1'] || want['L9.2'];
  verdict(shipped.fx.bloom.approved === want['L9.1'] && shipped.fx.grade.approved === want['L9.2'] && (anyFx ? (shipped.fx.composer !== null) === (shipped.fx.tier === 'high') : shipped.fx.composer === null),
    `the shipped page runs a composer only for an approved effect on the high tier (bloom approved ${shipped.fx.bloom.approved}, grade approved ${shipped.fx.grade.approved}, tier ${shipped.fx.tier}, composer ${shipped.fx.composer === null ? 'none' : 'running'})`);

  // ---------- 2. selective bloom, high tier ----------
  console.log('L9.1 selective bloom (test build, high tier)');
  let high = null;
  const hi = await visit('meta.approve-test', '', async (page) => {
    high = await page.evaluate(() => ({
      fx: window.metaPanel.effects(),
      three: window.metaPanel.assets().filter((a) => a.drawnBy === 'three').map((a) => a.code),
      dial: window.metaPanel.assetState('L2.3'),
      labels: window.metaPanel.boxes().labels.length,
      labelsInCanvas: [...document.querySelectorAll('.g-label')].filter((el) => el.closest('canvas')).length,
    }));
  });
  const fx = high.fx;
  verdict(clean(hi) && fx.tier === 'high' && fx.source === 'auto', `with no tier in the fragment the page starts on the high tier (source ${fx.source})${clean(hi) ? '' : `: ${dirt(hi)}`}`);
  verdict(fx.composer?.passes.join() === 'RenderPass,EffectPass' && fx.composer.effects.includes('LayerBloomEffect') && fx.composer.effects.includes('ScanlineGradeEffect'),
    `the composer runs: ${fx.composer?.passes.join(' → ')} (${fx.composer?.effects.join(', ')})`);
  verdict(fx.bloom.on && fx.bloom.source.passes > 0 && fx.bloom.source.layerMaskOnly && fx.bloom.source.mask === 1 << look.layers.bloom,
    `the bloom source pass draws with the camera seeing only layer ${look.layers.bloom} (mask ${fx.bloom.source.mask}, ${fx.bloom.source.calls} draw calls, ${fx.bloom.source.passes} passes)`);
  const byCode = {};
  for (const m of fx.bloom.members) (byCode[m.code ?? '?'] ??= []).push(m.name);
  const codes = Object.keys(byCode).sort();
  verdict(codes.length > 0 && codes.every((c) => BLOOM_CODES.test(c)),
    `every object on the bloom layer is a D5 member (L5.1 and L6.1 implemented voxels and outlines, L4.1's lit edges and glint, L2.3's lit dial blocks, L5.2's need wires, L6.6 to L6.8 liveness marks): ${codes.map((c) => `${c} [${byCode[c].join(', ')}]`).join('; ')}`);
  const structure = high.three.filter((c) => STRUCTURE.test(c));
  verdict(structure.every((c) => !byCode[c]), `no structure is on the bloom layer: ${structure.join(', ')} have no object there`);
  const never = high.three.filter((c) => NEVER.test(c));
  verdict(never.length > 0 && never.every((c) => !byCode[c]), `the never-bloom list holds (spec D5): ${never.join(', ')} have no object on the bloom layer`);
  const gem = fx.bloom.members.filter((m) => PARTIAL_ONLY.includes(m.code));
  const gemNames = (byCode['L4.1'] ?? []).slice().sort();
  verdict(gemNames.every((n) => GEM_MEMBER.test(n)), `L4.1's bloom members are its lit edges and glint only, no vertex nodes or specks: ${gemNames.join(', ') || 'none'}`);
  verdict(gem.every((m) => m.partial && m.pass !== 'back'),
    `${PARTIAL_ONLY.join(', ')} is on the bloom layer only as a partial member, never with its back pass: ${gem.length ? gem.map((m) => `${m.name || m.type} partial ${m.partial}, pass ${m.pass ?? 'host'}`).join('; ') : 'no object there (v2, before the gem edges join)'}`);
  const set = fx.bloom.settings, d13 = bloomLook.params;
  const inside = (pair, v) => v >= pair.proposed.min && v <= pair.proposed.max;
  verdict(!!set && inside(d13.intensity, set.intensity) && inside(d13.threshold, set.threshold) && inside(d13.smoothing, set.smoothing) && inside(d13.blurRadius, set.blurRadius) && inside(d13.sourceScale, set.sourceScale) && set.blurLevels === d13.blurLevels.value,
    `the bloom draws inside its look file's ranges (src/look/assets/l9-selective-bloom.ts): ${set ? `intensity ${set.intensity}, threshold ${set.threshold}, smoothing ${set.smoothing}, blur radius ${set.blurRadius} over ${set.blurLevels} levels, source at ${set.sourceScale} of the frame` : 'no settings'}`);
  verdict(high.labels > 0 && high.labelsInCanvas === 0, `labels are HTML over the canvas (${high.labels} tier labels), never drawn into the bloom source`);
  verdict(Object.values(high.dial.bars).every((b) => b.light === 0), 'at rest no dial bar is tier-lit (L2.3): only a hovered or focused tier lights its blocks ([designed: 34])');

  // ---------- 3. the grade ----------
  console.log('L9.2 scanline grade');
  const g = fx.grade.settings;
  // spec revision 3, D5: "Scanlines stay at 0" (ticket 40's retune, L9.2 v3); was: scanlines above 0, at most 6 %
  verdict(fx.grade.on && g.uScan === 0 && g.uVignette > 0 && g.uVignette <= 0.2 && g.uFringe > 0 && g.uFringe <= 0.002,
    `barely perceptible: scanlines ${(g.uScan * 100).toFixed(1)} % (D5: at 0), corner fringe ${g.uFringe} UV, vignette ${(g.uVignette * 100).toFixed(0)} %`);
  let still = null;
  const st = await visit('meta.approve-test', '', async (page) => {
    const a = await page.evaluate(() => ({ grade: window.metaPanel.effects().grade.settings, frames: window.metaPanel.state().frames }));
    await page.waitForTimeout(800);
    const b = await page.evaluate(() => ({ grade: window.metaPanel.effects().grade.settings, frames: window.metaPanel.state().frames }));
    still = { a, b };
  });
  verdict(clean(st) && JSON.stringify(still.a.grade) === JSON.stringify(still.b.grade) && still.a.frames === still.b.frames,
    `reduced motion: the grade has no time term and the panel at rest draws no frame in 0.8 s (frames ${still.a.frames} → ${still.b.frames}): nothing flickers`);

  // ---------- 4. the low tier ----------
  console.log('The low tier');
  let low = null, highV = null;
  const lo = await visit('meta.approve-test', 'tier=low', async (page) => {
    low = await page.evaluate(() => ({ fx: window.metaPanel.effects(), three: window.metaPanel.assets().filter((a) => a.drawnBy === 'three').map((a) => a.code) }));
  });
  await visit('meta.approve-test', 'tier=low', async (page) => { low.v = await page.evaluate(variants); }, { reducedMotion: 'no-preference' });
  await visit('meta.approve-test', 'tier=high', async (page) => { highV = await page.evaluate(variants); }, { reducedMotion: 'no-preference' });
  verdict(clean(lo) && low.fx.tier === 'low' && low.fx.source === 'fragment' && low.fx.composer === null && !low.fx.bloom.on && !low.fx.grade.on,
    `#tier=low: tier ${low.fx.tier} from the ${low.fx.source}; no composer, bloom ${low.fx.bloom.on ? 'on' : 'off'}, grade ${low.fx.grade.on ? 'on' : 'off'}`);
  const notLow = low.three.filter((c) => low.fx.received[c] !== 'low');
  verdict(low.three.length > 0 && notLow.length === 0, `every composed 3D asset (${low.three.length}) was last given tier "low"${notLow.length ? `; not: ${notLow.join(', ')}` : ''}`);
  const lv = low.v, hv = highV;
  verdict(hv.packet === true && lv.packet === false && hv.glint === true && lv.glint === false,
    `low variants, full motion: L0.4's packet shows for a glide on the high tier (${hv.packet}) and not on the low one (${lv.packet}); L4.1's glint shows on the high tier (${hv.glint}) and stays off on the low one (${lv.glint}) over the same 1.5 s watch`);

  let live = null;
  const sw = await visit('meta.approve-test', '', async (page) => {
    const read = () => page.evaluate(() => { const e = window.metaPanel.effects(); return { tier: e.tier, source: e.source, composer: !!e.composer, received: [...new Set(Object.values(e.received))].join() }; });
    const a = await read();
    await page.evaluate(() => { location.hash = 'tier=low'; });
    await page.waitForFunction(() => window.metaPanel.effects().tier === 'low');
    await frame(page);
    const b = await read();
    await page.locator('[data-set="cat=hide"]').click();
    await frame(page);
    const kept = await page.evaluate(() => location.hash);
    await page.evaluate(() => { location.hash = 'tier=high'; });
    await page.waitForFunction(() => window.metaPanel.effects().tier === 'high');
    await frame(page);
    const c = await read();
    live = { a, b, c, kept };
  });
  verdict(clean(sw) && live.a.composer && live.b.tier === 'low' && !live.b.composer && live.b.received === 'low' && live.c.tier === 'high' && live.c.composer && live.c.received === 'high',
    `switching the fragment switches live: high (composer ${live.a.composer}) → low (composer ${live.b.composer}, assets given "${live.b.received}") → high (composer ${live.c.composer}, assets given "${live.c.received}")`);
  verdict(/tier=low/.test(live.kept) && /cat=hide/.test(live.kept), `pressing a control keeps the tier in the fragment (${live.kept})`);

  // ---------- 5. the asset preview page ----------
  console.log('The asset preview page blooms the bloom layer only');
  for (const id of ['l3-orbit-halos', 'l5-tool-star']) {
    const opened = await openAsset(browser, id, { fragment: 'theme=light&tier=high', width: 1280, height: 800 });
    try {
      await frame(opened.page);
      const c = await opened.page.evaluate(() => window.assetPage.composer());
      const ok = c.enabled && c.effects.join() === 'LayerBloomEffect' && c.bloom?.mask === 1 << look.layers.bloom && (id === 'l3-orbit-halos' ? c.bloom.members.length === 0 : c.bloom.members.length > 0);
      verdict(clean(opened) && ok, `${id} (light theme): ${c.effects.join(', ')}, source mask ${c.bloom?.mask}, on the bloom layer: ${c.bloom?.members.length ? c.bloom.members.join(', ') : 'nothing, so nothing blooms'}`);
    } finally {
      await opened.context.close();
    }
  }

  // ---------- 6. the frame-time budget ----------
  console.log(`Frame time at the Jarvis region size, both tiers (budget ${look.effects.high.frameMs} ms a frame: median within it, 95 % within two)`);
  const gpu = await chromium.launch({ headless: true, args: ['--enable-gpu', '--use-angle=vulkan', '--enable-features=Vulkan', '--ignore-gpu-blocklist', '--disable-gpu-process-crash-limit'] }).catch(() => null);
  for (const tier of ['high', 'low']) {
    let m = null;
    const t = await visit('meta.approve-test', `tier=${tier}`, async (page) => {
      await page.waitForTimeout(5000);
      m = await page.evaluate(() => {
        const gl = window.metaPanel && document.querySelector('.galaxy canvas').getContext('webgl2');
        const ext = gl?.getExtension('WEBGL_debug_renderer_info');
        const r = document.querySelector('[data-region=centre]').getBoundingClientRect(), c = document.querySelector('.galaxy canvas');
        return { fx: window.metaPanel.effects(), gpu: ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : 'unknown', region: [r.width, r.height], canvas: [c.width, c.height] };
      });
    }, { reducedMotion: 'no-preference', on: gpu ?? browser });
    const f = m.fx.frames, budget = m.fx.budgetMs;
    const soft = /SwiftShader|llvmpipe|software/i.test(m.gpu);
    const ok = clean(t) && !soft && m.fx.tier === tier && m.region[0] === REGION_SIZE[0] && m.region[1] === REGION_SIZE[1] && f.intervals >= 120 && f.intervalP50 <= budget * 1.05 && f.intervalP95 <= budget * 2 && f.workP95 <= budget; // the interval is vsync-capped, so the frame's own work must fit the budget too
    verdict(ok, `${tier} tier, region ${m.region.join(' × ')} (canvas ${m.canvas.join(' × ')} px), ${m.gpu.replace(/\s+\(0x[0-9a-f]+\)/gi, '')}: ${f.intervals} frames, interval median ${ms(f.intervalP50)}, 95th ${ms(f.intervalP95)}; the frame's own work median ${ms(f.workP50)}, 95th ${ms(f.workP95)} (95th within the budget)${soft ? ' (a software renderer: no GPU to measure on)' : ''}`);
  }
  await gpu?.close();

  // ---------- 7. the automatic fallback ----------
  if (!process.argv.includes('--no-fallback')) {
    console.log('The automatic fallback for a weaker machine (software renderer)');
    let fb = null;
    const auto = await openAsset(browser, 'meta.approve-test', { fragment: '', width: W, height: H, reducedMotion: 'no-preference' });
    try {
      const renderer = await auto.page.evaluate(() => { const gl = document.querySelector('.galaxy canvas').getContext('webgl2'); const ext = gl.getExtension('WEBGL_debug_renderer_info'); return ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : 'unknown'; });
      const dropped = await auto.page.waitForFunction(() => window.metaPanel.effects().tier === 'low', null, { timeout: 120_000 }).then(() => true, () => false);
      fb = { renderer, dropped, fx: await auto.page.evaluate(() => window.metaPanel.effects()) };
    } finally {
      await auto.context.close();
    }
    const d = fb.fx.fellBack;
    verdict(clean(auto) && fb.dropped && fb.fx.source === 'fallback' && fb.fx.composer === null && d && d.slowFrames > d.window / 2,
      `on ${fb.renderer.replace(/\s+\(0x[0-9a-f]+\)/gi, '')} the auto tier dropped to ${fb.fx.tier} (source ${fb.fx.source}): ${d?.slowFrames}/${d?.window} frames slower than ${d?.thresholdMs} ms, median interval ${ms(d?.intervalP50)}`);
  }
} finally {
  await browser.close();
}
console.log(failed === 0 ? 'all checks pass' : `${failed} check(s) failed`);
if (failed > 0) process.exitCode = 1;
