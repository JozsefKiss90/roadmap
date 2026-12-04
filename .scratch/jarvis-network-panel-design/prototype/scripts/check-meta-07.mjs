/**
 * Ticket 07's checks in the meta prototype: the real L2 ground assets (tier plates, meander borders,
 * sigil ring) composed into the panel, against the test-only build that treats them as approved.
 * Measured facts only, through the page's test hook (window.metaPanel), never pixels:
 *
 *   - the three are drawn for real, at the status and version the registry gives them;
 *   - the tier plate (v2, ticket 19) draws no surface: transparent, no depth write, only its outline;
 *   - every plate, border and sigil sits at y = 0; nothing of theirs inside the reserved centre;
 *   - nine plates (the notes wedge too), sixteen sigils, each tier's numeral and sign, T0 reads N;
 *   - hovering a plate brightens its outline and ignites its sigils (its sweep clock still runs, though
 *     v2 draws no band); clicking it focuses the
 *     tier, which brightens its meander edges and dims the other wedges;
 *   - hovering a sigil lights its tier, and clicking it focuses the tier;
 *   - the reveal settles the plates up into y = 0.
 *
 * Usage, from the prototype folder: node scripts/check-meta-07.mjs [--no-build]
 */
import { execFileSync } from 'node:child_process';
import { launchBrowser, openAsset, prototypeDir } from './page.mjs';
import { record } from './expected.mjs';

const IDS = ['l2-tier-plate', 'l2-meander-border', 'l2-sigil-ring'];
const CODES = ['L2.1', 'L2.2', 'L2.3'];
if (!process.argv.includes('--no-build')) {
  execFileSync(process.execPath, ['scripts/build-meta.mjs', '--approve', IDS.join(',')], { cwd: prototypeDir, stdio: 'inherit' });
}

let failed = 0;
function verdict(ok, what) {
  if (!ok) failed += 1;
  console.log(`  ${ok ? 'PASS' : 'FAIL'}  ${what}`);
}
const W = 1440, H = 900;
const clean = (o) => o.errors.length === 0 && o.requests.length === 0;
const dirt = (o) => [...o.errors, ...o.requests].join(' | ').slice(0, 300);
const rest = (page) => page.waitForFunction(() => window.metaPanel?.ready && window.metaPanel.atRest(), null, { timeout: 15_000 });
const frames = (page, n = 3) => page.evaluate((k) => new Promise((r) => { const step = (left) => (left <= 0 ? r(null) : requestAnimationFrame(() => step(left - 1))); step(k); }), n);

/** A canvas point over the wedge of `tier` that the page picks as that tier (client pixels), or null. */
async function platePoint(page, tier) {
  return page.evaluate((id) => {
    const h = window.metaPanel;
    const wedge = h.elements('L2.1').find((e) => e.id === id);
    if (!wedge) return null;
    // walk the wedge from its anchor outward and sideways until a point picks as the tier
    const [ax, , az] = wedge.at, a = Math.atan2(ax, -az);
    for (const r of [2.6, 2.3, 2.0, 1.7, 3.0, 1.4, 3.3]) for (const da of [0, 0.06, -0.06, 0.12, -0.12]) {
      const p = h.screenOf([r * Math.sin(a + da), 0, -r * Math.cos(a + da)]);
      if (p && h.pickAt(p.canvasX, p.canvasY) === id) return { x: p.x, y: p.y };
    }
    return null;
  }, tier);
}

/** A sigil glyph of `tier` that the page picks as that tier (client pixels), or null. */
async function sigilPoint(page, tier) {
  return page.evaluate((id) => {
    const h = window.metaPanel;
    for (const e of h.elements('L2.3').filter((x) => x.id === id)) {
      const p = h.screenOf(e.at);
      if (p && h.pickAt(p.canvasX, p.canvasY) === id) return { x: p.x, y: p.y };
    }
    return null;
  }, tier);
}

const browser = await launchBrowser();
try {
  // ---------- 1. drawn for real; placement ----------
  console.log('The real L2 ground in the meta prototype (test-only approval)');
  const still = await openAsset(browser, 'meta.approve-test', { width: W, height: H, reducedMotion: 'reduce' });
  try {
    const { page } = still;
    await rest(page);
    const m = await page.evaluate((codes) => {
      const h = window.metaPanel;
      return {
        assets: h.assets().filter((a) => codes.includes(a.code)).map((a) => ({ code: a.code, mode: a.mode, status: a.status, version: a.version, present: a.present })),
        heights: Object.fromEntries(codes.map((c) => [c, h.heights(c)])),
        plates: h.elements('L2.1'),
        sigils: h.elements('L2.3'),
        picks: h.pickTargets().filter((p) => codes.includes(p.code)),
        centre: h.centreViolations().filter((v) => codes.includes(v.code)),
        glyphs: h.assetState('L2.3')?.glyphs ?? [],
        plateState: h.assetState('L2.1'),
        plateProbe: h.probe('L2.1'),
        tags: [...document.querySelectorAll('.si-tag')].map((t) => t.textContent).filter((t) => /^L2\.[123] /.test(t)),
      };
    }, CODES);
    verdict(clean(still), `the approve-test page is ready offline with no console error${clean(still) ? '' : `: ${dirt(still)}`}`);
    verdict(m.assets.length === 3 && m.assets.every((a) => a.mode === 'real' && a.present && a.status === record(a.code).status && a.version === record(a.code).version),
      `L2.1, L2.2 and L2.3 are drawn for real, at the registry's status and version (${m.assets.map((a) => `${a.code} ${a.mode} ${a.status} ${a.version}`).join(', ')})`);
    verdict(m.plateProbe?.surface?.transparent === true && m.plateProbe.surface.depthWrite === false,
      `the tier plates draw no surface: transparent, no depth write (${JSON.stringify(m.plateProbe?.surface)})`);
    verdict(m.tags.length === 0, 'no L2 stand-in tag is shown');
    verdict(CODES.every((c) => m.heights[c].vertices > 0 && Math.abs(m.heights[c].max) <= 0.005 && m.heights[c].min >= (c === 'L2.1' ? -0.2 : -0.005)),
      `plates, borders and sigils sit at y = 0 (${CODES.map((c) => `${c} ${m.heights[c].min.toFixed(4)}..${m.heights[c].max.toFixed(4)}`).join(', ')})`);
    verdict(m.plates.length === 9 && m.plates.some((p) => p.id === 'notes') && m.plates.every((p) => Math.abs(p.at[1]) < 1e-9),
      `nine plates at y = 0, the notes wedge among them (${m.plates.map((p) => p.id).join(', ')})`);
    verdict(m.sigils.length === 16 && m.sigils.every((s) => Math.abs(s.at[1]) < 1e-9), `sixteen sigils, each exactly at y = 0`);
    const byTier = (t) => m.glyphs.filter((g) => g.tier === t).map((g) => g.glyph).join(' ');
    verdict(m.glyphs.length === 16 && byTier('T0') === 'N Aries' && byTier('T7') === 'VII Scorpio' && [0, 1, 2, 3, 4, 5, 6, 7].every((k) => m.glyphs.filter((g) => g.tier === `T${k}`).length === 2),
      `each tier shows its numeral and its sign; T0 reads "${byTier('T0')}", T7 "${byTier('T7')}"`);
    verdict(m.picks.filter((p) => p.code === 'L2.1').length === 8 && m.picks.some((p) => p.code === 'L2.3' && p.ids === 16),
      `pick targets: 8 tier plates (userData.id) and the 16 sigil glyphs (userData.ids)`);
    verdict(m.centre.length === 0, `nothing of L2 inside the reserved centre${m.centre.length ? `: ${JSON.stringify(m.centre)}` : ''}`);
    verdict(Object.values(m.plateState).every((p) => p.y === 0 && p.hover === 0 && p.focus === 0 && p.dim === 0), 'at rest every plate is idle and settled at y = 0');

    // ---------- 2. hover and click a plate ----------
    console.log('Plates: hover and click');
    const at = await platePoint(page, 'T3');
    verdict(!!at, `a point over plate T3 picks as T3 ${at ? `(${at.x.toFixed(0)}, ${at.y.toFixed(0)})` : ''}`);
    if (at) {
      await page.mouse.move(at.x - 3, at.y);
      await page.mouse.move(at.x, at.y);
      await frames(page);
      const hov = await page.evaluate(() => ({ tierHover: window.metaPanel.state().tierHover, plates: window.metaPanel.assetState('L2.1'), sigils: window.metaPanel.assetState('L2.3') }));
      const litTiers = [...new Set(hov.sigils.glyphs.filter((g) => g.lit === 1).map((g) => g.tier))];
      verdict(hov.tierHover === 'T3' && hov.plates.T3.hover === 1 && Object.entries(hov.plates).every(([id, p]) => id === 'T3' || p.hover === 0),
        `hovering plate T3 lifts it alone (tier hover ${hov.tierHover})`);
      verdict(litTiers.join() === 'T3' && hov.sigils.arcs.T3 === 1, `hovering plate T3 ignites T3's sigils only (lit: ${litTiers.join(', ') || 'none'})`);
      await page.mouse.click(at.x, at.y);
      await rest(page);
      await frames(page);
      const foc = await page.evaluate(() => ({ focus: window.metaPanel.state().focusId, plates: window.metaPanel.assetState('L2.1'), borders: window.metaPanel.assetState('L2.2'), sigils: window.metaPanel.assetState('L2.3') }));
      verdict(foc.focus === 'T3', `clicking plate T3 focuses the tier (focus "${foc.focus}")`);
      verdict(foc.plates.T3.focus === 1 && Object.entries(foc.plates).every(([id, p]) => id === 'T3' || p.dim === 1), 'the focused plate lifts and every other wedge, notes included, dims');
      verdict(foc.borders.T3 === 1 && Object.entries(foc.borders).every(([id, v]) => id === 'T3' || v === -1), `T3's meander edges brighten, the others recede (${JSON.stringify(foc.borders)})`);
      verdict(foc.sigils.glyphs.filter((g) => g.tier === 'T3').every((g) => g.lit === 1), "the focused tier's sigils stay lit");
    }

    // ---------- 3. hover and click a sigil ----------
    console.log('Sigils: hover and click');
    await page.keyboard.press('Escape');
    await rest(page);
    const sig = await sigilPoint(page, 'T5') ?? await sigilPoint(page, 'T6');
    const sigTier = sig ? await page.evaluate(([x, y]) => { const r = document.querySelector('.galaxy canvas').getBoundingClientRect(); return window.metaPanel.pickAt(x - r.left, y - r.top); }, [sig.x, sig.y]) : null;
    verdict(!!sig, `a sigil glyph picks as its tier (${sigTier})`);
    if (sig) {
      await page.mouse.move(sig.x - 3, sig.y);
      await page.mouse.move(sig.x, sig.y);
      await frames(page);
      const hov = await page.evaluate(() => ({ tierHover: window.metaPanel.state().tierHover, sigils: window.metaPanel.assetState('L2.3'), plates: window.metaPanel.assetState('L2.1') }));
      const lit = [...new Set(hov.sigils.glyphs.filter((g) => g.lit === 1).map((g) => g.tier))];
      verdict(hov.tierHover === sigTier && lit.join() === sigTier && hov.plates[sigTier].hover === 1, `hovering ${sigTier}'s sigil lights its tier: hover ${hov.tierHover}, lit ${lit.join(', ')}`);
      await page.mouse.click(sig.x, sig.y);
      await rest(page);
      const focus = await page.evaluate(() => window.metaPanel.state().focusId);
      verdict(focus === sigTier, `clicking ${sigTier}'s sigil focuses the tier (focus "${focus}")`);
    }
  } finally {
    await still.context.close();
  }

  // ---------- 4. full motion: the reveal settle and the hover sweep ----------
  console.log('Motion: reveal settle and hover sweep');
  const moving = await openAsset(browser, 'meta.approve-test', { width: W, height: H, reducedMotion: 'no-preference' });
  try {
    const { page } = moving;
    // ticket 18: the ready signal now comes only after the reveal rests, so reload and read it mid-reveal
    await page.reload();
    await page.waitForFunction(() => window.metaPanel?.state().frames > 0 && window.metaPanel.state().revealing, null, { timeout: 15_000 });
    const early = await page.evaluate(() => ({ reveal: window.metaPanel.state().reveal, low: Math.min(...Object.values(window.metaPanel.assetState('L2.1')).map((p) => p.y)) }));
    await rest(page);
    await page.waitForTimeout(200);
    const late = await page.evaluate(() => ({ reveal: window.metaPanel.state().reveal, ys: Object.values(window.metaPanel.assetState('L2.1')).map((p) => p.y), max: window.metaPanel.heights('L2.1').max }));
    verdict(early.reveal < 1 && early.low < -0.01 && late.reveal === 1 && late.ys.every((y) => y === 0) && Math.abs(late.max) <= 0.005,
      `the reveal settles the plates up into y = 0 (reveal ${early.reveal.toFixed(2)}: lowest plate ${early.low.toFixed(3)}; at rest: ${late.ys.every((y) => y === 0) ? 'all at 0' : late.ys.join(',')})`);
    const at = await platePoint(page, 'T2');
    let sweeps = [];
    if (at) {
      await page.mouse.move(at.x - 3, at.y);
      await page.mouse.move(at.x, at.y);
      for (let k = 0; k < 8; k++) {
        await page.waitForTimeout(90);
        sweeps.push(await page.evaluate(() => window.metaPanel.assetState('L2.1').T2.sweep));
      }
    }
    const moved = sweeps.filter((s) => s > -1);
    verdict(!!at && moved.length >= 3 && moved.some((s, i) => i > 0 && s > moved[i - 1]), `hovering T2 runs its sweep clock across the wedge (v2 draws no band) (${sweeps.map((s) => s.toFixed(2)).join(' ')})`);
    verdict(clean(moving), `full motion runs with no console error${clean(moving) ? '' : `: ${dirt(moving)}`}`);
  } finally {
    await moving.context.close();
  }
} finally {
  await browser.close();
}
console.log(failed === 0 ? 'all checks pass' : `${failed} check(s) failed`);
if (failed > 0) process.exitCode = 1;
