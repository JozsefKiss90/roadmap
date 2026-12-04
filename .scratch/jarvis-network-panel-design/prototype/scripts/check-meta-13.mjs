/**
 * Ticket 13's checks in the meta prototype: the L7 cross-references (serve arcs, focus beams,
 * constellation ribbons), drawn by their real factories in the test-only build that treats them and
 * the tool star as approved. Offline, in Playwright, measured facts only through `window.metaPanel`
 * (never pixels):
 *
 *   1. L7.1 to L7.3 draw for real, at the registry's status and version, in 1, 2 and 1 drawn meshes;
 *   2. focusing a node draws exactly its one-hop and two-hop pairs, equal to the original
 *      prototype's `one` and `near` (app.js sceneState), for several focus targets; a tier draws none;
 *   3. one-hop beams are brighter and wider than two-hop beams;
 *   4. serve arcs: one per serve edge of an implemented tool, dimmed under focus;
 *   5. constellation ribbons: width by reference count; the focus's ribbons brighten;
 *   6. unrelated stars dim and sink under focus, related ones do not, and Escape restores them;
 *   7. reduced motion: no travelling pulses and no flow; full motion: both run;
 *   8. nothing of L7 renders inside the reserved centre; no console error, no request.
 *
 * Usage, from the prototype folder: node scripts/check-meta-13.mjs [--no-build]
 */
import { execFileSync } from 'node:child_process';
import mock from '../src/data/mock.json' with { type: 'json' };
import { launchBrowser, openAsset, prototypeDir } from './page.mjs';
import { record } from './expected.mjs';

const IDS = ['l7-serve-arcs', 'l7-focus-beams', 'l7-constellation-ribbons', 'l5-tool-star', 'l6-implemented', 'l6-raised', 'l6-catalogued', 'l6-faint', 'l6-retired'];
if (!process.argv.includes('--no-build')) {
  execFileSync(process.execPath, ['scripts/build-meta.mjs', '--approve', IDS.join(',')], { cwd: prototypeDir, stdio: 'inherit' });
}
const W = 808, H = 640;
let failed = 0;
function verdict(ok, what) {
  if (!ok) failed += 1;
  console.log(`  ${ok ? 'PASS' : 'FAIL'}  ${what}`);
}

/** The original prototype's neighbourhood (app.js lines 36 to 43 and 384 to 390), on the same mock data. */
function original(focus) {
  const D = mock;
  const byId = {};
  D.tiers.forEach((t) => (byId[t.id] = { ...t, kind: 'tier' }));
  D.clusters.forEach((c) => (byId[c.id] = { ...c, kind: 'cluster' }));
  D.needs.forEach((n) => (byId[n.id] = { ...n, kind: 'need' }));
  D.tools.forEach((t) => (byId[t.id] = { ...t, kind: 'tool' }));
  const adj = {};
  D.edges.forEach((e) => { (adj[e.s] ||= []).push([e.t, e]); (adj[e.t] ||= []).push([e.s, e]); });
  const f = byId[focus];
  const one = [], near = [];
  if (f && f.kind !== 'tier') {
    const hop = (adj[focus] || []).map(([b]) => b).filter((b) => byId[b] && byId[b].kind !== 'tier');
    hop.forEach((b) => one.push([focus, b]));
    hop.forEach((b) => (adj[b] || []).slice(0, 24).forEach(([c]) => { if (c !== focus && byId[c] && byId[c].kind !== 'tier') near.push([b, c]); }));
  }
  return { one, near };
}
const serveCount = mock.edges.filter((e) => e.k === 'serves' && mock.mock.status[e.s] === 'implemented').length;

const browser = await launchBrowser();
async function visit(fragment, inspect, reducedMotion = 'reduce') {
  const opened = await openAsset(browser, 'meta.approve-test', { fragment, width: W, height: H, reducedMotion });
  try {
    await opened.page.waitForFunction(() => window.metaPanel?.ready && window.metaPanel.atRest(), null, { timeout: 20_000 });
    await inspect(opened.page);
    return opened;
  } finally {
    await opened.context.close();
  }
}
const clean = (o) => o.errors.length === 0 && o.requests.length === 0;
const dirt = (o) => [...o.errors, ...o.requests].join(' | ').slice(0, 300);
const frame = (page) => page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r(null)))));
async function focusOn(page, id) {
  await page.evaluate((x) => { location.hash = x ? `focus=${encodeURIComponent(x)}` : ''; }, id);
  await page.waitForFunction((x) => (window.metaPanel.state().focusId ?? '') === x, id, { timeout: 5000 });
  await frame(page);
}
const L7 = ['L7.1', 'L7.2', 'L7.3'];

try {
  console.log('Ticket 13: the L7 cross-references, in the meta prototype (test-only approval)');

  // 1, 2, 3, 4, 5, 8
  const TARGETS = ['tool:gas-town', 'tool:herdr', 'tool:langfuse', 'N23', '5F', '2E', 'T2'];
  let m = {};
  const main = await visit('', async (page) => {
    m.assets = await page.evaluate((codes) => window.metaPanel.assets().filter((a) => codes.includes(a.code)), L7);
    m.rest = await page.evaluate(() => ({ serve: window.metaPanel.probe('L7.1'), beams: window.metaPanel.probe('L7.2'), ribbons: window.metaPanel.probe('L7.3') }));
    m.hoods = {};
    for (const id of TARGETS) {
      await focusOn(page, id);
      m.hoods[id] = await page.evaluate(() => ({
        beams: window.metaPanel.probe('L7.2'),
        serve: window.metaPanel.probe('L7.1'),
        ribbons: window.metaPanel.probe('L7.3'),
        drawn: Object.fromEntries(['L7.1', 'L7.2', 'L7.3'].map((c) => [c, window.metaPanel.drawables(c).filter((d) => d.visible).length])),
        centre: window.metaPanel.centreViolations().filter((v) => v.code.startsWith('L7')),
      }));
    }
  });
  const byCode = Object.fromEntries(m.assets.map((a) => [a.code, a]));
  verdict(clean(main) && L7.every((c) => byCode[c]?.mode === 'real' && byCode[c].present && byCode[c].tag === null),
    `L7.1, L7.2 and L7.3 draw their real factories${clean(main) ? '' : `: ${dirt(main)}`}`);
  verdict(L7.every((c) => byCode[c].status === record(c).status && byCode[c].version === record(c).version), `all three report the registry's status and version (${L7.map((c) => `${c} ${byCode[c].status} ${byCode[c].version}`).join(', ')})`);
  const most = Object.fromEntries(L7.map((c) => [c, Math.max(...Object.values(m.hoods).map((h) => h.drawn[c]))]));
  verdict(most['L7.1'] === 1 && most['L7.2'] === 2 && most['L7.3'] === 1, `drawn meshes at most 1, 2 and 1 (measured ${most['L7.1']}, ${most['L7.2']}, ${most['L7.3']}); renderer.info calls are checked on each asset page`);

  for (const id of TARGETS) {
    const ref = original(id), got = m.hoods[id].beams;
    const same = JSON.stringify(got.one) === JSON.stringify(ref.one) && JSON.stringify(got.near) === JSON.stringify(ref.near);
    verdict(same && got.focus === id && (ref.one.length > 0 ? got.shown.one : !got.shown.one && !got.shown.near),
      `focus ${id}: ${got.one.length} one-hop and ${got.near.length} two-hop pairs, equal to the original's (${ref.one.length}, ${ref.near.length})`);
  }
  verdict(m.rest.beams.one.length === 0 && !m.rest.beams.shown.one && !m.rest.beams.shown.near, 'with no focus no beam is drawn');
  const b = m.hoods['tool:gas-town'].beams;
  verdict(b.level.one > b.level.near && b.width.one > b.width.near, `one-hop brighter than two-hop (${b.level.one.toFixed(2)} over ${b.level.near.toFixed(2)}) and wider`);

  verdict(m.rest.serve.arcs === serveCount && serveCount > 0, `serve arcs: ${m.rest.serve.arcs} arcs, one per serve edge of an implemented tool (${serveCount})`);
  verdict(m.hoods['N23'].serve.alpha < m.rest.serve.alpha && m.hoods['N23'].serve.dimmed, `serve arcs dim under focus (opacity ${m.rest.serve.alpha.toFixed(3)} to ${m.hoods['N23'].serve.alpha.toFixed(3)})`);

  const rb = m.rest.ribbons.ribbons;
  const ordered = rb.every((r, i) => i === 0 || (r.count < rb[i - 1].count ? r.width < rb[i - 1].width : r.width === rb[i - 1].width));
  verdict(rb.length > 0 && ordered && rb.every((r) => !r.lit), `${rb.length} ribbons at rest, none brightened, width by reference count (${rb.at(-1).width.toFixed(3)} at ${rb.at(-1).count} to ${rb[0].width.toFixed(3)} at ${rb[0].count})`);
  const lit2E = m.hoods['2E'].ribbons.ribbons.filter((r) => r.lit).map((r) => `${r.a}|${r.b}`).sort();
  const want2E = rb.filter((r) => r.a === '2E' || r.b === '2E').map((r) => `${r.a}|${r.b}`).sort();
  verdict(lit2E.length > 0 && JSON.stringify(lit2E) === JSON.stringify(want2E) && m.hoods['2E'].ribbons.level.lit > m.hoods['2E'].ribbons.level.rest,
    `focus 2E brightens exactly its ${want2E.length} ribbons`);

  const centre = Object.values(m.hoods).flatMap((h) => h.centre);
  verdict(centre.length === 0, `nothing of L7 inside the reserved centre${centre.length ? `: ${JSON.stringify(centre).slice(0, 200)}` : ''}`);

  // 6. unrelated stars dim and sink, and return on Escape
  let s = {};
  const stars = await visit('', async (page) => {
    const pick = await page.evaluate(() => {
      const h = window.metaPanel;
      const ids = h.free().elements.filter((e) => e.kind === 'tool').map((e) => e.id);
      return ids;
    });
    const ref = original('tool:gas-town');
    const related = new Set(['tool:gas-town', ...ref.one.flat(), ...ref.near.flat()]);
    const relatedStars = pick.filter((id) => related.has(id));
    const unrelated = pick.filter((id) => !related.has(id));
    const read = () => page.evaluate((ids) => ids.map((id) => window.metaPanel.formOf('L5.1', id)), [...relatedStars, ...unrelated]);
    const before = await read();
    await page.mouse.move(5, 5);
    await focusOn(page, 'tool:gas-town');
    const under = await read();
    await page.keyboard.press('Escape');
    await page.waitForFunction(() => window.metaPanel.state().focusId === '', null, { timeout: 5000 });
    await frame(page);
    const after = await read();
    s = { n: relatedStars.length, before, under, after, total: pick.length };
  });
  const rel = (list) => list.slice(0, s.n), unrel = (list) => list.slice(s.n);
  const key = (f) => JSON.stringify([f.at, f.opacity, f.edge, f.scale]);
  // the focused star itself grows by the focus highlight (L5.1, as before this ticket), so size is left out here
  const place = (f) => JSON.stringify([f.at, f.opacity, f.edge]);
  verdict(clean(stars) && rel(s.under).every((f, i) => place(f) === place(rel(s.before)[i]) && f.dimmed === 0),
    `under focus tool:gas-town its ${s.n} related stars (the focus included) keep their height, opacity and edges`);
  const sank = unrel(s.under).filter((f, i) => { const o = unrel(s.before)[i]; return f.dimmed === 1 && f.opacity < o.opacity && f.at[1] < o.at[1] && f.at[1] > 0; });
  verdict(sank.length === s.total - s.n, `the other ${s.total - s.n} stars dim and sink (${sank.length} measured lower and fainter)`);
  verdict(s.after.every((f, i) => key(f) === key(s.before[i]) && f.dimmed === 0), 'Escape clears the focus and every star returns to its place and look');

  // 7. motion
  const motion = (page) => page.evaluate(() => {
    const h = window.metaPanel, serve = h.probe('L7.1'), beams = h.probe('L7.2'), ribbons = h.probe('L7.3');
    return { pulse: beams.pulse, beamTime: beams.time, flow: serve.flow + ribbons.flow, serveTime: serve.time, ribbonTime: ribbons.time, grow: beams.grow };
  });
  const watch = async (page) => {
    await frame(page);
    const one = await motion(page);
    await page.waitForTimeout(400);
    await frame(page);
    return { one, two: await motion(page) };
  };
  let rm = {}, fm = {};
  const reduced = await visit('focus=tool:gas-town', async (page) => { rm = await watch(page); });
  const still = (x) => x.pulse === 0 && x.flow === 0 && x.beamTime === 0 && x.serveTime === 0 && x.ribbonTime === 0 && x.grow === 1;
  verdict(clean(reduced) && still(rm.one) && still(rm.two), 'reduced motion: no travelling pulse on the beams, no flow on the arcs or ribbons, beams drawn at once');
  const full = await visit('focus=tool:gas-town', async (page) => { fm = await watch(page); }, 'no-preference');
  verdict(clean(full) && fm.two.pulse > 0 && fm.two.flow > 0 && fm.two.beamTime > fm.one.beamTime && fm.two.serveTime > fm.one.serveTime && fm.two.ribbonTime > fm.one.ribbonTime,
    `full motion: pulses travel along the beams and flow runs along the arcs and ribbons (beam clock ${fm.one?.beamTime?.toFixed(2)} s to ${fm.two?.beamTime?.toFixed(2)} s)${clean(full) ? '' : `: ${dirt(full)}`}`);
} finally {
  await browser.close();
}
console.log(failed === 0 ? 'all checks pass' : `${failed} check(s) failed`);
if (failed > 0) process.exitCode = 1;
