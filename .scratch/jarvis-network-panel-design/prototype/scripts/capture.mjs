/**
 * Captures an asset's built page for human judging (never for assertions): every state × every
 * camera preset × fixed sizes, into captures/<asset-id>/<state>--<view>--<W>x<H>.png.
 *
 * Usage, from the prototype folder: node scripts/capture.mjs <asset-id> [asset-id ...]
 * With no id, every asset in the registry that has a factory is captured. A capture with a console
 * error or a network request fails the run and is not saved.
 */
import { mkdirSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { builtAssets, resolveAsset } from '../src/registry.ts';
import { launchBrowser, openAsset, prototypeDir, settle } from './page.mjs';

/** The fixed sizes: a desktop window and a square about the size of the Jarvis network panel. */
export const CAPTURE_SIZES = [
  { width: 1440, height: 900 },
  { width: 720, height: 720 },
];

const asked = process.argv.slice(2).filter((arg) => !arg.startsWith('--'));
const records = asked.length > 0 ? asked.map((id) => resolveAsset(id)) : builtAssets();
const failed = [];

const browser = await launchBrowser();
try {
  for (const record of records) {
    const outDir = path.join(prototypeDir, 'captures', record.id);
    mkdirSync(outDir, { recursive: true });
    for (const state of record.states) {
      for (const view of record.views) {
        for (const { width, height } of CAPTURE_SIZES) {
          const name = `${state.name}--${view.name}--${width}x${height}.png`;
          const opened = await openAsset(browser, record.id, { fragment: `state=${state.name}&view=${view.name}`, width, height });
          try {
            await settle(opened.page);
            const png = await opened.page.screenshot({ timeout: 60_000 });
            if (opened.errors.length > 0 || opened.requests.length > 0) throw new Error([...opened.errors, ...opened.requests].join(' | ').slice(0, 300));
            const file = path.join(outDir, name);
            writeFileSync(file, png);
            console.log(`${path.relative(prototypeDir, file)}  ${Math.round(statSync(file).size / 1024)} kB`);
          } catch (error) {
            failed.push(`${record.id}/${name}`);
            console.log(`${record.id}/${name}: FAILED  ${String(error).split('\n')[0]}`);
          } finally {
            await opened.context.close();
          }
        }
      }
    }
  }
} finally {
  await browser.close();
}
if (failed.length > 0) process.exitCode = 1;
