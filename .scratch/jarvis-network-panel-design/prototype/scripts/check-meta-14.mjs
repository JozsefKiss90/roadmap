/**
 * Ticket 14's checks in the meta prototype: the hover reticle (L8.1) and the focus halo (L8.2), drawn
 * by their real factories in the test-only build that treats them as approved. Offline, in
 * Playwright, measured facts only, through `window.metaPanel` and each asset's `probe()` (never pixels):
 *
 *   1. both draw for real, at the registry's status and version (ticket 38: the reticle one mesh of four
 *      voxels, the halo one vector line); nothing shows before any hover or focus;
 *   2. the reticle follows the pointer over a star, a need, a cluster cartouche and a tier plate: it
 *      names what the hover names and sits on it on screen; it hides over empty space and off the panel
 *      (free notes: the mock data has none, so the Node test covers them);
 *   3. full motion: the reticle snaps in 120 ms; reduced motion: it is at rest on the first frame;
 *   4. the halo sits on a focused star and cartouche, not on a tier, and is gone with no focus;
 *      under reduced motion it does not turn, under full motion it does;
 *   5. the halo stays on the focus, frame by frame, while the camera flies to it.
 *
 * With --shots it also saves screenshots of the composed panel for human judging (captures/l8-*\/meta-*.png);
 * without it the check writes nothing into captures/, so a run leaves the working tree clean.
 * Usage, from the prototype folder: node scripts/check-meta-14.mjs [--no-build] [--shots]
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import mock from '../src/data/mock.json' with { type: 'json' };
import { galaxyLayout, polar, RADII } from '../src/layout/index.ts';
import { launchBrowser, openAsset, prototypeDir } from './page.mjs';
import { record } from './expected.mjs';

const IDS = ['l8-hover-reticle', 'l8-focus-halo'];
if (!process.argv.includes('--no-build')) {
  execFileSync(process.execPath, ['scripts/build-meta.mjs', '--approve', IDS.join(',')], { cwd: prototypeDir, stdio: 'inherit' });
}
const W = 808, H = 640;
let failed = 0;
function verdict(ok, what) {
  if (!ok) failed += 1;
  console.log(`  ${ok ? 'PASS' : 'FAIL'}  ${what}`);
}
const browser = await launchBrowser();
async function visit(fragment, inspect, reducedMotion = 'reduce') {
  const opened = await openAsset(browser, 'meta.approve-test', { fragment, width: W, height: H, reducedMotion });
  try {
    await opened.page.waitForFunction(() => window.metaPanel?.ready && window.metaPanel.atRest(), null, { timeout: 15_000 });
    await inspect(opened.page);
    return opened;
  } finally {
    await opened.context.close();
  }
}
const clean = (o) => o.errors.length === 0 && o.requests.length === 0;
const dirt = (o) => [...o.errors, ...o.requests].join(' | ').slice(0, 300);
const frame = (page) => page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r(null)))));

const TIERS = new Set(mock.tiers.map((t) => t.id));
const CLUSTERS = new Set(mock.clusters.map((c) => c.id));
const NEEDS = new Set(mock.needs.map((n) => n.id));
const kindOf = (id) => (TIERS.has(id) ? 'tier' : CLUSTERS.has(id) ? 'cluster' : NEEDS.has(id) ? 'need' : id ? 'tool' : null);
// candidate points on each tier plate, for finding one the picking resolves to the plate
const plateWorlds = galaxyLayout(mock).wedges.filter((w) => !w.notes).flatMap((w) =>
  [0.3, 0.5, 0.7].flatMap((f) => [200, 240, 280, 320, 360].map((r) => polar(w.a0 + (w.a1 - w.a0) * f, r, 0))));

/** A client point the picking resolves to an element of the kind, and that element's id. */
async function pointAt(page, kind) {
  return page.evaluate(({ kind, plates, needs, clusters, tiers }) => {
    const h = window.metaPanel;
    const tryAt = (id, at) => {
      const s = h.screenOf(at ?? id);
      if (!s || s.canvasX < 20 || s.canvasY < 20 || s.canvasX > 788 || s.canvasY > 620) return null;
      const got = h.pickAt(s.canvasX, s.canvasY);
      // the point must reach the canvas, not a tier chip over it (in the Jarvis layout's fonts the chips are wider: ticket 20)
      if (document.elementFromPoint(s.x, s.y)?.tagName !== 'CANVAS') return null;
      return got && (id === null || got === id) ? { id: got, x: s.x, y: s.y } : null;
    };
    if (kind === 'tier') {
      for (const at of plates) { const hit = tryAt(null, at); if (hit && tiers.includes(hit.id)) return hit; }
      return null;
    }
    const ids = kind === 'tool' ? h.free().elements.filter((e) => e.kind === 'tool' && h.formOf('L5.1', e.id)?.status !== 0).map((e) => e.id).concat(h.free().elements.filter((e) => e.kind === 'tool').map((e) => e.id))
      : kind === 'need' ? needs : clusters;
    for (const id of ids) { const hit = tryAt(id); if (hit) return hit; }
    return null;
  }, { kind, plates: plateWorlds, needs: [...NEEDS], clusters: [...CLUSTERS], tiers: [...TIERS] });
}

/** The reticle's or halo's report, with its screen place and the target's. */
const read = (page, code) => page.evaluate((code) => {
  const h = window.metaPanel, p = h.probe(code), s = h.state();
  const id = code === 'L8.1' ? s.hover ?? s.tierHover : s.focusId;
  const mine = p?.visible ? h.screenOf(p.at) : null, theirs = id ? h.screenOf(id) : null;
  return { ...p, target: id || null, gap: mine && theirs ? Math.hypot(mine.x - theirs.x, mine.y - theirs.y) : null, screen: mine, t: performance.now(), tweening: s.tweening, camera: s.camera };
}, code);

try {
  console.log('Ticket 14: hover reticle and focus halo in the meta prototype (test-only approval)');

  // 1. real, present, at the registry's status and version, hidden at load
  let first = {};
  const p1 = await visit('', async (page) => {
    first = await page.evaluate(() => {
      const h = window.metaPanel;
      const a = Object.fromEntries(h.assets().filter((x) => x.code === 'L8.1' || x.code === 'L8.2').map((x) => [x.code, x]));
      return { a, drawables: { r: h.drawables('L8.1'), h: h.drawables('L8.2') }, r: h.probe('L8.1'), h: h.probe('L8.2') };
    });
  });
  const mine = [first.a['L8.1'], first.a['L8.2']];
  verdict(clean(p1) && mine.every((x) => x && x.mode === 'real' && x.present && x.tag === null), `L8.1 and L8.2 draw their real factories${clean(p1) ? '' : `: ${dirt(p1)}`}`);
  verdict(mine.every((x) => x.status === record(x.code).status && x.version === record(x.code).version), `both report the registry's status and version (${mine.map((x) => `${x.code} ${x.status} ${x.version}`).join(', ')})`);
  // ticket 38 (spec revision 3, D11): the reticle is one instanced mesh of four voxels; the halo one vector line (its cores and its halo)
  verdict(first.drawables.r.length === 1 && first.drawables.h.length === 2 && first.drawables.h.some((d) => /:halo$/.test(d.name)),
    'the reticle is one mesh (one draw call); the halo is one line object (cores and halo, two draw calls)');
  verdict(first.r && first.h && !first.r.visible && !first.h.visible, 'with no hover and no focus, neither shows');

  // 2. the reticle follows the pointer, kind by kind; hidden over nothing and off the panel
  const seen = {};
  let off = {};
  const p2 = await visit('', async (page) => {
    for (const kind of ['tool', 'need', 'cluster', 'tier']) {
      const at = await pointAt(page, kind);
      if (!at) { seen[kind] = { missing: true }; continue; }
      await page.mouse.move(at.x, at.y);
      await frame(page);
      seen[kind] = { expected: at.id, ...(await read(page, 'L8.1')) };
    }
    const box = await page.evaluate(() => window.metaPanel.boxes().stage);
    await page.mouse.move(box.x + 6, box.y + 6);
    await frame(page);
    const empty = await read(page, 'L8.1');
    const back = await pointAt(page, 'tool');
    await page.mouse.move(back.x, back.y);
    await frame(page);
    const again = await read(page, 'L8.1');
    await page.mouse.move(2, 2);
    await page.mouse.move(box.x + box.w + 40, box.y + box.h + 40);
    await frame(page);
    off = { empty, again, left: await read(page, 'L8.1') };
  });
  for (const [kind, r] of Object.entries(seen)) {
    verdict(clean(p2) && !r.missing && r.visible && r.id === r.target && r.id === r.expected && kindOf(r.id) === kind && r.gap !== null && r.gap < 0.5,
      `over a ${kind === 'tier' ? 'tier plate' : kind === 'tool' ? 'star' : kind === 'cluster' ? 'cluster cartouche' : kind} (${r.expected ?? 'none found'}): the reticle names it and sits on it (${r.gap?.toFixed(3) ?? '-'} px off), ${r.halfPx?.toFixed(0)} px half box`);
  }
  verdict(seen.tier?.halfPx > seen.cluster?.halfPx && seen.cluster?.halfPx > seen.tool?.halfPx, 'the bracket box grows with what it marks: star < cartouche < plate');
  verdict(!off.empty.visible && off.empty.target === null, 'over empty space the reticle is hidden');
  verdict(off.again.visible && !off.left.visible && off.left.target === null, 'it comes back on a star and hides when the pointer leaves the panel');
  console.log('  note  free notes: the mock dataset has none; the reticle and halo cover them generically (factory.test.ts)');

  // 3. the snap: 120 ms under full motion, at once under reduced motion
  let snap = {};
  await visit('', async (page) => {
    const at = await pointAt(page, 'tool');
    // the pointer event is sent from inside the page, so the sampling starts on the very frame that sees it
    snap = await page.evaluate(async ({ id, x, y }) => {
      const h = window.metaPanel, out = [];
      const canvas = document.querySelector('.stagebody canvas') ?? document.querySelector('canvas');
      canvas.dispatchEvent(new PointerEvent('pointermove', { clientX: x, clientY: y, bubbles: true }));
      for (let i = 0; i < 60; i++) {
        const t = await new Promise((r) => requestAnimationFrame(r));
        const p = h.probe('L8.1');
        if (p.id === id) out.push({ t, snap: p.snap, halfPx: p.halfPx, opacity: p.opacity });
        if (p.snap >= 1 && out.length) break;
      }
      return out;
    }, { id: at.id, x: at.x, y: at.y });
  }, 'no-preference');
  const s0 = snap[0], s1 = snap.find((s) => s.snap >= 1);
  const took = s0 && s1 ? s1.t - s0.t : null;
  // the snap counts the frames' own times, so it ends on the first frame at or past 120 ms: allow one frame either side
  const step = Math.max(...snap.slice(1).map((s, i) => s.t - snap[i].t), 0);
  verdict(s0 && s0.snap === 0 && s0.halfPx > (s1?.halfPx ?? Infinity) && s1 && took >= 120 - step - 1 && took <= 120 + step + 1,
    `full motion: the brackets close in from ${s0?.halfPx.toFixed(1)} to ${s1?.halfPx.toFixed(1)} px in ${took?.toFixed(0)} ms (120 ms snap; frames up to ${step.toFixed(0)} ms apart)`);
  let rsnap = {};
  await visit('', async (page) => {
    const at = await pointAt(page, 'need');
    await page.mouse.move(at.x, at.y);
    await frame(page);
    rsnap = await read(page, 'L8.1');
  });
  verdict(rsnap.visible && rsnap.snap === 1 && rsnap.opacity > 0.9, 'reduced motion: the reticle is at rest on the first frame');

  // 4. the halo, under reduced motion
  let halo = {};
  const tool = mock.tools.find((t) => mock.mock.status[t.id] === 'implemented').id;
  const cluster = mock.clusters[0].id, tier = mock.tiers[0].id;
  const p4 = await visit(`focus=${encodeURIComponent(tool)}`, async (page) => {
    await frame(page);
    const star = await read(page, 'L8.2');
    for (let i = 0; i < 20; i++) await frame(page);
    const later = await read(page, 'L8.2');
    await page.evaluate((x) => { location.hash = `focus=${encodeURIComponent(x)}`; }, cluster);
    await page.waitForFunction((x) => window.metaPanel.state().focusId === x, cluster);
    await frame(page);
    const cell = await read(page, 'L8.2');
    await page.evaluate((x) => { location.hash = `focus=${encodeURIComponent(x)}`; }, tier);
    await page.waitForFunction((x) => window.metaPanel.state().focusId === x, tier);
    await frame(page);
    const plate = await read(page, 'L8.2');
    await page.keyboard.press('Escape');
    await page.waitForFunction(() => window.metaPanel.state().focusId === '');
    await frame(page);
    const none = await read(page, 'L8.2');
    halo = { star, later, cell, plate, none };
  });
  verdict(clean(p4) && halo.star.visible && halo.star.id === tool && halo.star.gap < 0.5, `the halo rings the focused star ${tool} (${halo.star.gap?.toFixed(3)} px off)`);
  verdict(halo.cell.visible && halo.cell.id === cluster && halo.cell.gap < 0.5 && halo.cell.radius > halo.star.radius, `and the focused cartouche ${cluster}, wider (${halo.cell.radius} against ${halo.star.radius})`);
  verdict(!halo.plate.visible && !halo.none.visible, 'no halo on a focused tier (its plate and label mark it), none with no focus');
  verdict(halo.later.angle === halo.star.angle, 'reduced motion: the halo does not turn');

  // 5. full motion: the halo turns, and stays on the focus while the camera flies
  let flight = [];
  const p5 = await visit('', async (page) => {
    await page.evaluate((x) => { location.hash = `focus=${encodeURIComponent(x)}`; }, tool);
    flight = await page.evaluate(async () => {
      const h = window.metaPanel, out = [];
      for (let i = 0; i < 90; i++) {
        await new Promise((r) => requestAnimationFrame(r));
        const p = h.probe('L8.2'), s = h.state();
        const mine = p.visible ? h.screenOf(p.at) : null, theirs = s.focusId ? h.screenOf(s.focusId) : null;
        out.push({ visible: p.visible, angle: p.angle, tweening: s.tweening, cam: s.camera.distance + s.camera.polar + s.camera.azimuth,
          gap: mine && theirs ? Math.hypot(mine.x - theirs.x, mine.y - theirs.y) : null, at: theirs ? [theirs.x, theirs.y] : null });
      }
      return out;
    });
  }, 'no-preference');
  const during = flight.filter((f) => f.tweening && f.visible);
  const moved = during.length > 1 ? Math.hypot(during.at(-1).at[0] - during[0].at[0], during.at(-1).at[1] - during[0].at[1]) : 0;
  const camMoved = during.length > 1 ? Math.abs(during.at(-1).cam - during[0].cam) : 0;
  const worst = Math.max(...during.map((f) => f.gap ?? Infinity));
  verdict(clean(p5) && during.length >= 5 && camMoved > 0.01 && moved > 5 && worst < 0.5,
    `during the flight (${during.length} frames, the focus moving ${moved.toFixed(0)} px on screen) the halo stays on it: worst ${worst.toFixed(3)} px off`);
  const angles = flight.filter((f) => f.visible).map((f) => f.angle);
  verdict(angles.length > 2 && angles.at(-1) !== angles[0], `full motion: the halo turns (${angles[0]?.toFixed(3)} → ${angles.at(-1)?.toFixed(3)} rad)`);

  // screenshots for human judging: a focused star with its halo, the pointer on another star
  for (const theme of process.argv.includes('--shots') ? ['dark', 'light'] : []) {
    await visit(`focus=${encodeURIComponent(tool)}&theme=${theme}&tags=off`, async (page) => {
      const at = await pointAt(page, 'need');
      await page.mouse.move(at.x, at.y);
      await frame(page);
      for (const id of IDS) {
        const dir = path.join(prototypeDir, 'captures', id);
        mkdirSync(dir, { recursive: true });
        await page.screenshot({ path: path.join(dir, `meta-${theme}--${W}x${H}.png`) });
      }
    });
  }
  if (process.argv.includes('--shots')) console.log('  note  screenshots: captures/l8-hover-reticle/meta-*.png, captures/l8-focus-halo/meta-*.png');
} finally {
  await browser.close();
}
console.log(failed === 0 ? 'all checks pass' : `${failed} check(s) failed`);
if (failed > 0) process.exitCode = 1;
