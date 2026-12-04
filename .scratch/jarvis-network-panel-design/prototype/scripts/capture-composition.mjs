/**
 * The owner gate's composition preview (ticket 19), for human judging only (never for assertions):
 * the meta prototype with every built asset and effect treated as approved, at the Jarvis region
 * size, in both themes and both effects tiers, into captures/composition-preview/.
 *
 * Usage, from the prototype folder: node scripts/capture-composition.mjs
 * It builds the test-only dist/meta.approve-test.html itself (never dist/meta.html), so do not run it
 * at the same time as a check-meta script.
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { launchBrowser, openAsset, prototypeDir, settle } from './page.mjs';

const out = path.join(prototypeDir, 'captures', 'composition-preview');
mkdirSync(out, { recursive: true });

// every registry record with a version: the built assets and the effects
const ids = execFileSync(process.execPath, ['--input-type=module', '-e',
  "import { REGISTRY } from './src/registry.ts'; console.log(REGISTRY.filter((r) => r.version).map((r) => r.id).join(','));",
], { cwd: prototypeDir, encoding: 'utf8' }).trim();
execFileSync(process.execPath, ['scripts/build-meta.mjs', '--approve', ids], { cwd: prototypeDir, stdio: 'inherit' });

const VIEWS = [
  ['rest', ''],
  ['focus-tool', 'focus=tool:autoresearch'],
  ['focus-tier-legend', 'focus=T3&legend=on'],
];

const browser = await launchBrowser();
try {
  for (const theme of ['dark', 'light']) {
    for (const tier of ['high', 'low']) {
      for (const [view, extra] of VIEWS) {
        const fragment = [`theme=${theme}`, `tier=${tier}`, extra].filter(Boolean).join('&');
        const { page, context } = await openAsset(browser, 'meta.approve-test', { fragment, width: 1440, height: 900, reducedMotion: 'reduce' });
        await page.waitForFunction(() => window.metaPanel.atRest(), null, { timeout: 30_000 });
        await settle(page);
        const name = `${theme}--${tier}--${view}.png`;
        await page.locator('.region').screenshot({ path: path.join(out, name) });
        await context.close();
        console.log(`captures/composition-preview/${name}`);
      }
    }
  }
} finally {
  await browser.close();
}
