/**
 * Takes the prototype's captures from the built file, at two device pixels to one, into captures/.
 *
 * Usage, from this folder: node scripts/capture.mjs [--force] [name ...]
 *
 * A capture that is already there is left as it is unless --force is given or it is named, so a run
 * the machine cut short can be started again and carries on.
 */
import { existsSync, mkdirSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { builtPath, capture, launchBrowser, openState, prototypeDir } from './page.mjs';

const outDir = path.join(prototypeDir, 'captures');
mkdirSync(outDir, { recursive: true });
const args = process.argv.slice(2);
const force = args.includes('--force');
const named = args.filter((arg) => !arg.startsWith('--'));

const browser = await launchBrowser();
try {
  // The cluster that shows the four decision steps side by side: the smallest one that holds all four.
  const probe = await openState(browser, { width: 1280, height: 720 });
  const fourSteps = await probe.page.evaluate(() => {
    /** @type {Map<string, Set<string>>} */
    const steps = new Map();
    /** @type {Map<string, number>} */
    const sizes = new Map();
    for (const mark of window.obelisk.measure(null).tops) {
      steps.set(mark.cluster, (steps.get(mark.cluster) ?? new Set()).add(mark.step));
      sizes.set(mark.cluster, (sizes.get(mark.cluster) ?? 0) + 1);
    }
    return [...steps].filter(([, held]) => held.size === 4).map(([cluster]) => cluster).sort((a, b) => sizes.get(a) - sizes.get(b))[0];
  });
  await probe.context.close();
  if (!fourSteps) throw new Error('No cluster holds all four decision steps.');

  const desktop = { width: 1920, height: 1080 };
  const shots = [
    { name: 'stack-1920x1080', fragment: '', ...desktop },
    { name: 'focused-T6-1920x1080', fragment: 'tier=T6', ...desktop },
    { name: `decision-steps-${fourSteps}-1600x1000`, fragment: `cluster=${fourSteps}`, width: 1600, height: 1000 },
    { name: 'phone-wrapped-390x844', fragment: '', width: 390, height: 844, touch: true },
  ];

  const failed = [];
  for (const shot of shots) {
    const file = path.join(outDir, `${shot.name}-2x.png`);
    if (named.length > 0 ? !named.some((name) => shot.name.startsWith(name)) : existsSync(file) && !force) continue;
    try {
      const taken = await capture(browser, { ...shot, scale: 2 });
      if (taken.errors.length > 0 || taken.requests.length > 0) throw new Error(`console errors or requests: ${[...taken.errors, ...taken.requests].join(' | ').slice(0, 300)}`);
      writeFileSync(file, taken.png);
      console.log(`${shot.name}-2x.png  ${Math.round(statSync(file).size / 1024)} kB`);
    } catch (error) {
      failed.push(shot.name);
      console.log(`${shot.name}: FAILED  ${String(error).split('\n')[0]}`);
    }
  }
  console.log(`built file: ${(statSync(builtPath).size / 1024 / 1024).toFixed(2)} MB`);
  if (failed.length > 0) process.exitCode = 1;
} finally {
  await browser.close();
}
