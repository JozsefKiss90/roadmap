/**
 * Ticket 11's checks in the meta prototype: the liveness overlays L6.6 in attention, L6.7 active and
 * L6.8 idle, drawn by their real factories in the test-only build that treats them (and the tool star
 * with every status it carries) as approved. Offline, in Playwright, measured facts only through
 * `window.metaPanel` (never pixels):
 *
 *   1. the three draw for real, at the registry's status and version, and each is one instanced mesh (one draw call);
 *   2. across the whole mock dataset, each overlay marks exactly the implemented standing tools with
 *      its liveness, and never a catalogued, retired or triggered tool (read through the hook and its
 *      probe, compared with the mock data read here in Node);
 *   3. each mark sits on its star (the star's drawn place);
 *   4. the three differ by form: their own meshes and shapes (brackets, a tilted ring, a halo);
 *   5. reduced motion holds them still (no time, no motion), full motion moves them;
 *   6. the day-1 state, with nothing implemented, draws no overlay;
 *   7. the shipped page, drawing each overlay as the registry says (grey stand-in until approved, real
 *      once approved), keeps the same gate (no mark on a triggered tool).
 *
 * Usage, from the prototype folder: node scripts/check-meta-11.mjs [--no-build]
 */
import { execFileSync } from 'node:child_process';
import mock from '../src/data/mock.json' with { type: 'json' };
import { launchBrowser, openAsset, prototypeDir } from './page.mjs';
import { expectedMode, record } from './expected.mjs';

const MINE = ['l6-in-attention', 'l6-active', 'l6-idle'];
const STAR = ['l5-tool-star', 'l6-implemented', 'l6-raised', 'l6-catalogued', 'l6-faint', 'l6-retired'];
if (!process.argv.includes('--no-build')) {
  execFileSync(process.execPath, ['scripts/build-meta.mjs'], { cwd: prototypeDir, stdio: 'inherit' });
  execFileSync(process.execPath, ['scripts/build-meta.mjs', '--approve', [...MINE, ...STAR].join(',')], { cwd: prototypeDir, stdio: 'inherit' });
}
const W = 808, H = 640;
const CODES = { 'L6.6': 'attention', 'L6.7': 'active', 'L6.8': 'idle' };
let failed = 0;
function verdict(ok, what) {
  if (!ok) failed += 1;
  console.log(`  ${ok ? 'PASS' : 'FAIL'}  ${what}`);
}

// What the mock data says, read here in Node: the tools that may carry each liveness, and those that claim one but may not.
const presence = new Map(mock.tools.map((t) => [t.id, t.presence]));
const statusOf = (id) => mock.mock.status[id] ?? 'catalogued';
const claims = Object.entries(mock.mock.live);
const expected = Object.fromEntries(Object.entries(CODES).map(([code, kind]) => [code,
  claims.filter(([id, lv]) => lv === kind && statusOf(id) === 'implemented' && presence.get(id) === 'standing').map(([id]) => id).sort()]));
const barred = claims.filter(([id]) => !(statusOf(id) === 'implemented' && presence.get(id) === 'standing')).map(([id]) => id);
const notStanding = new Set(mock.tools.filter((t) => t.presence !== 'standing').map((t) => t.id));
const notImplemented = new Set(mock.tools.filter((t) => statusOf(t.id) !== 'implemented').map((t) => t.id));

const browser = await launchBrowser();
async function visit(name, fragment, reducedMotion, inspect) {
  const opened = await openAsset(browser, name, { fragment, width: W, height: H, reducedMotion });
  try {
    await opened.page.waitForFunction(() => window.metaPanel?.ready && window.metaPanel.atRest(), null, { timeout: 20_000 });
    await frame(opened.page);
    await inspect(opened.page);
    return opened;
  } finally {
    await opened.context.close();
  }
}
const clean = (o) => o.errors.length === 0 && o.requests.length === 0;
const dirt = (o) => [...o.errors, ...o.requests].join(' | ').slice(0, 300);
const frame = (page) => page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r(null)))));

/** Everything about the three overlays on one load, in the page. */
const measure = (codes) => {
  const h = window.metaPanel;
  const out = {};
  for (const code of codes) {
    const asset = h.assets().find((a) => a.code === code);
    const shown = h.elements(code).filter((e) => e.shown);
    const probe = h.probe(code);
    const drawn = h.drawn(code);
    const off = shown.filter((e) => {
      const star = h.formOf('L5.1', e.id);
      return !star || Math.hypot(star.at[0] - e.at[0], star.at[1] - e.at[1], star.at[2] - e.at[2]) > 1e-4;
    }).map((e) => e.id);
    out[code] = {
      asset, ids: shown.map((e) => e.id).sort(), off, probe,
      drawables: h.drawables(code), heights: h.heights(code),
      objects: drawn?.objects.map((o) => ({ name: o.name, type: o.type, uTime: o.uniforms.uTime ?? null, uMotion: o.uniforms.uMotion ?? null })) ?? [],
    };
  }
  return out;
};

try {
  console.log('Ticket 11: the liveness overlays L6.6 to L6.8, in the meta prototype (test-only approval)');
  console.log(`  (the mock data: ${claims.length} tools claim a liveness; ${barred.length} of them are not implemented standing tools and must carry none)`);
  let reduced = {}, moving = [], day1 = {}, standIns = {};
  const codes = Object.keys(CODES);

  const p1 = await visit('meta.approve-test', '', 'reduce', async (page) => {
    reduced = await page.evaluate(measure, codes);
    await frame(page);
    await frame(page);
    const again = await page.evaluate(measure, codes);
    reduced.still = codes.every((c) => JSON.stringify(again[c].objects) === JSON.stringify(reduced[c].objects) && JSON.stringify(again[c].ids) === JSON.stringify(reduced[c].ids));
  });

  // 1. real, at the registry's status and version, one instanced call each
  verdict(clean(p1) && codes.every((c) => reduced[c].asset.mode === 'real' && reduced[c].asset.present && reduced[c].asset.tag === null),
    `L6.6, L6.7 and L6.8 draw their real factories${clean(p1) ? '' : `: ${dirt(p1)}`}`);
  verdict(codes.every((c) => reduced[c].asset.status === record(c).status && reduced[c].asset.version === record(c).version), `all three report the registry's status and version (${codes.map((c) => `${c} ${reduced[c].asset.status} ${reduced[c].asset.version}`).join(', ')})`);
  verdict(codes.every((c) => reduced[c].asset.objects === 1 && reduced[c].drawables.length === 1 && reduced[c].objects.length === 1),
    `each draws one instanced mesh, one draw call (${codes.map((c) => `${c} ${reduced[c].drawables.map((d) => d.name).join(',')}`).join('; ')})`);

  // 2. the gate, across the mock data
  for (const [code, kind] of Object.entries(CODES)) {
    const got = reduced[code];
    verdict(got.ids.length > 0 && JSON.stringify(got.ids) === JSON.stringify(expected[code]),
      `${code} ${kind}: marks exactly the ${expected[code].length} implemented standing tool(s) with that liveness (${got.ids.join(', ')})`);
  }
  const all = codes.flatMap((c) => reduced[c].ids);
  verdict(all.every((id) => !notStanding.has(id) && !notImplemented.has(id)) && !barred.some((id) => all.includes(id)),
    `no overlay on any catalogued, retired or triggered tool, across all ${mock.tools.length} tools (${barred.length} barred claims, ${barred.filter((id) => presence.get(id) === 'triggered').length} of them triggered)`);
  verdict(codes.every((c) => reduced[c].probe.marks.every((m) => m.status === 1 && m.standing && m.kind === CODES[c])),
    'each asset reports every mark on an implemented (status 1) standing tool of its own liveness');

  // 3. on its star
  verdict(codes.every((c) => reduced[c].off.length === 0), `every mark sits on its star${codes.flatMap((c) => reduced[c].off).slice(0, 3).join(', ')}`);

  // 4. form
  const names = codes.map((c) => reduced[c].drawables[0].name);
  const span = (c) => { const h = reduced[c].heights; return h ? h.max - h.min : 0; };
  verdict(new Set(names).size === 3 && names.join() === 'liveness:attention,liveness:active,liveness:idle',
    `three distinct forms, each its own mesh: ${names.join(', ')}`);
  verdict(codes.every((c) => reduced[c].heights.vertices > 0 && span(c) > 0.05),
    `each frames its star (vertical span ${codes.map((c) => `${c} ${span(c).toFixed(3)}`).join(', ')})`);

  // 5. motion
  verdict(reduced.still && codes.every((c) => reduced[c].objects[0].uTime === 0 && reduced[c].objects[0].uMotion === 0),
    'reduced motion: steady brackets, a static ring, a steady halo (no time, no motion, nothing changes across frames)');
  const p2 = await visit('meta.approve-test', '', 'no-preference', async (page) => {
    const a = await page.evaluate(measure, codes);
    await page.waitForTimeout(300);
    await frame(page);
    const b = await page.evaluate(measure, codes);
    moving = codes.map((c) => ({ code: c, t0: a[c].objects[0].uTime, t1: b[c].objects[0].uTime, motion: b[c].objects[0].uMotion }));
  });
  verdict(clean(p2) && moving.every((m) => m.motion === 1 && m.t1 > m.t0),
    `full motion: every overlay's clock runs (${moving.map((m) => `${m.code} ${m.t0?.toFixed(2)}→${m.t1?.toFixed(2)} s`).join(', ')})`);
  verdict(codes.map((c) => reduced[c].probe.kinds[0].period).join() === '1.2,2,6', 'periods: bracket pulse 1.2 s, ring orbit 2 s, halo breath 6 s');

  // 6. day 1: nothing implemented, nothing live
  const p3 = await visit('meta.approve-test', '#state=day1', 'reduce', async (page) => { day1 = await page.evaluate(measure, codes); });
  verdict(clean(p3) && codes.every((c) => day1[c].ids.length === 0), 'the day-1 state draws no liveness overlay');

  // 7. the shipped page, each overlay drawn as the registry says
  const p4 = await visit('meta', '', 'reduce', async (page) => { standIns = await page.evaluate(measure, codes); });
  verdict(clean(p4) && codes.every((c) => standIns[c].asset.mode === expectedMode(c) && JSON.stringify(standIns[c].ids) === JSON.stringify(expected[c])),
    `the shipped page's overlays, drawn as the registry says, keep the same gate (${codes.map((c) => `${c} ${standIns[c].asset.mode} ${standIns[c].ids.length}`).join(', ')})`);
} finally {
  await browser.close();
}
console.log(failed === 0 ? 'all checks pass' : `${failed} check(s) failed`);
if (failed > 0) process.exitCode = 1;
