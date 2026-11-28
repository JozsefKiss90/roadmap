/**
 * Checks the built prototype against the baseline record of the production map: the same counts, the
 * same camera, and every plate, cell and mark drawn where the map draws it. Also that the file opens
 * with no console error and no request, and that it stays under its size limit.
 *
 * Usage, from this folder: node scripts/verify.mjs [view ...]
 *
 * Positions are compared by measured boxes, not by pixels (docs/agents/design-loop.md).
 */
import { readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { builtPath, launchBrowser, openState, repositoryRoot } from './page.mjs';

/** How far a measured point may stand from the baseline's, in CSS pixels. */
const TOLERANCE_PX = 1;
const SIZE_LIMIT_MB = 5;

const baseline = JSON.parse(readFileSync(path.join(repositoryRoot, '.scratch/framework-map/design-loop/baseline/baseline.json'), 'utf8'));
const named = process.argv.slice(2);
const failures = [];
const fail = (where, what) => (failures.push(`${where}: ${what}`), console.log(`  FAIL  ${what}`));

/** The furthest any point of `ours` stands from the same point of `theirs`, matched by `key`. */
function furthest(ours, theirs, key, points) {
  const byKey = new Map(ours.map((each) => [each[key], each]));
  let worst = { px: 0, at: '' };
  let missing = 0;
  for (const theirOne of theirs) {
    const ourOne = byKey.get(theirOne[key]);
    if (!ourOne) {
      missing += 1;
      continue;
    }
    const theirPoints = points(theirOne);
    points(ourOne).forEach((point, i) => {
      const px = Math.hypot(point[0] - theirPoints[i][0], point[1] - theirPoints[i][1]);
      if (px > worst.px) worst = { px, at: String(theirOne[key]) };
    });
  }
  return { ...worst, missing, extra: ours.length - (theirs.length - missing) };
}

const sizeMb = statSync(builtPath).size / 1024 / 1024;
console.log(`built file: ${sizeMb.toFixed(2)} MB of ${SIZE_LIMIT_MB} MB`);
if (sizeMb > SIZE_LIMIT_MB) fail('built file', `larger than ${SIZE_LIMIT_MB} MB`);

const browser = await launchBrowser();
try {
  for (const shot of baseline.captures) {
    const where = `${shot.view} ${shot.viewport}`;
    if (named.length > 0 && !named.some((name) => where.startsWith(name))) continue;
    console.log(where);
    const [width, height] = shot.viewport.split('x').map(Number);
    let opened;
    try {
      // A browser short of memory now and then never answers; the view then fails instead of holding the run.
      opened = await Promise.race([
        openState(browser, { fragment: shot.fragment, width, height, touch: shot.touch }),
        new Promise((_, reject) => setTimeout(() => reject(new Error('The browser did not answer in 150 s; run this view again.')), 150_000).unref()),
      ]);
    } catch (error) {
      fail(where, String(error).split('\n')[0]);
      continue;
    }
    try {
      const cluster = /cluster=([^&]+)/.exec(shot.fragment)?.[1] ?? null;
      const { counts, measured, info } = await opened.page.evaluate((id) => ({ counts: window.obelisk.counts, measured: window.obelisk.measure(id), info: window.obelisk.info() }), cluster);

      const wanted = baseline.inputs.graph.counts;
      for (const kind of ['tools', 'clusters', 'tiers']) if (counts[kind] !== wanted[kind]) fail(where, `${counts[kind]} ${kind} drawn, the graph holds ${wanted[kind]}`);

      const cameraOff = Math.hypot(...measured.camera.position.map((value, i) => value - shot.camera.position[i]));
      const turnOff = Math.max(...measured.camera.quaternion.map((value, i) => Math.abs(Math.abs(value) - Math.abs(shot.camera.quaternion[i]))));
      if (cameraOff > 0.2 || turnOff > 1e-3 || measured.camera.fov !== shot.camera.fov) fail(where, `camera stands ${cameraOff.toFixed(2)} units off, turned ${turnOff.toExponential(1)} off`);

      const parts = [
        ['plates', furthest(measured.plates, shot.plates, 'tier', (each) => each.corners)],
        ['cells', furthest(measured.cells, shot.cells, 'cluster', (each) => each.corners)],
        ['marks', furthest(measured.marks, shot.marks, 'tool', (each) => [each.centre])],
      ];
      for (const [name, off] of parts) {
        if (off.missing > 0 || off.extra !== 0) fail(where, `${name}: ${off.missing} missing, ${off.extra} more than the baseline`);
        if (off.px > TOLERANCE_PX) fail(where, `${name}: ${off.px.toFixed(1)} px off at ${off.at}`);
      }
      if (opened.errors.length > 0) fail(where, `console errors: ${opened.errors.join(' | ').slice(0, 200)}`);
      if (opened.requests.length > 0) fail(where, `requests: ${opened.requests.join(' | ').slice(0, 200)}`);
      console.log(`  furthest off: ${parts.map(([name, off]) => `${name} ${off.px.toFixed(2)} px`).join(', ')}; ${info.calls} draw calls, ${info.triangles} triangles`);
    } finally {
      await opened.context.close();
    }
  }
} finally {
  await browser.close();
}
console.log(failures.length === 0 ? 'verified' : `${failures.length} failed`);
if (failures.length > 0) process.exitCode = 1;
