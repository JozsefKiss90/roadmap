/**
 * Ticket 07's checks in the meta prototype: the real L2 ground (L2.1 tier plate, L2.2 meander border,
 * L2.3 sigil ring) composed into the panel, against the test-only build that treats them as approved.
 * Measured facts only, through the page's test hook (window.metaPanel), never pixels.
 *
 * Spec revision 3 redrew all three (ticket 34, D9); ticket 40 rewrote this check's look rows to the new
 * forms and kept its behaviour rows:
 *   - the three are drawn for real, at the status and version the registry gives them;
 *   - L2.1 draws nothing in any state and stays the tier's pick target ([designed: 34]; was: an outline);
 *   - the ground stands on the plane: the plate picks at y = 0, the spoke tiles (L2.2) and the dial's
 *     blocks (L2.3) within a block of it, as the frame places them [S0]; nothing inside the reserved centre;
 *   - nine plates (the notes wedge too); sixteen dial pick bands, two a tier ([designed: 34]; were: the
 *     sixteen sigil glyphs); a dial bar for every tier and none for the notes wedge (were: each tier's
 *     numeral and zodiac sign, which the Absent list now forbids; the numerals are the HUD chips', D12);
 *   - hovering a plate lifts it alone and lights its tier's bar (L2.3) alone; clicking it focuses the
 *     tier: the plate lifts, every other wedge dims, the tier's bar is fully lit and the spoke tiles hold
 *     still ([designed: 34]; were: the meander edges brightened);
 *   - hovering a dial pick band lights its tier, and clicking it focuses the tier;
 *   - full motion: the reveal settles the plates up into y = 0 (L9.3, unchanged behaviour; it fails since
 *     L2.1 v5 dropped the settle, an owner question), and a hovered tier's bar light eases in over frames
 *     (was: the v2 hover sweep clock, whose band is gone).
 *
 * Usage, from the prototype folder: node scripts/check-meta-07.mjs [--no-build]
 */
import { execFileSync } from 'node:child_process';
import { launchBrowser, openAsset, prototypeDir } from './page.mjs';
import { record } from './expected.mjs';
import borderLook from '../src/look/assets/l2-meander-border.ts';
import dialLook from '../src/look/assets/l2-sigil-ring.ts';
import { valueOf } from '../src/look/index.ts';

const BLOCK = valueOf(dialLook.params.block), HOT_TILE = valueOf(borderLook.params.hotSize);
/** How many hover samples must be caught mid-ease to prove an ease rather than a jump (the old sweep row's count). */
const EASED_SAMPLES = 3;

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

/** A point of one of `tier`'s dial pick bands (L2.3) that the page picks as that tier (client pixels), or null. */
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
        bars: h.assetState('L2.3')?.bars ?? {},
        borders: h.assetState('L2.2'),
        plateState: h.assetState('L2.1'),
        plateProbe: h.probe('L2.1'),
        tags: [...document.querySelectorAll('.si-tag')].map((t) => t.textContent).filter((t) => /^L2\.[123] /.test(t)),
      };
    }, CODES);
    verdict(clean(still), `the approve-test page is ready offline with no console error${clean(still) ? '' : `: ${dirt(still)}`}`);
    verdict(m.assets.length === 3 && m.assets.every((a) => a.mode === 'real' && a.present && a.status === record(a.code).status && a.version === record(a.code).version),
      `L2.1, L2.2 and L2.3 are drawn for real, at the registry's status and version (${m.assets.map((a) => `${a.code} ${a.mode} ${a.status} ${a.version}`).join(', ')})`);
    verdict(m.plateProbe?.surface?.drawn === false && m.plateProbe.surface.pickTargets === 8,
      `the tier plates draw nothing and stay the tiers' pick targets ([designed: 34]): ${JSON.stringify(m.plateProbe?.surface)}`);
    verdict(m.tags.length === 0, 'no L2 stand-in tag is shown');
    const [plate, border, dial] = CODES.map((c) => m.heights[c]);
    verdict(CODES.every((c) => m.heights[c].vertices > 0) && Math.abs(plate.min) <= 0.005 && Math.abs(plate.max) <= 0.005
      && border.min >= -1e-6 && border.max <= HOT_TILE && dial.min >= -BLOCK / 2 && dial.max <= BLOCK,
      `the ground stands on the plane: plate picks at y = 0, spoke tiles from 0 to under a hot tile (${HOT_TILE}), dial blocks within a block (${BLOCK}) of it [S0] (${CODES.map((c) => `${c} ${m.heights[c].min.toFixed(4)}..${m.heights[c].max.toFixed(4)}`).join(', ')})`);
    verdict(m.plates.length === 9 && m.plates.some((p) => p.id === 'notes') && m.plates.every((p) => Math.abs(p.at[1]) < 1e-9),
      `nine plates at y = 0, the notes wedge among them (${m.plates.map((p) => p.id).join(', ')})`);
    const tiers = [0, 1, 2, 3, 4, 5, 6, 7].map((k) => `T${k}`);
    verdict(m.sigils.length === 16 && m.sigils.every((x) => Math.abs(x.at[1]) < 0.005) && tiers.every((t) => m.sigils.filter((x) => x.id === t).length === 2),
      'sixteen dial pick bands on the plane, two a tier ([designed: 34])');
    verdict(Object.keys(m.bars).sort().join() === tiers.join() && tiers.every((t) => m.bars[t].blocks > 0),
      `each tier has its dial bar and the notes wedge none (${tiers.map((t) => `${t} ${m.bars[t]?.blocks ?? 0}`).join(', ')} blocks)`);
    verdict(m.picks.filter((p) => p.code === 'L2.1').length === 8 && m.picks.some((p) => p.code === 'L2.3' && p.ids === 16),
      `pick targets: 8 tier plates (userData.id) and the 16 dial pick bands (userData.ids)`);
    verdict(m.centre.length === 0, `nothing of L2 inside the reserved centre${m.centre.length ? `: ${JSON.stringify(m.centre)}` : ''}`);
    verdict(Object.values(m.plateState).every((p) => p.y === 0 && p.hover === 0 && p.focus === 0 && p.dim === 0), 'at rest every plate is idle and settled at y = 0');

    // ---------- 2. hover and click a plate ----------
    console.log('Plates: hover and click');
    const restBorders = JSON.stringify(m.borders);
    const at = await platePoint(page, 'T3');
    verdict(!!at, `a point over plate T3 picks as T3 ${at ? `(${at.x.toFixed(0)}, ${at.y.toFixed(0)})` : ''}`);
    if (at) {
      await page.mouse.move(at.x - 3, at.y);
      await page.mouse.move(at.x, at.y);
      await frames(page);
      const hov = await page.evaluate(() => ({ tierHover: window.metaPanel.state().tierHover, plates: window.metaPanel.assetState('L2.1'), sigils: window.metaPanel.assetState('L2.3') }));
      const litTiers = Object.entries(hov.sigils.bars).filter(([, b]) => b.light > 0).map(([t]) => t);
      verdict(hov.tierHover === 'T3' && hov.plates.T3.hover === 1 && Object.entries(hov.plates).every(([id, p]) => id === 'T3' || p.hover === 0),
        `hovering plate T3 lifts it alone (tier hover ${hov.tierHover})`);
      verdict(litTiers.join() === 'T3', `hovering plate T3 lights T3's dial bar only (lit: ${litTiers.join(', ') || 'none'})`);
      await page.mouse.click(at.x, at.y);
      await rest(page);
      await frames(page);
      const foc = await page.evaluate(() => ({ focus: window.metaPanel.state().focusId, plates: window.metaPanel.assetState('L2.1'), borders: JSON.stringify(window.metaPanel.assetState('L2.2')), sigils: window.metaPanel.assetState('L2.3') }));
      verdict(foc.focus === 'T3', `clicking plate T3 focuses the tier (focus "${foc.focus}")`);
      verdict(foc.plates.T3.focus === 1 && Object.entries(foc.plates).every(([id, p]) => id === 'T3' || p.dim === 1), 'the focused plate lifts and every other wedge, notes included, dims');
      verdict(foc.borders === restBorders, "the spoke tiles hold still under a focus ([designed: 34]: the frame shows them unchanged)");
      verdict(foc.sigils.bars.T3.light === 1 && Object.entries(foc.sigils.bars).every(([id, b]) => id === 'T3' || b.light === 0), "the focused tier's dial bar is fully lit, no other");
    }

    // ---------- 3. hover and click a sigil ----------
    console.log('The dial (L2.3): hover and click');
    await page.keyboard.press('Escape');
    await rest(page);
    const sig = await sigilPoint(page, 'T5') ?? await sigilPoint(page, 'T6');
    const sigTier = sig ? await page.evaluate(([x, y]) => { const r = document.querySelector('.galaxy canvas').getBoundingClientRect(); return window.metaPanel.pickAt(x - r.left, y - r.top); }, [sig.x, sig.y]) : null;
    verdict(!!sig, `a dial pick band picks as its tier (${sigTier})`);
    if (sig) {
      await page.mouse.move(sig.x - 3, sig.y);
      await page.mouse.move(sig.x, sig.y);
      await frames(page);
      const hov = await page.evaluate(() => ({ tierHover: window.metaPanel.state().tierHover, sigils: window.metaPanel.assetState('L2.3'), plates: window.metaPanel.assetState('L2.1') }));
      const lit = Object.entries(hov.sigils.bars).filter(([, b]) => b.light > 0).map(([t]) => t);
      verdict(hov.tierHover === sigTier && lit.join() === sigTier && hov.plates[sigTier].hover === 1, `hovering ${sigTier}'s dial bar lights its tier: hover ${hov.tierHover}, lit ${lit.join(', ')}`);
      await page.mouse.click(sig.x, sig.y);
      await rest(page);
      const focus = await page.evaluate(() => window.metaPanel.state().focusId);
      verdict(focus === sigTier, `clicking ${sigTier}'s dial bar focuses the tier (focus "${focus}")`);
    }
  } finally {
    await still.context.close();
  }

  // ---------- 4. full motion: the reveal settle and the tier light easing in ----------
  // OWNER QUESTION (ticket 40): spec revision 3 keeps L9.3's behaviour unchanged ("the plates settle"),
  // but ticket 34's L2.1 v5 draws nothing and no longer settles, so the settle row fails. Kept as written.
  console.log('Motion: reveal settle and the tier light easing in');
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
        sweeps.push(await page.evaluate(() => window.metaPanel.assetState('L2.3').bars.T2.light));
      }
    }
    // the light it settles at, read once the ease is long over (well past L2.1's settle time)
    await page.waitForTimeout(1000);
    const settled = at ? await page.evaluate(() => window.metaPanel.assetState('L2.3').bars.T2.light) : 0;
    // easing, not a jump: at least EASED_SAMPLES samples caught mid-way (above 0, short of the settled light)
    // and moved since the sample before, never turning back (ticket 40 review: the old check's ">= 3 moved
    // frames", restored)
    const moved = sweeps.filter((x, i) => x > 0 && x < settled && (i === 0 || x > sweeps[i - 1]));
    verdict(!!at && settled > 0 && moved.length >= EASED_SAMPLES && sweeps.every((x, i) => i === 0 || x >= sweeps[i - 1]),
      `hovering T2 eases its dial bar's light in over frames: ${moved.length} of ${sweeps.length} samples moved mid-ease (at least ${EASED_SAMPLES}), settling at ${settled.toFixed(4)} (${sweeps.map((x) => x.toFixed(4)).join(' ')})`);
    verdict(clean(moving), `full motion runs with no console error${clean(moving) ? '' : `: ${dirt(moving)}`}`);
  } finally {
    await moving.context.close();
  }
} finally {
  await browser.close();
}
console.log(failed === 0 ? 'all checks pass' : `${failed} check(s) failed`);
if (failed > 0) process.exitCode = 1;
