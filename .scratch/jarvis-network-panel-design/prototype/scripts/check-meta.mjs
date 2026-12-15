/**
 * The meta prototype's checks (ticket 04), against the built page, offline, in Playwright. Measured
 * facts only, read through the page's test hook (window.metaPanel) and screen boxes, never pixels.
 *
 * Usage, from the prototype folder: node scripts/check-meta.mjs [--no-build]
 * It builds dist/meta.html and the test-only dist/meta.approve-test.html first, unless --no-build.
 */
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright';
import { REGISTRY } from '../src/registry.ts';
import { builtPathOf, frame, launchBrowser, openAsset, prototypeDir, viewportOf } from './page.mjs';
import { COMPOSITION } from '../src/meta/compose.ts';
import { expectedMode } from './expected.mjs';
import { GEM_TOP } from '../src/assets/l4-cluster-cartouche/crystal.ts';

// The approval subject: the first 3D asset still drawn by a stand-in on the shipped page (no carries),
// which the test build treats as approved. Was L0.1 until the owner approved it (2026-12-04).
const SUBJECT = (COMPOSITION.find((e) => !e.carries && expectedMode(e.code) === 'stand-in') ?? COMPOSITION[0]).code;
const SUBJECT_ID = REGISTRY.find((r) => r.code === SUBJECT).id;

if (!process.argv.includes('--no-build')) {
  execFileSync(process.execPath, ['scripts/build-meta.mjs'], { cwd: prototypeDir, stdio: 'inherit' });
  execFileSync(process.execPath, ['scripts/build-meta.mjs', '--approve', SUBJECT_ID], { cwd: prototypeDir, stdio: 'inherit' });
}

let failed = 0;
/** @param {boolean} ok @param {string} what */
function verdict(ok, what) {
  if (!ok) failed += 1;
  console.log(`  ${ok ? 'PASS' : 'FAIL'}  ${what}`);
}
const W = 1440, H = 900;
const THREE_CODES = REGISTRY.filter((r) => r.drawnBy === 'three').map((r) => r.code);
/** @param {{x:number,y:number,w:number,h:number}|null} inner @param {{x:number,y:number,w:number,h:number}|null} outer */
const inside = (inner, outer) => !!inner && !!outer && inner.x >= outer.x - 0.5 && inner.y >= outer.y - 0.5 && inner.x + inner.w <= outer.x + outer.w + 0.5 && inner.y + inner.h <= outer.y + outer.h + 0.5;
const contains = (b, p) => !!b && p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h;

const browser = await launchBrowser();
/** Opens the meta page, waits for ready and rest, runs `inspect`, closes it, and returns its console. */
async function visit(fragment, inspect, { id = 'meta', reducedMotion = 'reduce', titles = 'on' } = {}) {
  const opened = await openAsset(browser, id, { fragment, width: W, height: H, reducedMotion, titles });
  try {
    await opened.page.waitForFunction(() => window.metaPanel?.ready && window.metaPanel.atRest(), null, { timeout: 15_000 });
    await inspect?.(opened.page);
    return opened;
  } finally {
    await opened.context.close();
  }
}
const clean = (o) => o.errors.length === 0 && o.requests.length === 0;
const dirt = (o) => [...o.errors, ...o.requests].join(' | ').slice(0, 300);
const rest = (page) => page.waitForFunction(() => window.metaPanel.atRest(), null, { timeout: 10_000 });
/** Waits for two drawn frames, so the scene reflects the last change. */
const canvasBox = async (page) => page.locator('.galaxy canvas').boundingBox();

try {
  // ---------- 1. ready, offline; the registry resolved; stand-ins labelled ----------
  console.log('Registry and stand-ins');
  let assets = [], tagTexts = [], shippedOverride = null, shippedNote = 0;
  const first = await visit('', async (page) => {
    assets = await page.evaluate(() => window.metaPanel.assets());
    shippedOverride = await page.evaluate(() => window.metaPanel.approveOverride);
    shippedNote = await page.locator('.test-build').count();
    tagTexts = await page.locator('.si-tag').allTextContents();
  });
  verdict(clean(first), `reaches ready offline with no console error and no request${clean(first) ? '' : `: ${dirt(first)}`}`);
  verdict(REGISTRY.every((r) => assets.some((a) => a.code === r.code && a.id === r.id)) && assets.length === REGISTRY.length, `every asset id of the spec (${REGISTRY.length}) resolves through the registry`);
  const three = assets.filter((a) => a.drawnBy === 'three');
  const recordOf = (code) => REGISTRY.find((r) => r.code === code);
  const drawnRight = (a) => a.present && a.status === recordOf(a.code).status && a.version === recordOf(a.code).version && a.mode === expectedMode(a.code)
    && (a.mode === 'stand-in' ? a.tag === `${a.code} stand-in` : a.tag === null && !String(a.group).startsWith('stand-in'));
  const standIns = THREE_CODES.filter((code) => expectedMode(code) === 'stand-in');
  verdict(three.length === THREE_CODES.length && three.every(drawnRight),
    `every 3D asset (${three.length}) is present, a tagged stand-in until approved at its version and its real factory once approved (stand-ins: ${standIns.join(' ') || 'none'})${three.every(drawnRight) ? '' : `; wrong: ${three.filter((a) => !drawnRight(a)).map((a) => `${a.code} ${a.mode} ${a.status} ${a.version} ${a.tag}`).join(', ')}`}`);
  verdict(standIns.every((code) => tagTexts.includes(`${code} stand-in`)) && tagTexts.every((t) => standIns.includes(t.replace(/ stand-in$/, ''))),
    `each stand-in, and only a stand-in, shows its tag on the page ("<code> stand-in"): ${tagTexts.length} tags`);
  verdict(assets.filter((a) => a.drawnBy === 'dom').every((a) => a.present), 'every DOM overlay asset (L2.4, L2.5, L8.3 to L8.8) is on the page');

  // ---------- 2. an unapproved asset: stand-in now, real once approved (test-only build) ----------
  console.log(`${SUBJECT}, before and after approval`);
  const subjectNow = assets.find((a) => a.code === SUBJECT);
  const subjectExpected = expectedMode(SUBJECT);
  verdict(subjectNow.mode === subjectExpected && (subjectExpected === 'real' || (subjectNow.group === `stand-in ${SUBJECT}` && subjectNow.status !== 'approved')),
    `${SUBJECT} is "${subjectNow.status}" at ${subjectNow.version}: drawn by its ${subjectNow.mode === 'real' ? 'real factory' : 'stand-in'}`);
  let approved = [];
  const appr = await visit('', async (page) => { approved = await page.evaluate(() => window.metaPanel.assets()); }, { id: 'meta.approve-test' });
  const subjectReal = approved.find((a) => a.code === SUBJECT);
  verdict(clean(appr) && subjectReal.mode === 'real' && subjectReal.present && !String(subjectReal.group).startsWith('stand-in') && subjectReal.tag === null,
    `with ${SUBJECT} treated as approved (test build), it draws its real factory, group "${subjectReal.group}"${clean(appr) ? '' : `: ${dirt(appr)}`}`);
  const others = approved.filter((a) => a.drawnBy === 'three' && a.code !== SUBJECT);
  verdict(others.every((a) => a.mode === expectedMode(a.code, [SUBJECT_ID])), `every other 3D asset is drawn as the registry says in the test build (${others.filter((a) => a.mode === 'stand-in').length} stand-ins)`);
  verdict(Array.isArray(shippedOverride) && shippedOverride.length === 0 && shippedNote === 0 && !readFileSync(builtPathOf('meta'), 'utf8').includes(`Test build: treats ${SUBJECT_ID}`),
    `the shipped dist/meta.html carries no approval override (override ${JSON.stringify(shippedOverride)}, test-build notes ${shippedNote})`);

  // ---------- 3. existing elements to preserve ----------
  console.log('Existing elements');
  let el = {};
  const preserve = await visit('', async (page) => {
    el = await page.evaluate(() => {
      const h = window.metaPanel;
      return {
        plates: h.elements('L2.1').map((e) => e.id), cells: h.elements('L4.1').length, stars: h.elements('L5.1').length, needs: h.elements('L5.2').length,
        rings: h.heights('L3.1').vertices, halos: h.heights('L3.2').vertices, arcs: h.heights('L7.1').vertices, beams: h.heights('L7.2').vertices,
        // ticket 15: a tier label's text less its numeral chip
        tierLabels: [...document.querySelectorAll('.g-label[data-focus]')].map((b) => [...b.childNodes].filter((n) => !n.classList?.contains('num')).map((n) => n.textContent).join('')), notesLabel: document.querySelector('.g-label[data-wedge="notes"]')?.textContent,
        header: document.querySelector('[data-region=centre] .rh h2')?.textContent, meta: document.querySelector('[data-region=centre] .rh .meta')?.textContent,
        controls: [...document.querySelectorAll('.g-ctl button')].map((b) => b.textContent.trim()),
        word: document.querySelector('.g-word .w')?.textContent, hint: document.querySelector('.g-hint')?.textContent,
      };
    });
  });
  verdict(clean(preserve) && el.plates.length === 9 && el.plates.includes('notes'), `tier plates and the notes wedge: ${el.plates.length} wedges`);
  verdict(el.tierLabels.length === 8 && el.tierLabels.every((t, i) => t.startsWith(`T${i}`)) && /^notes/.test(el.notesLabel ?? ''), 'tier labels T0 to T7 and the notes wedge label');
  verdict(el.cells === 57, `cluster cells at the rim: ${el.cells}`);
  verdict(el.rings > 0 && el.halos > 0, 'guide rings and dotted orbit halos');
  verdict(el.stars === 864 && el.needs === 33, `stars ${el.stars} and needs ${el.needs}`);
  verdict(el.arcs === 0 && el.beams === 0, 'no relation drawn at rest: no serve arcs, no beams without a focus (spec revision 3, D11, approved 2026-12-07)');
  verdict(el.header === 'Network' && el.meta === '39 implemented of 864 tools', `header and meta counts: "${el.header}", "${el.meta}"`);
  // L8.5 v4 (the owner, 2026-12-07): Dim and Hide are one toggle, reading Dim until pressed; Titles shows or hides the tier titles
  verdict(el.controls.join() === 'Dim,Titles,Legend,Reset', `controls: ${el.controls.join(', ')}`);
  verdict(el.word === 'Galaxy' && /drag to turn/.test(el.hint ?? ''), 'galaxy word and hint');
  let day1 = '';
  await visit('state=day1', async (page) => { day1 = await page.locator('[data-region=centre] .rh .meta').textContent(); });
  verdict(day1 === '0 implemented of 864 tools', `day one counts: "${day1}"`);

  // Legend: both columns, every entry, each mapped to a 3D asset present in the scene.
  let legend = { cols: [], entries: [], codes: [], shown: false, box: null, stage: null };
  const leg = await visit('', async (page) => {
    await page.getByRole('button', { name: 'Legend' }).click();
    legend = await page.evaluate(() => {
      const present = new Set(window.metaPanel.assets().filter((a) => a.present).map((a) => a.code));
      const b = window.metaPanel.boxes();
      return {
        cols: [...document.querySelectorAll('.g-legend .h')].map((x) => x.textContent),
        entries: [...document.querySelectorAll('.g-legend .li')].map((x) => x.textContent),
        codes: [...document.querySelectorAll('.g-legend .li')].flatMap((x) => x.dataset.asset.split(' ').map((c) => [c, present.has(c)])),
        shown: b.legend.shown, box: b.legend.box, stage: b.stage,
      };
    });
  });
  verdict(clean(leg) && legend.shown && legend.cols.join() === 'Kinds,Status' && legend.entries.length === 11, `legend opens with both columns and 11 entries`);
  verdict(legend.codes.length === 15 && legend.codes.every(([, ok]) => ok), `every legend entry (5 kinds, 8 statuses) maps to a present registered asset: ${legend.codes.map(([c]) => c).join(' ')}`);
  verdict(inside(legend.box, legend.stage), 'the legend stays inside the panel');

  // Hover card, tier hover, focus, flights, beams, focus halo, galaxy word.
  let hov = {}, tierHover = '', foc = {};
  const inter = await visit('', async (page) => {
    const star = await page.evaluate(() => {
      const f = window.metaPanel.free().elements.filter((e) => e.kind === 'tool' && e.base > 0.1);
      const st = f.map((e) => ({ id: e.id, at: window.metaPanel.screenOf(e.id) })).find((e) => window.metaPanel.pickAt(e.at.canvasX, e.at.canvasY) === e.id);
      return st;
    });
    await page.mouse.move(star.at.x, star.at.y);
    await page.waitForSelector('.g-hover.show');
    hov = await page.evaluate((id) => ({ id, state: window.metaPanel.state().hover, text: document.querySelector('.g-hover').textContent, b: window.metaPanel.boxes(), reticle: window.metaPanel.heights('L8.1').vertices }), star.id);
    await page.locator('.g-label[data-focus="T3"]').hover();
    tierHover = await page.evaluate(() => window.metaPanel.state().tierHover);
    await page.mouse.move(star.at.x, star.at.y);
    await page.mouse.down();
    await page.mouse.up();
    await page.waitForFunction((id) => window.metaPanel.state().focus === id, star.id);
    await rest(page);
    // Under reduced motion the panel is at rest at once; the focus reaches the assets on the next drawn frame.
    await frame(page);
    foc = await page.evaluate(() => {
      const h = window.metaPanel, s = h.state();
      return { focus: s.focus, target: s.camera.target, distance: s.camera.distance, beams: h.heights('L7.2').vertices, halo: h.heights('L8.2').vertices, word: document.querySelector('.g-word .w').textContent, label: h.boxes().focusLabel, stage: h.boxes().stage, hash: location.hash };
    });
  }, { reducedMotion: 'reduce' });
  verdict(clean(inter) && hov.state === hov.id && hov.text.length > 0 && hov.reticle > 0, `hovering a star shows the hover card and the reticle (L8.1 ${expectedMode('L8.1')}, ${hov.id})`);
  verdict(inside(hov.b?.hover.box, hov.b?.stage), 'the hover card stays inside the panel');
  verdict(tierHover === 'T3', 'hovering a tier label hovers its tier');
  verdict(foc.focus && foc.beams > 0 && foc.halo > 0 && foc.word === 'Tool' && foc.label.shown && foc.hash.includes('focus='),
    `clicking a star focuses it: beams, focus halo, focus label, galaxy word "Tool", focus in the fragment (focus ${foc.focus}, beams ${foc.beams}, halo ${foc.halo}, word "${foc.word}", label ${foc.label?.shown}, hash ${foc.hash})`);
  verdict(Math.hypot(foc.target[0], foc.target[2]) > 0.3 && foc.distance <= 13.01, `the camera flies to the focus (target ${foc.target.map((v) => v.toFixed(2)).join(', ')}, distance ${foc.distance.toFixed(2)})`);

  // Flights and the reveal, with motion.
  let flight = { tweened: false, played: null, revealEnd: 0 };
  const motion = await openAsset(browser, 'meta', { width: W, height: H, reducedMotion: 'no-preference' });
  try {
    // the ready signal comes only after the reveal rests (ticket 18), so read when it started and came to rest
    flight.played = await motion.page.evaluate(() => { const r = window.metaPanel.motion().reveal; return r.startedAt !== null && r.restAt !== null && r.restAt > r.startedAt ? r.restAt - r.startedAt : null; });
    await rest(motion.page);
    flight.revealEnd = await motion.page.evaluate(() => window.metaPanel.state().reveal);
    await motion.page.locator('.g-label[data-focus="T5"]').click();
    flight.tweened = await motion.page.evaluate(() => window.metaPanel.state().tweening);
    await rest(motion.page);
    await motion.page.waitForTimeout(300);
    flight.azimuth = await motion.page.evaluate(() => window.metaPanel.state().camera.azimuth);
    flight.edge = await motion.page.evaluate(() => window.metaPanel.heights('L2.1').vertices);
  } finally {
    await motion.context.close();
  }
  verdict(clean(motion) && flight.played !== null && flight.revealEnd === 1, `the reveal plays once on load (played ${flight.played?.toFixed(0)} ms, then reveal ${flight.revealEnd})`);
  verdict(flight.tweened && Math.abs(flight.azimuth) > 0.1, `focusing a tier flies the camera round the dial (azimuth ${flight.azimuth?.toFixed(2)})`);

  // Orbit drag and zoom limits.
  let orbit = {};
  const orb = await visit('', async (page) => {
    const c = await canvasBox(page);
    const before = await page.evaluate(() => window.metaPanel.state().camera);
    await page.mouse.move(c.x + c.width * 0.8, c.y + c.height * 0.5);
    await page.mouse.down();
    await page.mouse.move(c.x + c.width * 0.5, c.y + c.height * 0.3, { steps: 8 });
    await page.mouse.up();
    await page.waitForTimeout(600);
    const dragged = await page.evaluate(() => window.metaPanel.state().camera);
    await page.mouse.move(c.x + c.width / 2, c.y + c.height / 2);
    for (let i = 0; i < 30; i++) await page.mouse.wheel(0, -400);
    await page.waitForTimeout(800);
    const near = await page.evaluate(() => window.metaPanel.state().camera.distance);
    for (let i = 0; i < 40; i++) await page.mouse.wheel(0, 400);
    await page.waitForTimeout(800);
    const far = await page.evaluate(() => window.metaPanel.state().camera.distance);
    orbit = { before, dragged, near, far };
  });
  verdict(clean(orb) && Math.abs(orbit.dragged.azimuth - orbit.before.azimuth) > 0.05, `dragging turns the orbit (azimuth ${orbit.before.azimuth.toFixed(2)} → ${orbit.dragged.azimuth.toFixed(2)})`);
  verdict(orbit.dragged.polar >= 0.18 - 1e-6 && orbit.dragged.polar <= 1.2 + 1e-6, `the polar angle stays in 0.18 to 1.2 (${orbit.dragged.polar.toFixed(2)})`);
  verdict(orbit.near >= 6 - 1e-3 && orbit.near < 6.6 && orbit.far <= 21 + 1e-3 && orbit.far > 20, `zoom stops at its limits: ${orbit.near.toFixed(2)} and ${orbit.far.toFixed(2)} (6 and 21)`);

  // Escape and R.
  let keys = {};
  const kb = await visit('focus=T2', async (page) => {
    const focused = await page.evaluate(() => window.metaPanel.state().focus);
    await page.keyboard.press('Escape');
    const afterEsc = await page.evaluate(() => window.metaPanel.state().focus);
    const c = await canvasBox(page);
    await page.mouse.move(c.x + c.width * 0.8, c.y + c.height * 0.5);
    await page.mouse.down();
    await page.mouse.move(c.x + c.width * 0.4, c.y + c.height * 0.5, { steps: 8 });
    await page.mouse.up();
    await page.waitForTimeout(600);
    await page.evaluate(() => { location.hash = 'focus=tool:autoresearch'; });
    await page.waitForFunction(() => window.metaPanel.state().focus === 'tool:autoresearch');
    await rest(page);
    await page.keyboard.press('r');
    await rest(page);
    await page.waitForTimeout(600);
    keys = { focused, afterEsc, afterR: await page.evaluate(() => ({ focus: window.metaPanel.state().focus, cam: window.metaPanel.state().camera })) };
  });
  verdict(clean(kb) && keys.focused === 'T2' && keys.afterEsc === '', 'Escape clears the focus');
  verdict(keys.afterR.focus === '' && Math.abs(keys.afterR.cam.distance - 16.6) < 0.05 && Math.abs(keys.afterR.cam.polar - 0.9) < 0.02 && Math.hypot(...keys.afterR.cam.target) < 1e-3,
    `R clears the focus and flies home (distance ${keys.afterR.cam.distance.toFixed(2)}, polar ${keys.afterR.cam.polar.toFixed(2)})`);

  // Keyboard focus on every control.
  let tab = {};
  const kbd = await visit('', async (page) => {
    const wanted = await page.evaluate(() => [...document.querySelectorAll('.stagebody button:not([disabled])')].map((b) => b.textContent.trim()));
    const reached = new Set();
    // start the walk at the panel's header (in the Jarvis layout, other regions' controls come first: ticket 20)
    await page.evaluate(() => { const h = document.querySelector('[data-region=centre] .rh'); h.tabIndex = -1; h.focus(); });
    for (let i = 0; i < 40; i++) {
      await page.keyboard.press('Tab');
      const t = await page.evaluate(() => document.activeElement?.closest('.stagebody') ? document.activeElement.textContent.trim() : null);
      if (t) reached.add(t);
    }
    await page.locator('.g-ctl [data-key="cat"]').focus();
    await page.keyboard.press('Enter');
    const afterEnter = await page.evaluate(() => ({ cat: window.metaPanel.state().cat, active: document.activeElement?.textContent.trim() }));
    await page.locator('.g-label[data-focus="T4"]').focus();
    const hoverOnFocus = await page.evaluate(() => window.metaPanel.state().tierHover);
    await page.keyboard.press('Enter');
    const tierFocus = await page.evaluate(() => window.metaPanel.state().focus);
    const visibleRing = await page.evaluate(() => getComputedStyle(document.activeElement).outlineStyle);
    tab = { wanted, reached: [...reached], afterEnter, hoverOnFocus, tierFocus, visibleRing };
  });
  verdict(clean(kbd) && tab.wanted.every((w) => tab.reached.includes(w)), `Tab reaches every control in the panel (${tab.wanted.length}: controls and tier labels)`);
  verdict(tab.afterEnter.cat === 'hide' && tab.afterEnter.active === 'Hide', 'Enter on the Dim toggle sets Hide, and keyboard focus stays on it, now reading Hide');
  verdict(tab.hoverOnFocus === 'T4' && tab.tierFocus === 'T4' && tab.visibleRing !== 'none', 'a tier label takes keyboard focus visibly, hovers its tier, and Enter focuses it');

  // ---------- 4. Catalogued Hide hides catalogued stars except the focused one ----------
  console.log('Catalogued Dim and Hide');
  let cat = {};
  const hide = await visit('', async (page) => {
    const dim = await page.evaluate(() => window.metaPanel.catalogued());
    const sample = dim.sample;
    await page.evaluate((x) => { location.hash = `focus=${encodeURIComponent(x)}`; }, sample);
    await page.waitForFunction((x) => window.metaPanel.state().focus === x, sample);
    await page.locator('.g-ctl [data-key="cat"]').click();
    await frame(page);
    const hidden = await page.evaluate(() => window.metaPanel.catalogued());
    const legendText = await page.evaluate(() => [...document.querySelectorAll('.g-legend .li')].map((x) => x.textContent).join('|'));
    await page.locator('.g-ctl [data-key="cat"]').click();
    await frame(page);
    const back = await page.evaluate(() => window.metaPanel.catalogued());
    cat = { dim, hidden, back, legendText, focus: sample };
  });
  verdict(clean(hide) && cat.dim.total > 0 && cat.dim.shown === cat.dim.total, `Dim: all ${cat.dim.total} catalogued stars drawn faint`);
  verdict(cat.hidden.shown === 1 && cat.hidden.focusShown, `Hide: only the focused catalogued star stays (${cat.hidden.shown} of ${cat.hidden.total} shown)`);
  verdict(cat.back.shown === cat.back.total && /Catalogued, hidden/.test(cat.legendText), 'back to Dim shows them again; the legend reads "Catalogued, hidden" under Hide');

  // ---------- 4b. Titles (L8.5 v4): the tier titles on and off ----------
  console.log('Titles');
  /** @type {any} */ let titles = {};
  const titled = await visit('', async (page) => {
    const shown = () => page.evaluate(() => [...document.querySelectorAll('.g-label')].filter((l) => getComputedStyle(l).visibility === 'visible').length);
    const pressed = () => page.evaluate(() => document.querySelector('.g-ctl [data-key="titles"]').getAttribute('aria-pressed'));
    const on = { shown: await shown(), pressed: await pressed() };
    await page.locator('.g-ctl [data-key="titles"]').click();
    await frame(page);
    const off = { shown: await shown(), pressed: await pressed(), hash: await page.evaluate(() => location.hash) };
    await page.locator('.g-ctl [data-key="titles"]').click();
    await frame(page);
    titles = { on, off, back: { shown: await shown(), pressed: await pressed() } };
    const markers = await page.evaluate(() => {
      const h = window.metaPanel;
      return h.elements('L1.4').map(({ id, at }) => {
        const p = h.screenOf(at);
        return { id, ...p, picked: h.pickAt(p.canvasX, p.canvasY) };
      });
    });
    verdict(markers.length === off.shown - 1 && markers.every(m => m.picked === m.id),
      `each tier pyramid picks its own tier (${markers.length} markers, no notes marker)`);
    const marker = markers[0];
    if (marker) {
      await page.mouse.click(marker.x, marker.y);
      await frame(page);
      const selected = await page.locator('.g-label.on').getAttribute('data-wedge');
      verdict(selected === marker.id && await shown() === 1 && await pressed() === 'false',
        'clicking a pyramid reveals only its own title with Titles still off');
    }
  }, { titles: 'default' });
  // the owner, 2026-12-07: titles off by default; pressing Titles shows them (titles=on in the fragment), pressing again hides them
  verdict(clean(titled) && titles.on.shown === 0 && titles.on.pressed === 'false', `Titles off by default: ${titles.on.shown} tier titles shown`);
  verdict(titles.off.shown >= 8 && titles.off.pressed === 'true' && /titles=on/.test(titles.off.hash), `Titles on shows the tier titles (${titles.off.shown} shown) and keeps titles=on in the fragment`);
  verdict(titles.back.shown === 0 && titles.back.pressed === 'false', 'Titles off again hides them all');

  // ---------- 5. the reserved centre ----------
  console.log('The Galaxy Centre');
  let centre = {};
  const cen = await visit('focus=tool:autoresearch&legend=on', async (page) => {
    centre = await page.evaluate(() => {
      const h = window.metaPanel;
      const misses = [];
      for (const r of [0, 0.25, 0.5, 0.65]) for (let k = 0; k < 8; k++) {
        const a = (k / 8) * Math.PI * 2, s = h.screenOf([r * Math.sin(a), 0, -r * Math.cos(a)]);
        const id = h.pickAt(s.canvasX, s.canvasY);
        if (id) misses.push(`${r}:${id}`);
      }
      const b = h.boxes();
      const covering = [...b.labels.map((l) => [l.id, l.box]), ...b.tags.map((t) => [t.code, t.box])].filter(([, box]) => box && box.x <= b.centre.x && b.centre.x <= box.x + box.w && box.y <= b.centre.y && b.centre.y <= box.y + box.h).map(([id]) => id);
      return { violations: h.centreViolations(), misses, mount: h.mount(), covering, centreTargets: h.pickTargets().filter((t) => t.code === 'L3.4').length };
    });
  });
  // spec revision 3, D8 and ruling R3 (approved 2026-12-07): the centre held L3.4 and the L3.3 pixel circle; since the
  // owner removed L3.3 (2026-12-07, "keep only the sphere") it holds L3.4 alone, nothing else. L3.4 draws there when it is drawn for real: v2's step pyramid was, and so is v3's particle sphere (the owner's
  // request of 2026-12-07). L2.2 v5's spokes run in to just outside the sphere (the owner's request of 2026-12-07,
  // "closer to the centre sphere"), so their ends cross the reserved centre's rim. Both approved with layout v3.
  const CENTRE_DRAWN = ['L3.4', ...(expectedMode('L2.2') === 'real' ? ['L2.2'] : [])];
  const intruders = centre.violations.filter((v) => !CENTRE_DRAWN.includes(v.code));
  const centreReal = expectedMode('L3.4') === 'real';
  verdict(clean(cen) && intruders.length === 0 && centre.violations.some((v) => v.code === 'L3.4') === centreReal,
    `only the centre's own L3.4 (${centreReal ? 'drawn for real' : 'its stand-in, drawing nothing'}) draws inside the reserved centre, nothing else (${centre.violations.map((v) => `${v.code} ${v.vertices}`).join(', ') || 'none'})${intruders.length ? `; intruders: ${JSON.stringify(intruders)}` : ''}`);
  verdict(centre.misses.length === 0 && centre.centreTargets === 0, `nothing picks inside the reserved centre${centre.misses.length ? `: ${centre.misses.join(', ')}` : ''}`);
  verdict(centre.covering.length === 0, `no label or tag covers the centre${centre.covering.length ? `: ${centre.covering.join(', ')}` : ''}`);
  verdict(centre.mount.exists && centre.mount.children === 0 && Math.abs(centre.mount.reservedRadius - 0.7) < 1e-9 && centre.mount.world.every((v) => Math.abs(v) < 1e-9) && centre.mount.code === 'L3.4',
    `the mount point "${centre.mount.name}" exists, empty, at the origin, reserved radius ${centre.mount.reservedRadius}`);

  // ---------- 6. planes, spread, determinism, bounds ----------
  console.log('Placement');
  const measure = () => window.metaPanel && (() => {
    const h = window.metaPanel;
    const plane = Object.fromEntries(['L2.1', 'L2.2', 'L2.3', 'L3.1', 'L4.1'].map((c) => [c, h.heights(c).max]));
    const floor = Object.fromEntries(['L2.1', 'L2.2', 'L2.3', 'L3.1'].map((c) => [c, h.heights(c).min]));
    const gemFloor = h.heights('L4.1').min;
    const tiles = [...h.elements('L4.1'), ...h.elements('L2.3')].map((e) => e.at[1]);
    const f = h.free();
    const bad = f.elements.filter((e) => {
      const c = f.constellations[e.constellation];
      const a = ((e.a % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
      return e.spread < 0 || e.spread > f.spreadMax + 1e-12 || a < c.a0 - 1e-9 || a > c.a1 + 1e-9 || e.r < c.r0 - 1e-9 || e.r > c.r1 + 1e-9 || Math.abs(e.world[1] - e.base - e.spread) > 1e-9;
    }).map((e) => e.id);
    const drawn = new Map(h.elements('L5.1').map((e) => [e.id, e.at]));
    const off = f.elements.filter((e) => e.kind === 'tool').filter((e) => { const d = drawn.get(e.id); return !d || Math.hypot(d[0] - e.world[0], d[1] - e.world[1], d[2] - e.world[2]) > 1e-4; }).length;
    const b = h.boxes();
    const out = [...b.labels.map((l) => [l.id, l.box]), ...b.tags.map((t) => [t.code, t.box])].filter(([, box]) => !(box.x >= b.stage.x - 0.5 && box.y >= b.stage.y - 0.5 && box.x + box.w <= b.stage.x + b.stage.w + 0.5 && box.y + box.h <= b.stage.y + b.stage.h + 0.5)).map(([id]) => id);
    return { plane, floor, gemFloor, tiles, bad, off, stars: JSON.stringify(h.elements('L5.1')), out };
  })();
  let m1 = {}, m2 = {};
  const p1 = await visit('', async (page) => { m1 = await page.evaluate(measure); });
  const p2 = await visit('', async (page) => { m2 = await page.evaluate(measure); });
  // L4.1 v2 (the owner, ticket 19): the real cluster gems stand on y = 0 and rise to their tables (GEM_TOP)
  const gemReal = expectedMode('L4.1') === 'real';
  // spec revision 3, D9 (approved 2026-12-07): the spokes, bands, dial and centre ring are flat voxel tiles and blocks that stand on
  // y = 0 (their floor within VOXEL_FLOOR: the dial's blocks sink 0.0125 into it) and rise no more than one dial block (VOXEL_TOP)
  const VOXEL_TOP = 0.05, VOXEL_FLOOR = 0.015;
  const onPlane = (c, y) => (c === 'L4.1' && gemReal ? Math.abs(m1.gemFloor) <= 1e-6 && y <= GEM_TOP + 1e-4 : Math.abs(m1.floor[c] ?? y) <= VOXEL_FLOOR && y <= VOXEL_TOP);
  verdict(clean(p1) && Object.entries(m1.plane).every(([c, y]) => onPlane(c, y)) && m1.tiles.every((y) => Math.abs(y) <= 0.002),
    `plane-policy assets stand on y = 0, voxel tiles no higher than ${VOXEL_TOP} (${Object.entries(m1.plane).map(([c, y]) => `${c} ${y.toFixed(4)}`).join(', ')}${gemReal ? `; the L4.1 gems stand on it, up to ${GEM_TOP.toFixed(3)}` : ''})`);
  verdict(m1.bad.length === 0, `stars, needs and notes keep their spread bound, arc and band${m1.bad.length ? `: ${m1.bad.slice(0, 5).join(', ')}` : ''}`);
  verdict(m1.off === 0, `the star (L5.1 ${expectedMode('L5.1')}) draws each star where the layout maths places it`);
  verdict(clean(p2) && m1.stars === m2.stars, 'the y-spread is deterministic: two loads place every star identically');
  verdict(m1.out.length === 0, `tier labels and stand-in tags stay inside the panel${m1.out.length ? `: ${m1.out.join(', ')}` : ''}`);

  // ---------- 7. theme ----------
  console.log('Theme');
  let themes = {};
  const th = await visit('theme=light', async (page) => {
    const read = () => page.evaluate(() => ({ theme: document.documentElement.dataset.theme, bg: getComputedStyle(document.body).backgroundColor }));
    const light = await read();
    await page.getByRole('button', { name: 'Dark' }).click();
    const dark = await read();
    themes = { light, dark };
  });
  verdict(clean(th) && themes.light.theme === 'light' && themes.dark.theme === 'dark' && themes.light.bg !== themes.dark.bg, `light and dark themes switch the page (${themes.light.bg} / ${themes.dark.bg})`);

  // ---------- 8. without WebGL: the SVG fallback ----------
  console.log('Without WebGL');
  const noGl = await chromium.launch({ headless: true, args: ['--disable-webgl', '--disable-webgl2', '--disable-3d-apis', '--disable-gpu'] });
  try {
    const context = await noGl.newContext({ viewport: viewportOf('meta', W, H), offline: true });
    const page = await context.newPage();
    const errors = [];
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(pathToFileURL(builtPathOf('meta')).href);
    await page.waitForSelector('html[data-ready="true"]', { state: 'attached', timeout: 15_000 });
    const fb = await page.evaluate(() => ({ webgl: window.metaPanel.webgl, svg: !!document.querySelector('svg.g-fallback'), plates: document.querySelectorAll('svg.g-fallback path[data-focus^="T"]').length, canvas: !!document.querySelector('.galaxy canvas') }));
    await page.locator('svg.g-fallback path[data-focus="T1"]').click();
    const focus = await page.evaluate(() => window.metaPanel.state().focus);
    verdict(errors.length === 0 && !fb.webgl && fb.svg && fb.plates === 8 && !fb.canvas && focus === 'T1', `the SVG fallback radial shows, with no console error, and focuses on click${errors.length ? `: ${errors.join(' | ')}` : ''}`);
    await context.close();
  } finally {
    await noGl.close();
  }

  // ---------- 9. the original Jarvis layout prototype's sources and pre-panel page are unchanged ----------
  // (since layout v3 its jarvis-layout.prototype.html is the newest released version, and its build.mjs copies it)
  console.log('The original');
  const sums = path.resolve(prototypeDir, '..', 'original-prototype.sha256');
  let originalDir = path.resolve(prototypeDir, '..', '..', 'agentic-os-observability', 'prototype');
  try { readFileSync(path.join(originalDir, 'build.mjs')); } catch { originalDir = '/home/jozsef/Code/roadmap/.scratch/agentic-os-observability/prototype'; }
  const lines = readFileSync(sums, 'utf8').trim().split('\n');
  const changed = lines.filter((line) => {
    const [hash, file] = line.split(/\s+\*?/);
    try { return createHash('sha256').update(readFileSync(path.join(originalDir, file))).digest('hex') !== hash; } catch { return true; }
  });
  verdict(changed.length === 0, `the original Jarvis layout prototype's sources and pre-panel page are byte-identical (${lines.length} files)${changed.length ? `: ${changed.join(', ')}` : ''}`);
} finally {
  await browser.close();
}
console.log(failed === 0 ? 'all meta checks pass' : `${failed} meta check(s) failed`);
if (failed > 0) process.exitCode = 1;
