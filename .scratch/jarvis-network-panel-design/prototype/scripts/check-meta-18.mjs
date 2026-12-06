/**
 * Ticket 18's checks: L9.3 reveal-sequence, L9.4 camera-flight, L9.5 idle-drift. Offline, in
 * Playwright, measured facts only (the test hook window.metaPanel: scene-graph reads, the camera,
 * drawn frames; performance.now() timings), never pixels:
 *
 *   1. the shipped dist/meta.html, each of L9.3 to L9.5 as the registry says: while L9.3 is not
 *      approved the carried-over reveal (1.5 s) plays, once approved the extended reveal (1.5 to 2.5 s);
 *      flights tween (carried over, or L9.4's ease-out once approved); the disc does not drift within
 *      a few seconds (never while L9.5 is unapproved; after its 20 s delay once approved); the ready
 *      signal still comes only after the reveal has come to rest;
 *   2. the test build (every built asset and L9.3 to L9.5 treated as approved), full motion: the
 *      reveal lasts 1.5 to 2.5 s; sampled every frame, the void (L0.1) fades in, then the plates
 *      (L2.1) settle, then the stars (L5.1) ignite, from the centre outward (ignition time against
 *      radius); it ends at rest, and the ready signal comes after rest. Ticket 40 reads the void's fade
 *      through L0.1 v3's grid alpha (uAlpha over its look alpha; was the uReveal uniform), and splits
 *      the plate rows from the void and star rows: L2.1 v5 draws nothing and no longer settles, so the
 *      plate rows fail while spec revision 3 keeps L9.3 unchanged, an owner question;
 *   3. flights, sampled every frame: a tier flight swings the azimuth round with ease-out progress
 *      (monotone, most of the way in the first half) at a constant orbit radius; a star flight keeps
 *      the camera between its start and end distances (it never cuts through);
 *   4. idle drift, with the test build's shortened delay (#idle-ms, test builds only): it starts
 *      after the delay without input, turns 0.5°/s, and stops on pointer, wheel and key input; a tier
 *      flight after a drift still faces its wedge; picking still finds a star;
 *   5. idle drift at its real 20 s delay, measured in real time (about 21 s);
 *   6. reduced motion: the reveal is instant, a flight is a jump cut, no drift, and the render loop
 *      idles (no frame drawn while nothing changes).
 *
 * Usage, from the prototype folder: node scripts/check-meta-18.mjs [--no-build] [--quick] [--capture]
 *   --quick    skips section 5 (the 21 s real-time wait)
 *   --capture  also saves PNGs of the reveal and a drift into captures/motion-18/ (for human judging)
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { builtPathOf, frame, launchBrowser, prototypeDir } from './page.mjs';
import { isApproved, record } from './expected.mjs';
import { valueOf } from '../src/look/index.ts';
import voidLook from '../src/look/assets/l0-void-backdrop.ts';

/** L0.1's grid alpha at rest: its uAlpha over this is the void's fade (voidFade, L9.3). */
const VOID_ALPHA = valueOf(voidLook.params.grid.alpha);

/**
 * The reveal's length on its own clock. That clock advances at most 100 ms a frame (panel.ts), so a
 * renderer slower than 10 fps stretches the reveal on the wall clock rather than skipping steps:
 * the time frames spend over 100 ms (from the sampler's frames) is not part of its length.
 */
function revealLength(reveal, samples) {
  const t0 = reveal.startedAt, rest = reveal.restAt, wall = rest - t0;
  const ts = samples.map((s) => s.t).filter((t) => t > t0 && t < rest);
  const stall = [t0, ...ts, rest].reduce((sum, t, i, all) => (i === 0 ? 0 : sum + Math.max(0, t - all[i - 1] - 100)), 0);
  return { own: wall - stall, wall, stall };
}

const BUILT = readdirSync(path.join(prototypeDir, 'src', 'assets'), { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name);
const MOTION = ['l9-reveal-sequence', 'l9-camera-flight', 'l9-idle-drift'];
if (!process.argv.includes('--no-build')) {
  execFileSync(process.execPath, ['scripts/build-meta.mjs'], { cwd: prototypeDir, stdio: 'inherit' });
  execFileSync(process.execPath, ['scripts/build-meta.mjs', '--approve', [...BUILT, ...MOTION].join(',')], { cwd: prototypeDir, stdio: 'inherit' });
}
const QUICK = process.argv.includes('--quick');
const CAPTURE = process.argv.includes('--capture');
const W = 808, H = 640;
/** How long a stopped drift must be seen to hold (the check's window before ticket 40). */
const HOLD_MS = 800;
const DEG = 180 / Math.PI;
let failed = 0;
function verdict(ok, what) {
  if (!ok) failed += 1;
  console.log(`  ${ok ? 'PASS' : 'FAIL'}  ${what}`);
}
const clean = (o) => o.errors.length === 0 && o.requests.length === 0;
const dirt = (o) => [...o.errors, ...o.requests].join(' | ').slice(0, 300);
const shortTurn = (from, to) => Math.atan2(Math.sin(to - from), Math.cos(to - from));

/**
 * Runs in the page before its scripts: records when the ready signal appears and, with `reveal`, samples
 * the reveal every frame from the test hook: the void's fade, each plate's height, each star's first
 * drawn frame.
 */
function sampler([reveal, voidAlpha]) {
  const m = (window.__m18 = { readyAt: null, samples: [], lit: {} });
  new MutationObserver(() => {
    if (m.readyAt === null && document.documentElement.dataset.ready === 'true') m.readyAt = performance.now();
  }).observe(document, { subtree: true, attributes: true, attributeFilter: ['data-ready'] });
  if (!reveal) return;
  let drawnAt = null; // when the sampler first saw a drawn frame
  const loop = () => {
    const h = window.metaPanel;
    const motion = h?.motion?.();
    const now = performance.now();
    if (!motion) { requestAnimationFrame(loop); return; }
    // only once the panel has drawn a frame: before it, the assets have not yet been given the reveal
    if (h.state().frames > 0) {
      drawnAt ??= now;
      const alpha = h.drawn('L0.1')?.objects[0]?.uniforms.uAlpha;
      m.samples.push({ t: now, fade: typeof alpha === 'number' ? alpha / voidAlpha : null, plates: Object.values(h.assetState('L2.1') ?? {}).map((p) => p.y) });
      for (const e of h.elements('L5.1')) if (e.shown && m.lit[e.id] === undefined) m.lit[e.id] = now;
    }
    // until 200 ms past both the reveal's rest and the first drawn frame
    if (motion.reveal.restAt === null || drawnAt === null || now < Math.max(motion.reveal.restAt, drawnAt) + 200) requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}

const browser = await launchBrowser();
/** Opens a built meta page; waits for the ready signal unless `wait` is false. */
async function open(id, { fragment = '', reducedMotion = 'no-preference', reveal = false, wait = true } = {}) {
  const errors = [], requests = [];
  const context = await browser.newContext({ viewport: { width: W, height: H }, reducedMotion, offline: true });
  const page = await context.newPage();
  page.on('console', (message) => message.type() === 'error' && errors.push(message.text()));
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('request', (request) => {
    const url = request.url();
    if (!url.startsWith('file:') && !url.startsWith('data:') && !url.startsWith('blob:')) requests.push(url);
  });
  await page.addInitScript(sampler, [reveal, VOID_ALPHA]);
  const url = new URL(pathToFileURL(builtPathOf(id)).href);
  url.hash = fragment;
  await page.goto(url.href);
  if (wait) await page.waitForSelector('html[data-ready="true"]', { state: 'attached', timeout: 30_000 });
  return { page, context, errors, requests };
}
const TEST = 'meta.approve-test';

/** Samples the camera every frame for `ms` while `act` runs. */
async function sampleCamera(page, ms, act) {
  await page.evaluate(() => {
    window.__cam = [];
    window.__camStop = false;
    const loop = () => {
      const s = window.metaPanel.state();
      window.__cam.push({ t: performance.now(), az: s.camera.azimuth, d: s.camera.distance, phi: s.camera.polar, tw: s.tweening, target: s.camera.target });
      if (!window.__camStop) requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  });
  await act();
  await page.waitForTimeout(ms);
  return page.evaluate(() => { window.__camStop = true; return window.__cam; });
}

/** The flight within camera samples: from the last sample before it to the first at rest after it. */
function flightOf(samples) {
  const i0 = samples.findIndex((s) => s.tw);
  if (i0 < 0) return null;
  let i1 = samples.findIndex((s, i) => i > i0 && !s.tw);
  if (i1 < 0) i1 = samples.length - 1;
  return { start: samples[Math.max(0, i0 - 1)], during: samples.slice(i0, i1 + 1), end: samples[i1] };
}

try {
  // ---------- 1. the shipped page ----------
  console.log(`The shipped page: ${['L9.3', 'L9.4', 'L9.5'].map((c) => `${c} ${record(c).status}`).join(', ')}`);
  {
    const o = await open('meta', { reveal: true });
    const r = await o.page.evaluate(() => {
      const h = window.metaPanel;
      return { motion: h.motion(), state: h.state(), notes: h.assets().filter((a) => /^L9\.[345]$/.test(a.code)).map((a) => [a.code, a.status, a.effect]), readyAt: window.__m18.readyAt, samples: window.__m18.samples };
    });
    await o.page.locator('.g-label[data-focus="T5"]').click();
    const tw = await o.page.evaluate(() => window.metaPanel.state().tweening);
    await o.page.waitForTimeout(2600);
    const later = await o.page.evaluate(() => window.metaPanel.motion().drift);
    await o.context.close();
    verdict(clean(o), `reaches ready offline with no console error or request${clean(o) ? '' : `: ${dirt(o)}`}`);
    verdict(r.notes.length === 3 && r.notes.every(([code, status, effect]) => status === record(code).status && effect.startsWith('on (') === isApproved(code)),
      `L9.3, L9.4 and L9.5 report the registry's status, and are on exactly when approved (${r.notes.map((n) => n.join(' ')).join('; ')})`);
    const { own, wall } = revealLength(r.motion.reveal, r.samples);
    if (isApproved('L9.3')) verdict(r.motion.reveal.sequence && own >= 1500 - 120 && own <= 2500 + 120 && wall >= own && r.samples.length > 0, `L9.3 is approved: the extended reveal plays (${own.toFixed(0)} ms on its clock, ${wall.toFixed(0)} ms wall)`);
    else verdict(!r.motion.reveal.sequence && Math.abs(own - 1500) < 120, `the carried-over reveal plays (${own.toFixed(0)} ms on its clock, ${wall.toFixed(0)} ms wall)`);
    verdict(r.readyAt !== null && r.readyAt >= r.motion.reveal.restAt && r.state.reveal === 1 && !r.state.revealing, `the ready signal comes after rest (rest ${r.motion.reveal.restAt.toFixed(0)} ms, ready ${r.readyAt?.toFixed(0)} ms)`);
    verdict(tw && r.motion.flight.approved === isApproved('L9.4') && r.motion.drift.approved === isApproved('L9.5') && r.motion.drift.on === isApproved('L9.5') && !later.drifting && later.yaw === 0,
      `flights tween (tweening ${tw}, L9.4 ${r.motion.flight.approved ? 'ease-out' : 'carried over'}); no drift within 2.6 s (L9.5 approved ${r.motion.drift.approved}, armed ${later.on} after ${later.idleMs / 1000} s, drifting ${later.drifting}, yaw ${later.yaw})`);
  }

  // ---------- 2. the extended reveal ----------
  console.log('The extended reveal (test build: L9.3 to L9.5 and every built asset approved)');
  let homeT5 = null;
  {
    const o = await open(TEST, { reveal: true });
    await o.page.waitForFunction(() => window.metaPanel.motion().reveal.restAt !== null && performance.now() > window.metaPanel.motion().reveal.restAt + 250);
    const r = await o.page.evaluate((voidAlpha) => {
      const h = window.metaPanel, m = window.__m18;
      const radius = Object.fromEntries(h.free().elements.filter((e) => e.kind === 'tool').map((e) => [e.id, e.r]));
      const shownNow = h.elements('L5.1').filter((e) => e.shown && radius[e.id] !== undefined).length;
      return {
        motion: h.motion(), state: h.state(), readyAt: m.readyAt, samples: m.samples, lit: m.lit, radius, shownNow,
        stars: Object.keys(radius).length, voidAlpha, notes: h.assets().filter((a) => /^L9\.[345]$/.test(a.code)).map((a) => [a.code, a.effect]),
        plates: Object.values(h.assetState('L2.1')).map((p) => p.y), alpha: h.drawn('L0.1').objects[0].uniforms.uAlpha,
      };
    }, VOID_ALPHA);
    // a tier flight from home, for section 4 and 6 to compare against
    await o.page.locator('.g-label[data-focus="T5"]').click();
    await o.page.waitForFunction(() => !window.metaPanel.state().tweening);
    homeT5 = await o.page.evaluate(() => window.metaPanel.state().camera.azimuth);
    await o.context.close();

    const t0 = r.motion.reveal.startedAt, rest = r.motion.reveal.restAt, dur = rest - t0;
    verdict(clean(o), `reaches ready offline with no console error or request${clean(o) ? '' : `: ${dirt(o)}`}`);
    verdict(r.motion.reveal.sequence && r.notes.every(([, e]) => e.startsWith('on')), `L9.3 to L9.5 are on (${r.notes.map((n) => n.join(': ')).join('; ')})`);
    const { own, stall } = revealLength(r.motion.reveal, r.samples);
    verdict(own >= 1500 && own <= 2500 && stall >= 0, `the reveal lasts 1.5 to 2.5 s (${own.toFixed(0)} ms on its clock; ${dur.toFixed(0)} ms wall, of which ${stall.toFixed(0)} ms frames over 100 ms; ${r.samples.length} frames sampled)`);
    verdict(r.readyAt !== null && r.readyAt >= rest, `the ready signal comes after rest (rest at ${(rest - t0).toFixed(0)} ms, ready at ${(r.readyAt - t0).toFixed(0)} ms)`);

    const S = r.samples.filter((s) => s.t >= t0);
    const firstWhen = (pred) => { const s = S.find(pred); return s ? s.t - t0 : Infinity; };
    const DROP = Math.min(...S[0].plates);
    const voidStart = firstWhen((s) => s.fade > 0.02), voidEnd = firstWhen((s) => s.fade >= 0.999);
    const plateStart = firstWhen((s) => Math.max(...s.plates) > DROP + 0.01), plateEnd = firstWhen((s) => Math.min(...s.plates) > -0.002);
    const litTimes = Object.entries(r.lit).filter(([id]) => r.radius[id] !== undefined).map(([id, t]) => ({ r: r.radius[id], t: t - t0 }));
    const starStart = Math.min(...litTimes.map((x) => x.t)), starEnd = Math.max(...litTimes.map((x) => x.t));
    const ms = (v) => `${v.toFixed(0)}`;
    verdict(S[0].fade < 0.1, `it starts dark (void ${S[0].fade?.toFixed(2)})`);
    // OWNER QUESTION (ticket 40): the plate rows. L2.1 v5 draws nothing and has no settle (ticket 34), while
    // spec revision 3 keeps L9.3's behaviour unchanged ("the plates settle"); kept as written, they fail.
    verdict(DROP < -0.1, `the plates start low (lowest plate at ${DROP.toFixed(2)})`);
    verdict(voidStart < starStart && voidEnd < starEnd, `the void fades in before the stars ignite: it starts at ${ms(voidStart)} and is in at ${ms(voidEnd)} ms; the stars start at ${ms(starStart)}, finish at ${ms(starEnd)} ms`);
    verdict(voidStart <= plateStart && plateStart < starStart, `in order, they start: void ${ms(voidStart)}, plates ${ms(plateStart)}, stars ${ms(starStart)} ms`);
    verdict(voidEnd < plateEnd && plateEnd < starEnd, `in order, they finish: void ${ms(voidEnd)}, plates ${ms(plateEnd)}, stars ${ms(starEnd)} ms`);

    // the stars ignite from the centre outward: ignition time rises with radius
    const n = litTimes.length, mr = litTimes.reduce((a, x) => a + x.r, 0) / n, mt = litTimes.reduce((a, x) => a + x.t, 0) / n;
    const cov = litTimes.reduce((a, x) => a + (x.r - mr) * (x.t - mt), 0);
    const corr = cov / Math.sqrt(litTimes.reduce((a, x) => a + (x.r - mr) ** 2, 0) * litTimes.reduce((a, x) => a + (x.t - mt) ** 2, 0));
    let pairs = 0, ordered = 0;
    const sorted = [...litTimes].sort((a, b) => a.r - b.r);
    for (let i = 0; i < sorted.length; i += 7) for (let j = i + 1; j < sorted.length; j += 5) {
      if (sorted[j].r - sorted[i].r < 25) continue;
      pairs += 1;
      if (sorted[i].t <= sorted[j].t + 20) ordered += 1;
    }
    verdict(n === r.stars, `every star ignites during the reveal (${n} of ${r.stars})`);
    verdict(corr > 0.95 && ordered / pairs > 0.99, `stars ignite from the centre outward (ignition time vs radius: r = ${corr.toFixed(3)}; ${ordered} of ${pairs} pairs 25+ units apart in order)`);
    const fade = r.alpha / r.voidAlpha;
    verdict(fade === 1 && r.plates.every((y) => Math.abs(y) < 1e-9) && r.shownNow === r.stars && r.state.reveal === 1 && !r.state.revealing && !r.motion.reveal.revealing,
      `it ends at rest: void ${fade}, plates at y = 0, ${r.shownNow} stars lit, reveal ${r.state.reveal}`);
  }

  // ---------- 3. flights ----------
  console.log('Camera flights (L9.4), sampled every frame');
  {
    const o = await open(TEST);
    const tier = await sampleCamera(o.page, 1100, () => o.page.locator('.g-label[data-focus="T5"]').click());
    const f = flightOf(tier);
    const star = await o.page.evaluate(() => {
      const h = window.metaPanel;
      return h.free().elements.filter((e) => e.kind === 'tool').sort((a, b) => b.r - a.r)[0].id;
    });
    await o.page.keyboard.press('Escape');
    await o.page.waitForFunction(() => !window.metaPanel.state().tweening);
    const node = await sampleCamera(o.page, 1100, () => o.page.evaluate((id) => { location.hash = `#focus=${encodeURIComponent(id)}`; }, star));
    const g = flightOf(node);
    await o.context.close();
    verdict(clean(o), `no console error or request${clean(o) ? '' : `: ${dirt(o)}`}`);
    if (!f || !g) verdict(false, `both flights were seen (tier ${!!f}, star ${!!g})`);
    else {
      const turn = shortTurn(f.start.az, f.end.az);
      const prog = f.during.map((s) => ({ u: (s.t - f.start.t) / 700, p: shortTurn(f.start.az, s.az) / turn }));
      const monotone = prog.every((x, i) => i === 0 || x.p >= prog[i - 1].p - 1e-6);
      // ease-out, measured with frames this coarse (the sample times are a frame off the tween's clock):
      // by half the flight's time most of the turn is done, and the first half turns far faster than the second
      const mid = (f.start.t + f.end.t) / 2;
      const half = [{ t: f.start.t, p: 0 }, ...f.during.map((s) => ({ t: s.t, p: shortTurn(f.start.az, s.az) / turn }))].filter((x) => x.t <= mid).pop();
      const speedRatio = (half.p / (half.t - f.start.t)) / ((1 - half.p) / (f.end.t - half.t));
      const radii = f.during.map((s) => s.d);
      const took = f.end.t - f.start.t;
      verdict(Math.abs(turn) > 0.3 && took > 600 && took < 900, `a tier flight swings the camera round the disc (${(turn * DEG).toFixed(1)}° in ${took.toFixed(0)} ms)`);
      verdict(monotone, `its progress never turns back (${prog.length} frames)`);
      verdict(half.p > 0.8 && speedRatio > 4, `it eases out: ${(half.p * 100).toFixed(0)} % of the turn by ${((half.t - f.start.t) / (f.end.t - f.start.t) * 100).toFixed(0)} % of its time; the first part turns ${speedRatio.toFixed(1)}× faster than the rest`);
      verdict(Math.max(...radii) - Math.min(...radii) < 0.02, `along an orbit: the camera's distance stays ${Math.min(...radii).toFixed(3)} to ${Math.max(...radii).toFixed(3)}`);
      const lo = Math.min(g.start.d, g.end.d) - 0.01, hi = Math.max(g.start.d, g.end.d) + 0.01;
      const gm = g.during.every((s, i) => i === 0 || s.d <= g.during[i - 1].d + 1e-6);
      verdict(g.during.every((s) => s.d >= lo && s.d <= hi) && gm && Math.hypot(g.end.target[0], g.end.target[2]) > 0.3,
        `a star flight closes in along the orbit, never cutting through (distance ${g.start.d.toFixed(2)} → ${g.end.d.toFixed(2)}, ${g.during.length} frames, target ${g.end.target.map((v) => v.toFixed(2)).join(', ')})`);
    }
  }

  // ---------- 4. idle drift, shortened delay ----------
  console.log('Idle drift (L9.5), with the test build\'s shortened delay (#idle-ms=1500)');
  {
    const o = await open(TEST, { fragment: 'idle-ms=1500' });
    const p = o.page;
    const m0 = await p.evaluate(() => window.metaPanel.motion());
    await p.waitForFunction(() => window.metaPanel.motion().drift.drifting, null, { timeout: 10_000 });
    const started = await p.evaluate(() => ({ now: performance.now(), m: window.metaPanel.motion() }));
    const a = await p.evaluate(() => ({ t: performance.now(), yaw: window.metaPanel.motion().drift.yaw }));
    await p.waitForTimeout(2000);
    const b = await p.evaluate(() => ({ t: performance.now(), yaw: window.metaPanel.motion().drift.yaw }));
    const rate = ((b.yaw - a.yaw) * DEG) / ((b.t - a.t) / 1000);
    verdict(m0.drift.on && m0.drift.testDelay && m0.drift.idleMs === 1500, `a test build may shorten the delay (idle ${m0.drift.idleMs} ms, marked test delay ${m0.drift.testDelay})`);
    verdict(Math.abs(started.m.drift.startsAt - m0.reveal.restAt - 1500) < 1 && started.now - m0.reveal.restAt >= 1500, `it starts once the panel has been untouched for the delay (started ${(started.now - m0.reveal.restAt).toFixed(0)} ms after rest)`);
    verdict(Math.abs(rate - 0.5) < 0.05, `the disc turns ${rate.toFixed(3)}°/s`);

    const stops = {};
    const inputs = {
      pointer: () => p.mouse.move(W / 2 + 40, H / 2 + 30),
      wheel: async () => { await p.mouse.move(W / 2, H / 2); await p.mouse.wheel(0, 40); },
      key: () => p.keyboard.press('Shift'),
    };
    for (const [name, act] of Object.entries(inputs)) {
      await p.waitForFunction(() => window.metaPanel.motion().drift.drifting, null, { timeout: 10_000 });
      await act();
      await frame(p);
      // read the hold inside the page, every frame for HOLD_MS, keeping the last frame before the delay
      // runs out: on a slow renderer (SwiftShader draws this build at about 6 fps) the round trips alone
      // can outlast the 1.5 s test delay, and the drift then rightly starts again (ticket 40). The verdict
      // below requires the whole HOLD_MS to have been watched.
      const seen = await p.evaluate((holdMs) => new Promise((done) => {
        const y1 = window.metaPanel.motion().drift, t0 = performance.now();
        let y2 = y1;
        const step = () => {
          const now = performance.now(), d = window.metaPanel.motion().drift;
          if (now < y1.startsAt) y2 = d;
          if (now - t0 >= holdMs || now >= y1.startsAt) done({ y1, y2, watched: Math.min(now, y1.startsAt) - t0 });
          else requestAnimationFrame(step);
        };
        requestAnimationFrame(step);
      }), HOLD_MS);
      const { y1, y2 } = seen;
      stops[name] = { held: Math.abs(y2.yaw - y1.yaw) < 1e-9, drifting: y2.drifting || y1.drifting, watched: seen.watched };
    }
    // the hold must be watched for the old window (HOLD_MS, 800 ms) before the delay runs out: a watch cut
    // short by the restarting drift proves nothing about the hold (ticket 40 review: restored strength)
    verdict(Object.values(stops).every((s) => s.held && !s.drifting && s.watched >= HOLD_MS), `pointer, wheel and key input each stop it where it is, held for at least ${HOLD_MS} ms (${Object.entries(stops).map(([k, s]) => `${k}: held ${s.held} over ${s.watched.toFixed(0)} ms`).join(', ')})`);

    // after a drift: a tier flight still faces its wedge, and picking still finds a star
    await p.waitForFunction(() => window.metaPanel.motion().drift.drifting, null, { timeout: 10_000 });
    await p.waitForTimeout(1500);
    const pickBefore = await p.evaluate(() => {
      const h = window.metaPanel;
      for (const e of h.free().elements.filter((x) => x.kind === 'tool')) {
        const s = h.screenOf(e.id);
        if (s && h.pickAt(s.canvasX, s.canvasY) === e.id) return e.id;
      }
      return null;
    });
    // force is needed: the label turns with the drifting disc, so Playwright's stability check (the same box
    // on two consecutive frames) never passes while the drift runs; without it this click times out after
    // 30 s (ticket 40 review: tried without force on SwiftShader, TimeoutError "element is not stable").
    // The click is still a real pointer press at the label's place.
    await p.locator('.g-label[data-focus="T5"]').click({ force: true });
    await p.waitForFunction(() => !window.metaPanel.state().tweening);
    const after = await p.evaluate(() => ({ az: window.metaPanel.state().camera.azimuth, yaw: window.metaPanel.motion().drift.yaw }));
    const off = shortTurn(homeT5 + after.yaw, after.az);
    verdict(after.yaw > 0.005 && Math.abs(off) < 1e-3, `a tier flight after a ${(after.yaw * DEG).toFixed(2)}° drift still faces its wedge (off by ${(off * DEG).toFixed(4)}°)`);
    const pickAfter = await p.evaluate((id) => { const h = window.metaPanel, s = h.screenOf(id); return s ? h.pickAt(s.canvasX, s.canvasY) : null; }, pickBefore);
    verdict(pickBefore !== null && pickAfter === pickBefore, `picking follows the turned disc (${pickBefore} → ${pickAfter})`);
    if (CAPTURE) {
      const dir = path.join(prototypeDir, 'captures', 'motion-18');
      mkdirSync(dir, { recursive: true });
      await p.screenshot({ path: path.join(dir, 'after-drift.png') });
    }
    await o.context.close();
    verdict(clean(o), `no console error or request${clean(o) ? '' : `: ${dirt(o)}`}`);
  }

  // ---------- 5. idle drift at its real delay ----------
  if (QUICK) console.log('Idle drift at its real 20 s delay: skipped (--quick)');
  else {
    console.log('Idle drift at its real 20 s delay (about 21 s)');
    const o = await open(TEST);
    const p = o.page;
    const m0 = await p.evaluate(() => window.metaPanel.motion());
    const first = await p.evaluate(() => new Promise((resolve) => {
      const t0 = performance.now();
      const poll = () => {
        const d = window.metaPanel.motion().drift;
        if (d.yaw > 0) resolve({ t: performance.now(), yaw: d.yaw });
        else if (performance.now() - t0 > 26_000) resolve(null);
        else setTimeout(poll, 50);
      };
      poll();
    }));
    await o.context.close();
    const delay = first ? first.t - m0.reveal.restAt : Infinity;
    verdict(m0.drift.idleMs === 20_000 && !m0.drift.testDelay, `the default delay is 20 s (${m0.drift.idleMs} ms, test delay ${m0.drift.testDelay})`);
    verdict(delay >= 20_000 && delay < 20_600, `measured in real time, the drift starts ${(delay / 1000).toFixed(2)} s after the panel came to rest untouched`);
    verdict(clean(o), `no console error or request${clean(o) ? '' : `: ${dirt(o)}`}`);
  }

  // ---------- 6. reduced motion ----------
  console.log('Reduced motion');
  {
    const o = await open(TEST, { reducedMotion: 'reduce', fragment: 'idle-ms=300', reveal: true });
    const p = o.page;
    await frame(p);
    const r = await p.evaluate(() => ({ motion: window.metaPanel.motion(), state: window.metaPanel.state(), samples: window.__m18.samples, readyAt: window.__m18.readyAt }));
    const f0 = r.state.frames;
    await p.waitForTimeout(1500);
    const idle = await p.evaluate(() => ({ frames: window.metaPanel.state().frames, drift: window.metaPanel.motion().drift }));
    const atRest = r.samples.every((s) => s.fade === 1 && s.plates.every((y) => Math.abs(y) < 1e-9));
    verdict(r.motion.reveal.startedAt === null && r.motion.reveal.restAt !== null && r.state.reveal === 1 && r.samples.length > 0 && atRest, `the reveal is instant: every sampled frame is at rest (${r.samples.length} frames, reveal ${r.state.reveal})`);
    verdict(!idle.drift.on && idle.drift.yaw === 0, `no drift, even past a 300 ms delay (on ${idle.drift.on}, yaw ${idle.drift.yaw})`);
    verdict(idle.frames === f0, `the render loop idles: no frame drawn in 1.5 s at rest (${f0} → ${idle.frames})`);
    const cam = await sampleCamera(p, 600, () => p.locator('.g-label[data-focus="T5"]').click());
    const settled = await p.evaluate(() => ({ az: window.metaPanel.state().camera.azimuth, frames: window.metaPanel.state().frames }));
    await p.waitForTimeout(1000);
    const later = await p.evaluate(() => window.metaPanel.state().frames);
    const moving = cam.filter((s) => Math.abs(shortTurn(s.az, settled.az)) > 1e-6 && Math.abs(shortTurn(s.az, cam[0].az)) > 1e-6);
    verdict(cam.every((s) => !s.tw) && moving.length === 0 && Math.abs(shortTurn(homeT5, settled.az)) < 1e-6, `a flight is a jump cut (no frame between, ${cam.length} sampled; azimuth ${(settled.az * DEG).toFixed(2)}°)`);
    verdict(later === settled.frames, `and the loop idles again after it (${settled.frames} → ${later})`);
    await o.context.close();
    verdict(clean(o), `no console error or request${clean(o) ? '' : `: ${dirt(o)}`}`);
  }

  // ---------- captures, for human judging (never compared) ----------
  if (CAPTURE) {
    const dir = path.join(prototypeDir, 'captures', 'motion-18');
    mkdirSync(dir, { recursive: true });
    for (const at of [150, 500, 900, 1300, 1700, 2300]) {
      const o = await open(TEST, { wait: false });
      await o.page.waitForFunction(() => window.metaPanel?.motion()?.reveal.startedAt != null, null, { timeout: 30_000 });
      await o.page.waitForFunction((ms) => performance.now() >= window.metaPanel.motion().reveal.startedAt + ms, at, { timeout: 30_000 });
      await o.page.screenshot({ path: path.join(dir, `reveal-${String(at).padStart(4, '0')}ms.png`) });
      await o.context.close();
    }
    console.log('  captures written to captures/motion-18/');
  }
} finally {
  await browser.close();
}
console.log(failed === 0 ? 'all checks pass' : `${failed} check(s) failed`);
if (failed > 0) process.exitCode = 1;
