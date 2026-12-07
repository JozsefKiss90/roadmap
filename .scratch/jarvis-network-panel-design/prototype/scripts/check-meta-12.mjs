/**
 * Ticket 12's checks in the meta prototype: the need glyph (L5.2) and the free note (L5.5), drawn by
 * their real factories in the test-only build that treats them (and the tool star with the looks it
 * carries) as approved. Offline, in Playwright, measured facts only through `window.metaPanel`
 * (never pixels). The mock dataset has no free notes, so the note checks load `#notes=demo`.
 *
 * Spec revision 3 redrew both as vector wires (D10, D16; ticket 37): ticket 40 rewrote row 1's look
 * (was: each one instanced mesh that is also its pick target) and kept the behaviour rows.
 *
 *   1. both draw for real, at the registry's status and version; each draws one line object in two
 *      calls (the wires and their glow), and answers picks through one instanced target that is never
 *      drawn, holding every need (or note) id (D10, D16, as check-21/37 asserts it);
 *   2. a need is drawn filled exactly when an implemented tool serves it (worked out here from
 *      mock.json's serves edges), and on day one (nothing implemented) every need is hollow;
 *   3. every need and note sits where the layout maths places it, inside its spread bound, arc and
 *      band; notes stay in the notes wedge, also while they bob; two loads place them identically;
 *   4. neither draws inside the reserved centre;
 *   5. hover on a need or a note shows the hover card, and a click focuses it (drawn larger).
 *
 * Usage, from the prototype folder: node scripts/check-meta-12.mjs [--no-build]
 */
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { NEED_Y, SPREAD_MAX, STAR_Y } from '../src/layout/index.ts';
import { frame, launchBrowser, openAsset, prototypeDir } from './page.mjs';
import { isApproved, record } from './expected.mjs';
import { FLOAT } from '../src/meta/motion.ts';

const IDS =['l5-need-glyph', 'l5-free-note', 'l5-tool-star', 'l6-implemented', 'l6-catalogued', 'l6-faint', 'l6-retired'];
if (!process.argv.includes('--no-build')) {
  execFileSync(process.execPath, ['scripts/build-meta.mjs', '--approve', IDS.join(',')], { cwd: prototypeDir, stdio: 'inherit' });
}

// the rule, from the data alone: a need is served when a serves edge comes from an implemented tool
const mock = JSON.parse(readFileSync(path.join(prototypeDir, 'src', 'data', 'mock.json'), 'utf8'));
const SERVED = new Set(mock.edges.filter((e) => e.k === 'serves' && mock.mock.status[e.s] === 'implemented').map((e) => e.t));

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

/** Everything measured on one load, in the page. */
const measure = ({ needY, starY, float = { need: 0, note: 0 } }) => {
  const h = window.metaPanel;
  const assets = Object.fromEntries(h.assets().filter((a) => a.code === 'L5.2' || a.code === 'L5.5').map((a) => [a.code, a]));
  const f = h.free();
  const norm = (a) => ((a % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
  const placement = (kind, code, base, pad = 0) => {
    const placed = f.elements.filter((e) => e.kind === kind);
    const drawn = new Map(h.elements(code).map((e) => [e.id, e]));
    const off = [], bad = [];
    for (const e of placed) {
      const d = drawn.get(e.id);
      if (!d || Math.hypot(d.at[0] - e.world[0], d.at[2] - e.world[2]) > 1e-4) off.push(e.id);
      const c = f.constellations[e.constellation];
      const a = norm(e.a), a0 = norm(c.a0), a1 = a0 + (c.a1 - c.a0);
      const lift = d ? d.at[1] - base : -1;
      if (lift < -pad - 1e-5 || lift > f.spreadMax + pad + 1e-5 || a < a0 - 1e-9 || a > a1 + 1e-9 || e.r < c.r0 - 1e-9 || e.r > c.r1 + 1e-9) bad.push(e.id);
    }
    return { count: placed.length, drawn: drawn.size, off, bad, wedge: [...new Set(placed.map((e) => e.constellation))], at: JSON.stringify(h.elements(code)) };
  };
  return {
    assets,
    pick: h.pickTargets().filter((t) => t.code === 'L5.2' || t.code === 'L5.5'),
    drawables: Object.fromEntries(['L5.2', 'L5.5'].map((c) => [c, h.drawables(c)])),
    needs: placement('need', 'L5.2', needY, float.need),
    notes: placement('note', 'L5.5', starY, float.note),
    probe: { need: h.probe('L5.2'), note: h.probe('L5.5') },
    centre: h.centreViolations().filter((v) => v.code === 'L5.2' || v.code === 'L5.5'),
    notesLabel: document.querySelector('.g-label[data-wedge="notes"]')?.textContent ?? null,
  };
};
const args = { needY: NEED_Y, starY: STAR_Y };
/** Under full motion L9.6 legend-float (approved with layout v3) lifts needs and notes by up to ±amplitude about their rest. */
const floatArgs = { ...args, float: isApproved('L9.6') ? { need: FLOAT.need.amplitude, note: FLOAT.note.amplitude } : { need: 0, note: 0 } };

try {
  console.log('Ticket 12: the need glyph and the free note, in the meta prototype (test-only approval)');
  let m1 = {}, m2 = {}, plain = {};
  const p1 = await visit('notes=demo', async (page) => { m1 = await page.evaluate(measure, args); });
  const p2 = await visit('notes=demo', async (page) => { m2 = await page.evaluate(measure, args); });
  const p0 = await visit('', async (page) => { plain = await page.evaluate(measure, args); });

  // 1. real, at the registry's status and version; one line object (two calls) and one undrawn pick target each
  const mine = ['L5.2', 'L5.5'].map((c) => m1.assets[c]);
  verdict(clean(p1) && mine.every((a) => a && a.mode === 'real' && a.present && a.tag === null), `L5.2 and L5.5 draw their real factories${clean(p1) ? '' : `: ${dirt(p1)}`}`);
  verdict(mine.every((a) => a.status === record(a.code).status && a.version === record(a.code).version), `both report the registry's status and version (${mine.map((a) => `${a.code} ${a.status} ${a.version}`).join(', ')})`);
  const pickOf = (code) => m1.pick.filter((t) => t.code === code);
  const wires = (code, pickName) => {
    const shown = m1.drawables[code].filter((d) => d.visible), pick = m1.drawables[code].find((d) => d.name === pickName);
    return { ok: shown.length === 2 && shown.some((d) => /:wires$/.test(d.name)) && shown.some((d) => /:glow$/.test(d.name)) && !!pick && !pick.visible
      && pickOf(code).length === 1 && pickOf(code)[0].name === pickName, names: shown.map((d) => d.name).join(', ') };
  };
  const needWires = wires('L5.2', 'need-glyph:needs'), noteWires = wires('L5.5', 'free-note:notes');
  verdict(needWires.ok && pickOf('L5.2')[0].ids === mock.needs.length && m1.probe.need.calls === 2,
    `all ${mock.needs.length} needs in one line object, two calls (${needWires.names}), picked through need-glyph:needs, never drawn`);
  verdict(noteWires.ok && pickOf('L5.5')[0].ids === m1.notes.count && m1.notes.count >= 5 && m1.probe.note.calls === 2,
    `all ${m1.notes.count} demo notes in one line object, two calls (${noteWires.names}), picked through free-note:notes, never drawn`);
  verdict(clean(p0) && plain.notes.count === 0 && plain.probe.note.count === 0 && /notes\s*0/.test(plain.notesLabel ?? ''),
    `without #notes=demo the mock data's notes wedge stays empty ("${plain.notesLabel}")`);

  // 2. filled exactly when served
  const drawnNeeds = m1.probe.need.needs;
  const wrong = drawnNeeds.filter((d) => (d.fill === 1) !== SERVED.has(d.id) || (d.fill !== 0 && d.fill !== 1));
  verdict(drawnNeeds.length === mock.needs.length && wrong.length === 0 && SERVED.size > 0 && SERVED.size < mock.needs.length,
    `a need is filled exactly when an implemented tool serves it: ${SERVED.size} filled, ${mock.needs.length - SERVED.size} hollow${wrong.length ? `; wrong: ${wrong.slice(0, 5).map((d) => d.id).join(', ')}` : ''}`);
  let day1 = null, back = null;
  const pd = await visit('notes=demo', async (page) => {
    await page.getByRole('button', { name: 'Day one' }).click();
    await frame(page);
    day1 = await page.evaluate(() => window.metaPanel.probe('L5.2').needs);
    await page.getByRole('button', { name: 'Mock later' }).click();
    await frame(page);
    back = await page.evaluate(() => window.metaPanel.probe('L5.2').needs);
  });
  verdict(clean(pd) && day1.every((d) => d.fill === 0 && !d.served), 'day one (nothing implemented): every need is hollow');
  verdict(back.every((d) => (d.fill === 1) === SERVED.has(d.id)), 'back to the mock data: the served needs fill again');

  // 3. placement
  verdict(m1.needs.drawn === m1.needs.count && m1.needs.off.length === 0 && m1.needs.bad.length === 0,
    `every need at its layout place, inside its spread bound, arc and band${[...m1.needs.off, ...m1.needs.bad].length ? `: ${[...m1.needs.off, ...m1.needs.bad].slice(0, 5).join(', ')}` : ''}`);
  verdict(m1.notes.drawn === m1.notes.count && m1.notes.off.length === 0 && m1.notes.bad.length === 0 && m1.notes.wedge.join() === 'notes',
    `every note at its place in the notes wedge, inside its spread bound and band${[...m1.notes.off, ...m1.notes.bad].length ? `: ${[...m1.notes.off, ...m1.notes.bad].slice(0, 5).join(', ')}` : ''}`);
  verdict(clean(p2) && m1.needs.at === m2.needs.at && m1.notes.at === m2.notes.at, 'two loads place every need and note identically');
  // full motion: the notes bob, and stay in their bound and wedge throughout
  const samples = [];
  const pm = await visit('notes=demo', async (page) => {
    for (let k = 0; k < 8; k++) {
      await page.waitForTimeout(250);
      samples.push(await page.evaluate(measure, floatArgs));
    }
  }, 'no-preference');
  const lifts = samples.map((s) => JSON.parse(s.notes.at).map((e) => e.at[1]));
  const moved = lifts[0].some((_, i) => Math.max(...lifts.map((l) => l[i])) - Math.min(...lifts.map((l) => l[i])) > 1e-3);
  const strays = samples.flatMap((s) => [...s.notes.off, ...s.notes.bad, ...s.needs.bad]);
  verdict(clean(pm) && moved && strays.length === 0, `full motion: the notes bob (over 2 s) and every need and note stays inside its bound and band (plus L9.6's float, ±${floatArgs.float.note})${strays.length ? `: ${strays.slice(0, 5).join(', ')}` : ''}`);

  // 4. the reserved centre
  verdict(m1.centre.length === 0, `neither draws inside the reserved centre${m1.centre.length ? `: ${JSON.stringify(m1.centre)}` : ''}`);

  // 5. hover and click, on a need and on a note
  for (const [kind, code, id] of [['need', 'L5.2', [...SERVED][0]], ['note', 'L5.5', JSON.parse(m1.notes.at)[0].id]]) {
    let hc = {};
    const hov = await visit('notes=demo', async (page) => {
      const at = await page.evaluate((x) => window.metaPanel.screenOf(x), id);
      await page.mouse.move(at.x, at.y);
      await page.waitForFunction(() => window.metaPanel.boxes().hover.shown, null, { timeout: 5000 }).catch(() => {});
      await frame(page);
      const hover = await page.evaluate(([c, x]) => ({ shown: window.metaPanel.boxes().hover.shown, id: window.metaPanel.state().hover, scale: window.metaPanel.formOf(c, x)?.scale }), [code, id]);
      await page.mouse.click(at.x, at.y);
      await page.waitForFunction((x) => window.metaPanel.state().focus === x, id, { timeout: 5000 }).catch(() => {});
      await page.waitForFunction(() => window.metaPanel.atRest(), null, { timeout: 15_000 }).catch(() => {});
      await frame(page);
      const focus = await page.evaluate(([c, x]) => ({ id: window.metaPanel.state().focus, scale: window.metaPanel.formOf(c, x)?.scale }), [code, id]);
      hc = { hover, focus };
    });
    verdict(clean(hov) && hc.hover.shown && hc.hover.id === id && hc.hover.scale > 1.2, `hover on the ${kind} ${id} shows the hover card and draws it larger (×${hc.hover.scale?.toFixed(2)})`);
    verdict(hc.focus.id === id && hc.focus.scale > 1.2, `a click on the ${kind} ${id} focuses it (×${hc.focus.scale?.toFixed(2)})`);
  }
} finally {
  await browser.close();
}
console.log(failed === 0 ? 'all checks pass' : `${failed} check(s) failed`);
if (failed > 0) process.exitCode = 1;
