/**
 * Ticket 08's checks in the meta prototype: the L3 reference rings and the empty Galaxy Centre,
 * drawn by their real factories in the test-only build that treats them as approved. Measured facts
 * only, through the page's test hook (window.metaPanel), never pixels:
 *
 *   - the four L3 assets are drawn for real, and the shipped page draws each as the registry says
 *     (its stand-in until the owner approves it at its version, its real factory once approved);
 *   - the rings are real and on the plane: the three guide rings at 160, 280 and 360, the two dotted
 *     orbits at 492 (360 dots) and 540 (150 dots), the hairline at exactly the reserved radius (70);
 *   - nothing renders, picks or labels inside the reserved centre, and the old recessed hub disc is gone;
 *   - the mount point is reachable, empty, at the origin, with the reserved radius, and no pick target;
 *   - focus fades the guide rings; the orbits follow the theme; their dots creep, and stand still
 *     under reduced motion.
 *
 * Usage, from the prototype folder: node scripts/check-meta-08.mjs [--no-build]
 */
import { execFileSync } from 'node:child_process';
import { look } from '../src/look/index.ts';
import { launchBrowser, openAsset, prototypeDir } from './page.mjs';
import { describe, expectedMode, record } from './expected.mjs';

const IDS = ['l3-authority-rings', 'l3-orbit-halos', 'l3-centre-boundary', 'l3-galaxy-centre'];
const CODES = ['L3.1', 'L3.2', 'L3.3', 'L3.4'];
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
const WATCH_MS = 800;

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
        violations: p.centreViolations(),
        scan: p.centreScan(),
        mount: p.mount(),
        picks: p.pickTargets().filter((t) => codes.includes(t.code)),
      };
    }, CODES);
  });
  verdict(clean(first), `the test build reaches ready offline with no console error and no request${clean(first) ? '' : `: ${dirt(first)}`}`);
  verdict(m.assets.length === 4 && m.assets.every((a) => a.mode === 'real' && a.present && a.tag === null && a.status === record(a.code).status && a.version === record(a.code).version),
    `L3.1 to L3.4 are drawn by their real factories (status and version as the registry has them): ${m.assets.map((a) => `${a.code} ${a.mode} "${a.group}" ${a.status} ${a.version}`).join(', ')}`);
  for (const code of ['L3.1', 'L3.2', 'L3.3']) {
    const h = m.heights[code];
    verdict(!!h && h.vertices > 0 && Math.abs(h.min) <= PLANE && Math.abs(h.max) <= PLANE, `${code} sits at y = 0: ${h?.vertices} vertices from y = ${h?.min} to ${h?.max}`);
  }
  verdict(m.heights['L3.4']?.vertices === 0, 'L3.4 draws no vertex at all');
  const at = (code, r) => m.drawn[code]?.radii[r] ?? 0;
  // Redesign spec D9, D1(2): the lines and their halo, a second draw of the same geometry. Each of
  // the two objects holds every segment, so the hook counts each ring vertex twice.
  verdict([160, 280, 360].every((r) => at('L3.1', r) >= 256) && m.drawn['L3.1'].objects.length === 2,
    `the three guide rings are present at 160, 280 and 360 (${[160, 280, 360].map((r) => at('L3.1', r)).join(', ')} ring vertices), with ticks, in two objects (the lines and their halo)`);
  const halo = m.drawn['L3.2'];
  verdict(at('L3.2', 492) === 360 && at('L3.2', 540) === 150 && Object.values(halo.radii).reduce((a, b) => a + b, 0) === 510 && halo.objects.length === 1,
    `the two dotted orbits are present: ${at('L3.2', 492)} dots at 492 and ${at('L3.2', 540)} at 540, in one object`);
  const boundary = m.drawn['L3.3'];
  const boundaryTotal = Object.values(boundary.radii).reduce((a, b) => a + b, 0);
  verdict(boundaryTotal > 0 && at('L3.3', 70) === boundaryTotal && boundary.objects.length === 2, // redesign spec D9, D1(2): the line and its halo
    `the centre boundary is one hairline (and its halo) at exactly the reserved radius (${boundaryTotal} vertices, all at 70)`);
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
  const ringsOpacity = async (fragment) => {
    let o = null;
    await visit(TEST, fragment, async (page) => { o = await page.evaluate(() => window.metaPanel.drawn('L3.1').objects[0].opacity); });
    return o;
  };
  const rest = await ringsOpacity('');
  const focused = await ringsOpacity('focus=T3');
  verdict(rest > 0 && focused < rest * 0.6, `focus fades the guide rings: opacity ${rest} at rest, ${focused} with T3 in focus`);

  // ---------- the orbits follow the theme ----------
  for (const theme of ['dark', 'light']) {
    let colour = '';
    await visit(TEST, `theme=${theme}`, async (page) => { colour = await page.evaluate(() => window.metaPanel.drawn('L3.2').objects[0].uniforms.uColor); });
    // redesign spec D14 (L3.2): the dots go from orbitHalo to cyberLavender
    const expected = look.colour(look.sceneTheme, 'cyberLavender').getHexString();
    verdict(colour === expected, `the orbits keep the scene theme (${look.sceneTheme}; spec D11, O5) in the ${theme} page theme: ${colour} (cyberLavender ${expected})`);
  }

  // ---------- the dots creep, and stand still under reduced motion ----------
  const creep = async (reducedMotion) => {
    let seen = null;
    const opened = await visit(TEST, '', async (page) => {
      seen = await page.evaluate(async (ms) => {
        const read = () => window.metaPanel.drawn('L3.2').objects[0].uniforms.uCreep;
        const before = read();
        await new Promise((r) => setTimeout(r, ms));
        return { before, after: read() };
      }, WATCH_MS);
    }, { reducedMotion });
    return { ...seen, clean: clean(opened) };
  };
  const still = await creep('reduce');
  verdict(still.clean && still.after === still.before, `reduced motion: the orbit dots stand still (creep ${still.before} → ${still.after} over ${WATCH_MS} ms)`);
  const moving = await creep('no-preference');
  const rate = (moving.after - moving.before) / (WATCH_MS / 1000);
  verdict(moving.clean && moving.after > moving.before && rate < 0.05, `full motion: the orbit dots creep slowly (creep ${moving.before.toFixed(4)} → ${moving.after.toFixed(4)}, about ${rate.toFixed(4)} rad/s)`);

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
  verdict(clean(ship) && shipped.assets.length === 4 && shipped.assets.every((a) => a.mode === expectedMode(a.code)),
    `the shipped page draws each L3 asset as the registry says (${CODES.map((c) => `${describe(c)}: ${shipped.assets.find((a) => a.code === c)?.mode}`).join(', ')})`);
  verdict(shipped.mount.exists && shipped.mount.code === 'L3.4' && shipped.mount.children === 0 && shipped.violations.length === 0,
    `its L3.4 (${expectedMode('L3.4')}) mounts the L3.4 asset's own mount point, and nothing draws inside the centre`);
} finally {
  await browser.close();
}
console.log(failed === 0 ? 'all checks pass' : `${failed} check(s) failed`);
if (failed > 0) process.exitCode = 1;
