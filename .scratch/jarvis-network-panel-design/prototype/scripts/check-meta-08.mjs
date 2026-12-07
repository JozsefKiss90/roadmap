/**
 * Ticket 08's checks in the meta prototype: the L3 rings and the Galaxy Centre (L3.3 centre-boundary was
 * removed by the owner on 2026-12-07; its rows are gone), drawn by their real
 * factories in the test-only build that treats them as approved. Measured facts only, through the
 * page's test hook (window.metaPanel), never pixels.
 *
 * Spec revision 3 redrew all four (D8, D9; tickets 33 and 34); ticket 40 rewrote the look rows to the
 * new forms (as check-21/33 and 34 assert them) and kept the behaviour rows:
 *   - the four L3 assets are drawn for real, and the shipped page draws each as the registry says
 *     (its stand-in until the owner approves it at its version, its real factory once approved);
 *   - on the plane: L3.1's tiles stand on it, no taller than a tile; L3.2's specks float at its y ±
 *     jitter; L3.3 lies on it (D8, D9; were: everything at y = 0);
 *   - L3.1: bands of 3, 2 and 1 tile rows at r 160, 280 and 360 (D9; were: three guide rings);
 *     L3.2: the particle halo, about 1,400 points in one Points draw between r 496 and 546 (D8; were:
 *     two dotted orbits); L3.3: the ring at r 70, four ticks from 62 to 78 and the pixel circle inside
 *     (D8; was: one hairline at r 70); L3.4: the voxel step pyramid, 35 cubes (D8, ruling R3; was:
 *     nothing drawn);
 *   - nothing renders, picks or labels inside the reserved centre, and the old recessed hub disc is
 *     gone. The two render rows FAIL by design since R3: L3.3's pixel circle and ticks and L3.4's
 *     pyramid draw there (D8). They are left as written, an owner question (ticket 40);
 *   - the mount point is reachable, empty, at the origin, with the reserved radius, and no pick target;
 *   - a focus leaves the bands unchanged ([designed: 34]; was: focus fades the guide rings); the halo
 *     keeps the scene theme's orbit.speck (D6; was: cyberLavender dots); the halo turns slowly, one
 *     turn in 600 s, and stands still under reduced motion ([designed: 33]; was: the dots' creep).
 *
 * Usage, from the prototype folder: node scripts/check-meta-08.mjs [--no-build]
 */
import { execFileSync } from 'node:child_process';
import { look, valueOf } from '../src/look/index.ts';
import ringsLook from '../src/look/assets/l3-authority-rings.ts';
import haloLook from '../src/look/assets/l3-orbit-halos.ts';
import { launchBrowser, openAsset, prototypeDir } from './page.mjs';
import { describe, expectedMode, record } from './expected.mjs';

// L3.3 centre-boundary was removed by the owner on 2026-12-07 ("keep only the sphere"): three L3 assets remain
const IDS = ['l3-authority-rings', 'l3-orbit-halos', 'l3-galaxy-centre'];
const CODES = ['L3.1', 'L3.2', 'L3.4'];
if (!process.argv.includes('--no-build')) {
  execFileSync(process.execPath, ['scripts/build-meta.mjs'], { cwd: prototypeDir, stdio: 'inherit' });
  execFileSync(process.execPath, ['scripts/build-meta.mjs', '--approve', IDS.join(',')], { cwd: prototypeDir, stdio: 'inherit' });
}

let failed = 0;
/** @param {boolean} ok @param {string} what */
function verdict(ok, what) {
  if (!ok) failed += 1;
  console.log(`  ${ok ? 'PASS' : 'FAIL'}  ${what}`);
}
const clean = (o) => o.errors.length === 0 && o.requests.length === 0;
const dirt = (o) => [...o.errors, ...o.requests].join(' | ').slice(0, 300);
const PLANE = 0.005;
// the specks spread over jitterY, centred on y (D8: 0.03 ± 0.01)
const TILE = valueOf(ringsLook.params.tile), SPECK_Y = valueOf(haloLook.params.y), JITTER = valueOf(haloLook.params.jitterY) / 2 + 1e-6;
const TURN_S = valueOf(haloLook.params.turnPeriodS);
const WATCH_MS = 800;
/** The panel's cap on a frame's dt, seconds (panel.ts: Math.min(clock.getDelta(), 0.1)). */
const DT_CAP_S = 0.1;
/** How far the halo's measured turn rate may sit from the look's (turnPeriodS). */
const TURN_TOLERANCE = 0.1;

const browser = await launchBrowser();
/** Opens a built meta page, waits for ready and rest, runs `inspect`, and closes it. */
async function visit(id, fragment, inspect, { reducedMotion = 'reduce' } = {}) {
  const opened = await openAsset(browser, id, { fragment, width: 1440, height: 900, reducedMotion });
  try {
    await opened.page.waitForFunction(() => window.metaPanel?.ready && window.metaPanel.atRest(), null, { timeout: 15_000 });
    await inspect(opened.page);
    return opened;
  } finally {
    await opened.context.close();
  }
}
const TEST = 'meta.approve-test';

try {
  // ---------- the rings are real, on the plane, and all present ----------
  console.log('The L3 assets, drawn for real (test-only build)');
  let m = null;
  const first = await visit(TEST, '', async (page) => {
    m = await page.evaluate((codes) => {
      const p = window.metaPanel;
      const assets = p.assets().filter((a) => codes.includes(a.code));
      return {
        override: p.approveOverride,
        assets,
        heights: Object.fromEntries(codes.map((c) => [c, p.heights(c)])),
        drawn: Object.fromEntries(codes.map((c) => [c, p.drawn(c)])),
        drawables: Object.fromEntries(codes.map((c) => [c, p.drawables(c)])),
        states: Object.fromEntries(codes.map((c) => [c, p.assetState(c) ?? null])),
        features: p.features('L3.4'),
        sphere: p.look('L3.4')?.facts ?? null,
        violations: p.centreViolations(),
        scan: p.centreScan(),
        mount: p.mount(),
        picks: p.pickTargets().filter((t) => codes.includes(t.code)),
      };
    }, CODES);
  });
  verdict(clean(first), `the test build reaches ready offline with no console error and no request${clean(first) ? '' : `: ${dirt(first)}`}`);
  verdict(m.assets.length === 3 && m.assets.every((a) => a.mode === 'real' && a.present && a.tag === null && a.status === record(a.code).status && a.version === record(a.code).version),
    `L3.1, L3.2 and L3.4 are drawn by their real factories (status and version as the registry has them): ${m.assets.map((a) => `${a.code} ${a.mode} "${a.group}" ${a.status} ${a.version}`).join(', ')}`);
  const [h1, h2] = ['L3.1', 'L3.2'].map((c) => m.heights[c]);
  verdict(h1?.vertices > 0 && h1.min >= 0 && h1.max <= TILE, `L3.1's tiles stand on the plane, none taller than a tile (${TILE}; D9): y ${h1?.min?.toFixed(4)} to ${h1?.max?.toFixed(4)}`);
  verdict(h2?.vertices > 0 && h2.min >= SPECK_Y - JITTER && h2.max <= SPECK_Y + JITTER, `L3.2's specks float at y ${SPECK_Y} ± ${JITTER.toFixed(3)} (D8): ${h2?.min?.toFixed(4)} to ${h2?.max?.toFixed(4)}`);
  // L3.3 lay on the plane; removed by the owner, 2026-12-07
  const rings = m.states['L3.1']?.rings ?? {};
  verdict([160, 280, 360].map((r) => rings[r]?.rows).join() === '3,2,1' && m.drawables['L3.1'].length === 1,
    `L3.1: bands of ${[160, 280, 360].map((r) => rings[r]?.rows).join(', ')} tile rows at r 160, 280 and 360 (D9: 3/2/1), ${m.states['L3.1']?.tiles} tiles in one instanced draw`);
  const halo = m.drawn['L3.2'], counts = Object.entries(halo.radii).map(([r, n]) => [Number(r), Number(n)]);
  const total = counts.reduce((sum, [, n]) => sum + n, 0), most = Math.max(...counts.map(([, n]) => n));
  verdict(total >= 1300 && total <= 1500 && counts.every(([r]) => r >= 496 && r <= 546) && most < total * 0.1 && m.drawables['L3.2'].length === 1 && m.drawables['L3.2'][0].type === 'Points',
    `L3.2: the particle halo, ${total} points between r 496 and 546 in one Points draw, the most at one radius ${most} (D8: about 1,400, no line)`);
  // L3.3's ring at r 70, ticks and pixel circle: removed by the owner, 2026-12-07 (the centre keeps only the L3.4 sphere)
  // L3.4 v3 (the owner's request of 2026-12-07, in review): the luminous particle sphere replaces v2's step pyramid
  const sf = m.sphere ?? {};
  verdict(sf.shape === 'particle sphere' && sf.streams === false && sf.shell > 0 && sf.halo > 0 && m.features?.voxels === sf.blocks && sf.radius * 1.3 < 0.7,
    `L3.4: the particle sphere, ${sf.shell} shell and ${sf.halo} halo particles, ${m.features?.voxels} orbital blocks, radius ${sf.radius} inside the centre, no radial streams (v3, in review)`);
  // OWNER QUESTION (ticket 40): since ruling R3 and D8, L3.4 (the pyramid, the sphere since v3) and, until its removal on
  // 2026-12-07, L3.3's pixel circle and ticks
  // draw inside the reserved centre, so the next two rows fail. They are kept as written, not narrowed.
  verdict(m.violations.length === 0, `no asset draws inside the reserved centre (centreViolations: ${JSON.stringify(m.violations)})`);
  verdict(Object.keys(m.scan).length === 0, `nothing at all in the panel's world draws inside the centre, so the old recessed hub disc is gone (${JSON.stringify(m.scan)})`);
  const mt = m.mount;
  verdict(mt.exists && mt.name === 'galaxy-centre-mount' && mt.code === 'L3.4' && mt.children === 0 && Math.abs(mt.reservedRadius - mt.expectedRadius) < 1e-9 && mt.world.every((x) => Math.abs(x) < 1e-6),
    `the mount point is reachable: "${mt.name}" of ${mt.code}, ${mt.children} children, at the origin, reserved radius ${mt.reservedRadius}`);
  verdict(m.picks.length === 0, 'no L3 asset has a pick target');

  // ---------- nothing picks or labels inside the centre ----------
  let probe = null;
  await visit(TEST, '', async (page) => {
    probe = await page.evaluate(() => {
      const p = window.metaPanel;
      const R = p.mount().reservedRadius;
      const ring = [];
      for (let i = 0; i < 48; i++) { const a = (i / 48) * Math.PI * 2; ring.push(p.screenOf([R * Math.sin(a), 0, -R * Math.cos(a)])); }
      const picks = [p.screenOf([0, 0, 0]), ...[0, 1, 2, 3, 4, 5, 6, 7].map((k) => p.screenOf([0.85 * R * Math.sin(k * Math.PI / 4), 0, -0.85 * R * Math.cos(k * Math.PI / 4)]))]
        .map((s) => p.pickAt(s.canvasX, s.canvasY));
      const inside = (x, y) => { let c = false; for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) { const a = ring[i], b = ring[j]; if ((a.y > y) !== (b.y > y) && x < ((b.x - a.x) * (y - a.y)) / (b.y - a.y) + a.x) c = !c; } return c; };
      const b = p.boxes();
      const boxes = [...b.labels.map((l) => ({ what: l.id, box: l.box })), ...b.tags.filter((t) => t.shown).map((t) => ({ what: t.code, box: t.box })),
        ...(b.focusLabel.shown ? [{ what: 'focus label', box: b.focusLabel.box }] : [])].filter((x) => x.box && x.box.w > 0);
      const labelled = boxes.filter((x) => inside(x.box.x + x.box.w / 2, x.box.y + x.box.h / 2)).map((x) => x.what);
      return { picks, labelled, labels: boxes.length };
    });
  });
  verdict(probe.picks.every((x) => x === null), `nothing picks inside the reserved centre (9 probes: ${JSON.stringify(probe.picks)})`);
  verdict(probe.labelled.length === 0, `no label or tag sits inside the reserved centre (${probe.labels} checked${probe.labelled.length ? `; inside: ${probe.labelled.join(', ')}` : ''})`);

  // ---------- focus fades the guide rings ----------
  console.log('States and motion');
  const bands = async (fragment) => {
    let o = null;
    await visit(TEST, fragment, async (page) => { o = await page.evaluate(() => JSON.stringify([window.metaPanel.assetState('L3.1'), window.metaPanel.drawn('L3.1')])); });
    return o;
  };
  const rest = await bands('');
  const focused = await bands('focus=T3');
  verdict(rest !== null && focused === rest, 'a focus leaves the authority bands unchanged ([designed: 34]: another tier focused, the structure stays at rest)');

  // ---------- the halo follows the scene theme ----------
  for (const theme of ['dark', 'light']) {
    let colour = '';
    await visit(TEST, `theme=${theme}`, async (page) => { colour = await page.evaluate(() => window.metaPanel.drawn('L3.2').objects[0].uniforms.uColor); });
    const expected = look.colour(look.sceneTheme, haloLook.colours.speck).getHexString();
    verdict(colour === expected, `the halo keeps the scene theme (${look.sceneTheme}; spec D11, O5) in the ${theme} page theme: ${colour} (${haloLook.colours.speck} ${expected})`);
  }

  // ---------- the halo turns slowly, and stands still under reduced motion ----------
  // Read every frame: the turn and the frame's time. The panel caps each frame's dt at 0.1 s (panel.ts), so
  // on a slow renderer the halo's own clock runs behind the wall clock; the turn it should have made is
  // the look's rate times the summed capped frame times, and the measured turn must match it within
  // TURN_TOLERANCE (ticket 40 review: tied to the look value, not "under twice it").
  const turn = async (reducedMotion) => {
    let seen = null;
    const opened = await visit(TEST, '', async (page) => {
      seen = await page.evaluate((ms) => new Promise((done) => {
        const read = () => window.metaPanel.look('L3.2').facts.turn;
        const samples = [];
        const step = (t) => {
          samples.push({ t, turn: read() });
          if (t - samples[0].t >= ms) done(samples);
          else requestAnimationFrame(step);
        };
        requestAnimationFrame(step);
      }), WATCH_MS);
    }, { reducedMotion });
    const first = seen[0], last = seen[seen.length - 1];
    const panelS = seen.reduce((sum, x, i) => (i === 0 ? 0 : sum + Math.min((x.t - seen[i - 1].t) / 1000, DT_CAP_S)), 0);
    return { before: first.turn, after: last.turn, panelS, frames: seen.length - 1, clean: clean(opened) };
  };
  const still = await turn('reduce');
  verdict(still.clean && typeof still.before === 'number' && still.after === still.before, `reduced motion: the halo stands still (turn ${still.before} → ${still.after} over ${WATCH_MS} ms)`);
  const moving = await turn('no-preference');
  const want = (Math.PI * 2) / TURN_S, turned = Math.abs((moving.after ?? NaN) - (moving.before ?? NaN)), rate = turned / moving.panelS;
  verdict(moving.clean && Math.abs(rate / want - 1) <= TURN_TOLERANCE && rate < 0.05,
    `full motion: the halo turns at the look's rate, one turn in ${TURN_S} s (${want.toFixed(5)} rad/s): measured ${rate.toFixed(5)} rad/s over ${moving.frames} frames, ${moving.panelS.toFixed(3)} s of the panel's clock (within ${(TURN_TOLERANCE * 100).toFixed(0)} %; the old creep bound 0.05 rad/s holds too)`);

  // ---------- the shipped page ----------
  console.log('The shipped page (as the registry says)');
  let shipped = null;
  const ship = await visit('meta', '', async (page) => {
    shipped = await page.evaluate((codes) => ({
      assets: window.metaPanel.assets().filter((a) => codes.includes(a.code)),
      mount: window.metaPanel.mount(),
      violations: window.metaPanel.centreViolations(),
    }), CODES);
  });
  verdict(clean(ship) && shipped.assets.length === CODES.length && shipped.assets.every((a) => a.mode === expectedMode(a.code)),
    `the shipped page draws each L3 asset as the registry says (${CODES.map((c) => `${describe(c)}: ${shipped.assets.find((a) => a.code === c)?.mode}`).join(', ')})`);
  verdict(shipped.mount.exists && shipped.mount.code === 'L3.4' && shipped.mount.children === 0 && shipped.violations.length === 0,
    `its L3.4 (${expectedMode('L3.4')}) mounts the L3.4 asset's own mount point, and nothing draws inside the centre`);
} finally {
  await browser.close();
}
console.log(failed === 0 ? 'all checks pass' : `${failed} check(s) failed`);
if (failed > 0) process.exitCode = 1;
