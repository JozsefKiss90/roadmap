/**
 * Ticket 16's checks in the meta prototype: the live legend. Offline, in Playwright, measured facts
 * only through `window.metaPanel` (scene-graph reports, renderer counts, boxes), never pixels.
 *
 *   1. every legend entry, the 5 kinds and the 8 statuses, maps to a registered 3D asset present in
 *      the scene; "Implemented, raised" and "Catalogued, faint" stay one entry each with both renders;
 *   2. the icons come from one shared offscreen render: one WebGL context for the whole legend (counted
 *      on the page), one renderer in the hook, every icon drawn, every entry's canvas a 2D copy;
 *      an icon is its asset's real render exactly when every asset whose look it shows is approved at
 *      its version (shipped build) or named in the override (test build), and a grey stand-in otherwise;
 *   3. hovering an entry highlights exactly the matching elements: per asset, the lit elements are
 *      exactly those the entry names (from the mock data, worked out here) and the rest recede;
 *   4. clicking an entry isolates it; clicking it again, or Escape, clears it;
 *   5. the Legend toggle still opens and closes the legend, which stays inside the panel bounds;
 *   6. reduced motion: the icons stand still; otherwise they turn.
 *
 * Usage, from the prototype folder: node scripts/check-meta-16.mjs [--no-build]
 */
import { execFileSync } from 'node:child_process';
import mock from '../src/data/mock.json' with { type: 'json' };
import { DEMO_NOTE_IDS } from '../src/assets/l5-free-note/demo.ts';
import { launchBrowser, openAsset, prototypeDir } from './page.mjs';
import { iconDraws } from '../src/meta/legend-icons.ts';
import { resolveMode } from '../src/meta/compose.ts';
import { resolveAsset } from '../src/registry.ts';

const IDS = ['l2-tier-plate', 'l2-meander-border', 'l2-sigil-ring', 'l4-cluster-cartouche', 'l5-tool-star', 'l5-need-glyph', 'l5-cluster-icon', 'l5-tier-icon', 'l5-free-note',
  'l6-implemented', 'l6-raised', 'l6-catalogued', 'l6-faint', 'l6-retired', 'l6-in-attention', 'l6-active', 'l6-idle'];
if (!process.argv.includes('--no-build')) {
  execFileSync(process.execPath, ['scripts/build-meta.mjs'], { cwd: prototypeDir, stdio: 'inherit' });
  execFileSync(process.execPath, ['scripts/build-meta.mjs', '--approve', IDS.join(',')], { cwd: prototypeDir, stdio: 'inherit' });
}
const W = 808, H = 640;
let failed = 0;
function verdict(ok, what) {
  if (!ok) failed += 1;
  console.log(`  ${ok ? 'PASS' : 'FAIL'}  ${what}`);
}
const browser = await launchBrowser();
async function visit(id, fragment, reducedMotion, inspect) {
  const opened = await openAsset(browser, id, { fragment, width: W, height: H, reducedMotion });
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
const same = (a, b) => a.length === b.length && [...a].sort().join() === [...b].sort().join();

// ---------- what each entry names, worked out from the mock data (independently of the page) ----------
const kindOf = new Map();
mock.tiers.forEach((t) => kindOf.set(t.id, 'tier'));
mock.clusters.forEach((c) => kindOf.set(c.id, 'cluster'));
mock.needs.forEach((n) => kindOf.set(n.id, 'need'));
mock.tools.forEach((t) => kindOf.set(t.id, 'tool'));
DEMO_NOTE_IDS.forEach((id) => kindOf.set(id, 'note'));
const statusOf = (id) => mock.mock.status[id] ?? 'catalogued';
const liveOf = (id) => (statusOf(id) === 'implemented' ? mock.mock.live[id] : undefined);
const KINDS = ['tool', 'need', 'cluster', 'tier', 'note'];
const STATUSES = ['implemented', 'catalogued', 'retired', 'attention', 'active', 'idle'];
function names(key, id) {
  if (KINDS.includes(key)) return kindOf.get(id) === key;
  if (kindOf.get(id) !== 'tool') return false;
  return ['implemented', 'catalogued', 'retired'].includes(key) ? statusOf(id) === key : liveOf(id) === key;
}
const expectedAll = (key) => [...kindOf.keys()].filter((id) => names(key, id));
/** The assets that draw network elements and report their legend reading. */
const PARTS = ['L2.1', 'L4.1', 'L5.1', 'L5.2', 'L5.5', 'L6.2', 'L6.5', 'L6.6', 'L6.7', 'L6.8'];
const readParts = (page) => page.evaluate((codes) => Object.fromEntries(codes.map((c) => [c, window.metaPanel.probe(c)?.legend ?? null])), PARTS);

try {
  console.log('Ticket 16: the live legend, in the meta prototype');

  for (const [id, approve] of [['meta', []], ['meta.approve-test', IDS]]) {
    const label = id === 'meta' ? 'shipped build' : 'test build (network assets approved)';
    /** The mode an icon must be drawn in: real only when every look it shows is approved (or overridden). */
    const iconMode = (code) => iconDraws(code).every((c) => resolveMode(resolveAsset(c), approve) === 'real') ? 'real' : 'stand-in';

    // 1 and 2: entries, assets, the one shared render, and its modes
    let r = {};
    const o = await visit(id, 'notes=demo', 'reduce', async (page) => {
      // count the canvases given a WebGL context, from a fresh load, before and after the legend opens
      await page.addInitScript(() => {
        const made = new Set();
        const get = HTMLCanvasElement.prototype.getContext;
        HTMLCanvasElement.prototype.getContext = function (type, ...rest) {
          const ctx = get.call(this, type, ...rest);
          if (ctx && /webgl/.test(String(type))) made.add(this);
          return ctx;
        };
        window.__webglCanvases = () => made.size;
      });
      await page.reload();
      await page.waitForFunction(() => window.metaPanel?.ready && window.metaPanel.atRest(), null, { timeout: 15_000 });
      const before = await page.evaluate(() => ({ contexts: window.__webglCanvases(), legend: window.metaPanel.legend() }));
      await page.getByRole('button', { name: 'Legend' }).click();
      await frame(page);
      const open = await page.evaluate(() => {
        const h = window.metaPanel;
        const present = new Map(h.assets().map((a) => [a.code, a]));
        const entries = [...document.querySelectorAll('.g-legend .li')].map((li) => ({
          key: li.dataset.legend, text: li.textContent.trim(),
          codes: li.dataset.asset.split(' ').map((c) => ({ c, present: !!present.get(c)?.present, registered: !!present.get(c) && present.get(c).status !== 'not started' })),
          icons: [...li.querySelectorAll('canvas[data-icon]')].map((c) => ({ code: c.dataset.icon, mode: c.dataset.mode, w: c.getBoundingClientRect().width, gl: !!c.getContext('webgl') || !!c.getContext('webgl2') })),
          role: li.getAttribute('role'), tab: li.tabIndex,
        }));
        return { contexts: window.__webglCanvases(), legend: h.legend(), entries };
      });
      await page.getByRole('button', { name: 'Legend' }).click();
      await frame(page);
      await page.getByRole('button', { name: 'Legend' }).click();
      await frame(page);
      const again = await page.evaluate(() => ({ contexts: window.__webglCanvases(), legend: window.metaPanel.legend() }));
      r = { before, open, again };
    });
    const { before, open, again } = r;
    const entries = open.entries ?? [];
    const codes = entries.flatMap((e) => e.codes);
    const statusCodes = new Set(codes.map((x) => x.c).filter((c) => /^L6\.[1-8]$/.test(c)));
    verdict(clean(o) && entries.length === 11 && entries.slice(0, 5).map((e) => e.key).join() === KINDS.join() && entries.slice(5).map((e) => e.key).join() === STATUSES.join(),
      `${label}: 11 entries, the 5 kinds and 6 status lines ${clean(o) ? '' : dirt(o)}`);
    verdict(codes.length === 15 && codes.every((x) => x.present && x.registered) && statusCodes.size === 8,
      `${label}: every entry maps to a registered 3D asset present in the scene, all 8 statuses (L6.1 to L6.8) covered: ${codes.map((x) => x.c).join(' ')}`);
    const two = (key, a, b) => { const e = entries.find((x) => x.key === key); return e && e.icons.map((i) => i.code).join() === `${a},${b}`; };
    verdict(two('implemented', 'L6.1', 'L6.2') && two('catalogued', 'L6.3', 'L6.4') && entries.filter((e) => e.icons.length === 1).length === 9,
      `${label}: "Implemented, raised" and "Catalogued, faint" are one entry each with both renders; every other entry one render`);
    const icons = open.legend?.icons;
    verdict(before.legend?.icons.renderers === 0 && icons?.renderers === 1 && again.legend?.icons.renderers === 1,
      `${label}: one shared renderer for the legend (hook: ${before.legend?.icons.renderers} closed, ${icons?.renderers} open, ${again.legend?.icons.renderers} after closing and opening again)`);
    verdict(open.contexts - before.contexts === 1 && again.contexts === open.contexts,
      `${label}: one WebGL context for all ${icons?.icons.length} icons (page canvases with WebGL: ${before.contexts} closed, ${open.contexts} open, ${again.contexts} reopened)`);
    verdict(icons?.icons.length === 13 && icons.icons.every((i) => i.calls > 0 && i.targets === 1) && entries.every((e) => e.icons.every((i) => !i.gl && i.w > 0)),
      `${label}: all 13 icons drawn by the shared render (draw calls each: ${icons?.icons.map((i) => i.calls).join(',')}), each copied into a 2D canvas`);
    const wrongIcons = (icons?.icons ?? []).filter((i) => i.mode !== iconMode(i.code)).map((i) => `${i.code} ${i.mode}`);
    verdict(!!icons && wrongIcons.length === 0 && entries.every((e) => e.icons.every((i) => i.mode === iconMode(i.code))),
      `${label}: each icon is its asset's real render once every look it shows is approved, else a grey stand-in marked as one (real: ${(icons?.icons ?? []).filter((i) => i.mode === 'real').map((i) => i.code).join(' ') || 'none'})${wrongIcons.length ? `; wrong: ${wrongIcons.join(', ')}` : ''}`);
    verdict(entries.every((e) => e.role === 'button' && e.tab === 0), `${label}: every entry is a keyboard-reachable button`);

    // 3 and 4: hover highlights exactly the matches; click isolates; again or Escape clears
    const hl = {}, iso = {};
    const o2 = await visit(id, 'notes=demo&legend=on', 'reduce', async (page) => {
      for (const key of [...KINDS, ...STATUSES]) {
        await page.locator(`.g-legend .li[data-legend="${key}"]`).hover();
        await frame(page);
        hl[key] = { parts: await readParts(page), hot: await page.evaluate(() => [...document.querySelectorAll('.g-legend .li.hot')].map((x) => x.dataset.legend)), state: await page.evaluate(() => window.metaPanel.legend()) };
      }
      await page.mouse.move(W - 60, H - 60);
      await frame(page);
      iso.none = { parts: await readParts(page), state: await page.evaluate(() => window.metaPanel.legend()) };
      const click = async (key) => { await page.locator(`.g-legend .li[data-legend="${key}"]`).click(); await page.mouse.move(W - 60, H - 60); await frame(page); };
      const read = async () => ({ parts: await readParts(page), state: await page.evaluate(() => window.metaPanel.legend()), pressed: await page.evaluate(() => [...document.querySelectorAll('.g-legend .li[aria-pressed="true"]')].map((x) => x.dataset.legend)) });
      await click('retired');
      iso.retired = await read();
      await click('need');
      iso.moved = await read();
      await click('need');
      iso.again = await read();
      await click('attention');
      iso.attention = await read();
      await page.keyboard.press('Escape');
      await frame(page);
      iso.escape = await read();
      await page.locator('.g-legend .li[data-legend="cluster"]').focus();
      await page.keyboard.press('Enter');
      await frame(page);
      iso.keyboard = await read();
      await page.keyboard.press('Escape');
      await frame(page);
    });
    verdict(clean(o2), `${label}: hover and isolate leave the console clean ${clean(o2) ? '' : dirt(o2)}`);
    const exact = [];
    for (const key of [...KINDS, ...STATUSES]) {
      const { parts, hot, state } = hl[key];
      let ok = state?.hover === key && state?.isolate === null && hot.join() === key;
      const lit = new Set();
      for (const code of PARTS) {
        const p = parts[code];
        if (!p) { ok = false; continue; }
        p.lit.forEach((x) => lit.add(x));
        const seen = [...p.lit, ...p.receded];
        ok &&= p.isolated.length === 0 && p.lit.every((x) => names(key, x)) && p.receded.every((x) => !names(key, x)) && same(seen, [...new Set(seen)]);
      }
      const want = expectedAll(key);
      ok &&= same([...lit], want);
      if (!ok) exact.push(`${key} (lit ${lit.size}, want ${want.length})`);
      hl[key].count = `${key} ${lit.size}`;
    }
    verdict(exact.length === 0, `${label}: hovering each entry highlights exactly its elements and recedes the rest (${Object.values(hl).map((x) => x.count).join(', ')})${exact.length ? ' failed: ' + exact.join('; ') : ''}`);
    const quiet = (parts) => PARTS.every((c) => parts[c] && parts[c].lit.length === 0 && parts[c].receded.length === 0 && parts[c].isolated.length === 0);
    verdict(iso.none.state?.hover === null && quiet(iso.none.parts), `${label}: leaving the legend clears the highlight`);
    const isolatedRight = (r, key) => r.state?.isolate === key && r.pressed.join() === key && PARTS.every((c) => {
      const p = r.parts[c];
      return p && p.lit.length === 0 && p.receded.length === 0 && p.isolated.every((x) => !names(key, x));
    }) && (() => {
      // every element the entry does not name is isolated away by the asset that draws it, and nothing it names is
      const away = new Set(PARTS.flatMap((c) => r.parts[c].isolated));
      const star = r.parts['L5.1'];
      return [...away].every((x) => !names(key, x)) && away.size > 0 && (key !== 'retired' || star.isolated.length === mock.tools.length - expectedAll('retired').length);
    })();
    verdict(isolatedRight(iso.retired, 'retired'), `${label}: clicking "Retired" isolates it (${iso.retired.parts['L5.1']?.isolated.length} other stars and every other element fade away)`);
    verdict(isolatedRight(iso.moved, 'need'), `${label}: clicking "Need" moves the isolation to the needs`);
    verdict(iso.again.state?.isolate === null && iso.again.pressed.length === 0 && quiet(iso.again.parts), `${label}: clicking "Need" again clears it`);
    verdict(isolatedRight(iso.attention, 'attention') && iso.escape.state?.isolate === null && quiet(iso.escape.parts), `${label}: Escape clears an isolation ("In attention")`);
    // keyboard focus on an entry previews it as a hover does, so the isolated entry also reads lit
    verdict(iso.keyboard.state?.isolate === 'cluster' && iso.keyboard.state?.hover === 'cluster' && iso.keyboard.pressed.join() === 'cluster'
      && same(iso.keyboard.parts['L4.1'].lit, expectedAll('cluster')) && iso.keyboard.parts['L5.1'].isolated.length === mock.tools.length,
      `${label}: Enter on a focused entry isolates it ("Cluster"), its focus previewing it`);
  }

  // 5: the Legend toggle, the panel bounds, the controls left clear
  let tg = {};
  const o3 = await visit('meta', '', 'reduce', async (page) => {
    const closed0 = await page.evaluate(() => window.metaPanel.boxes().legend.shown);
    await page.getByRole('button', { name: 'Legend' }).click();
    await frame(page);
    const open = await page.evaluate(() => {
      const b = window.metaPanel.boxes(), l = b.legend.box, g = b.stage, c = document.querySelector('.g-ctl').getBoundingClientRect();
      return { shown: b.legend.shown, inside: l.x >= g.x && l.y >= g.y && l.x + l.w <= g.x + g.w && l.y + l.h <= g.y + g.h, clear: l.x + l.w <= c.left - 4 || l.y >= c.bottom, gap: c.left - (l.x + l.w) };
    });
    await page.locator('.g-legend .li[data-legend="tool"]').click();
    await frame(page);
    const isolated = await page.evaluate(() => window.metaPanel.legend().isolate);
    await page.getByRole('button', { name: 'Legend' }).click();
    await frame(page);
    const closed = await page.evaluate(() => ({ shown: window.metaPanel.boxes().legend.shown, legend: window.metaPanel.legend() }));
    tg = { closed0, open, isolated, closed };
  });
  verdict(clean(o3) && !tg.closed0 && tg.open.shown && !tg.closed.shown, 'the Legend toggle opens and closes the legend');
  verdict(tg.open.inside && tg.open.clear, `the open legend stays inside the panel and clear of the controls (${tg.open.gap?.toFixed(1)} px)`);
  verdict(tg.isolated === 'tool' && tg.closed.legend?.isolate === null && tg.closed.legend?.icons.turning === false, 'closing the legend clears its isolation and stops the icons');

  // 6: reduced motion stands the icons still; full motion turns them
  const motion = {};
  for (const rm of ['reduce', 'no-preference']) {
    const o4 = await visit('meta', 'legend=on', rm, async (page) => {
      await frame(page);
      const a = await page.evaluate(() => window.metaPanel.legend().icons);
      await page.waitForTimeout(700);
      const b = await page.evaluate(() => window.metaPanel.legend().icons);
      motion[rm] = { a, b };
    });
    motion[rm].clean = clean(o4);
  }
  const still = motion.reduce, moving = motion['no-preference'];
  verdict(still.clean && !still.a.turning && !still.b.turning && still.a.angle === still.b.angle && still.a.frames === still.b.frames,
    `reduced motion: the icons stand still (angle ${still.a.angle} to ${still.b.angle}, renders ${still.a.frames} to ${still.b.frames})`);
  verdict(moving.clean && moving.b.turning && moving.b.angle !== moving.a.angle && moving.b.frames > moving.a.frames,
    `full motion: the icons turn slowly (${(moving.b.angle - moving.a.angle).toFixed(2)} rad in 0.7 s)`);
} finally {
  await browser.close();
}
console.log(failed === 0 ? 'all checks pass' : `${failed} check(s) failed`);
if (failed > 0) process.exitCode = 1;
