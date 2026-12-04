/**
 * The per-asset contract checks, against the built page (dist/<id>.html), offline, in Playwright.
 * Measured facts only, read through the page's test hook (window.assetPage), never pixels:
 *
 *   1. the page reaches ready, offline, with no console error and no network request;
 *   2. every declared state and every camera preset renders with no console error and no request,
 *      within the asset's draw-call budget;
 *   3. reduced motion leaves no running animation: the asset's motion signature (every object
 *      matrix and every material uniform) is identical across ~0.8 s of drawn frames. For an asset
 *      declared animated, the same measure must change without reduced motion;
 *   4. the low effects tier renders, with no post-processing composer;
 *   5. after dispose, renderer.info geometries and textures are back to the baseline taken before
 *      the asset was mounted (on both tiers).
 *
 * Usage, from the prototype folder: node scripts/check.mjs <asset-id> [asset-id ...]
 * With no id, every asset in the registry that has a factory is checked.
 */
import { builtAssets, resolveAsset } from '../src/registry.ts';
import { launchBrowser, openAsset } from './page.mjs';

const asked = process.argv.slice(2).filter((arg) => !arg.startsWith('--'));
const records = asked.length > 0 ? asked.map((id) => resolveAsset(id)) : builtAssets();
const WATCH_MS = 800;
let failed = 0;

/** @param {boolean} ok @param {string} what */
function verdict(ok, what) {
  if (!ok) failed += 1;
  console.log(`  ${ok ? 'PASS' : 'FAIL'}  ${what}`);
}

/** @param {{ errors: string[], requests: string[] }} opened */
const clean = (opened) => opened.errors.length === 0 && opened.requests.length === 0;
/** @param {{ errors: string[], requests: string[] }} opened */
const dirt = (opened) => [...opened.errors, ...opened.requests].join(' | ').slice(0, 300);

const browser = await launchBrowser();
try {
  for (const record of records) {
    console.log(`${record.code} ${record.id} (${record.status}, ${record.version ?? 'no version'})`);
    if (!record.factory) {
      verdict(false, 'has a factory');
      continue;
    }
    /** @param {string} fragment @param {object} [options] @param {(page: import('playwright').Page) => Promise<void>} [inspect] */
    const visit = async (fragment, options, inspect) => {
      const opened = await openAsset(browser, record.id, { fragment, ...options });
      try {
        await inspect?.(opened.page);
        return opened;
      } finally {
        await opened.context.close();
      }
    };

    // 1. Ready, offline.
    let hookId = '';
    const first = await visit('', {}, async (page) => {
      hookId = await page.evaluate(() => window.assetPage?.id ?? '');
    });
    verdict(hookId === record.id && clean(first), `reaches ready offline, test hook names ${record.id}${clean(first) ? '' : `: ${dirt(first)}`}`);

    // 2. Every state, every view.
    for (const state of record.states) {
      let seen = { state: '', calls: -1, objects: 0 };
      const opened = await visit(`state=${state.name}`, {}, async (page) => {
        seen = await page.evaluate(() => ({ state: window.assetPage.current().state, calls: window.assetPage.drawCalls(), objects: window.assetPage.scene().length }));
      });
      const budget = record.budget?.calls ?? Infinity;
      verdict(
        clean(opened) && seen.state === state.name && seen.objects > 0 && seen.calls <= budget && (budget === 0 || seen.calls > 0),
        `state "${state.name}" renders: ${seen.calls} draw call(s) of ${budget}, ${seen.objects} object(s)${clean(opened) ? '' : `; ${dirt(opened)}`}`,
      );
    }
    for (const view of record.views) {
      let current = '';
      const opened = await visit(`view=${view.name}`, {}, async (page) => {
        current = await page.evaluate(() => window.assetPage.current().view);
      });
      verdict(clean(opened) && current === view.name, `view "${view.name}" renders${clean(opened) ? '' : `: ${dirt(opened)}`}`);
    }

    // The HUD drives the fragment: the stepper, a view preset and the three switches.
    let driven = { stepped: '', view: '', theme: '', reduced: false, tier: '', status: '' };
    const lastView = record.views.at(-1).name;
    const hud = await visit('', {}, async (page) => {
      await page.getByRole('button', { name: 'Next state' }).click();
      await page.getByRole('group', { name: 'View' }).getByRole('button', { name: lastView }).click();
      await page.getByRole('button', { name: 'Light' }).click();
      await page.getByRole('button', { name: 'Full motion' }).click();
      await page.getByRole('button', { name: 'High tier' }).click();
      await page.waitForFunction(() => window.assetPage.current().tier === 'low');
      driven = await page.evaluate(() => ({
        ...window.assetPage.current(),
        stepped: window.assetPage.current().state,
        hash: window.location.hash,
        status: document.querySelector('[data-testid="status"]')?.textContent ?? '',
      }));
    });
    const expectedState = record.states[1 % record.states.length].name;
    verdict(
      clean(hud) && driven.stepped === expectedState && driven.view === lastView && driven.theme === 'light' && driven.reduced && driven.tier === 'low' && driven.status === record.status,
      `HUD: stepper, view, theme, reduced-motion and tier switches drive the page; status shows "${driven.status}"`,
    );

    // 3. Reduced motion: the reader's preference alone turns it on, and nothing then moves.
    for (const tier of ['high', 'low']) {
      let watched = { reduced: false, same: false };
      const opened = await visit(`tier=${tier}`, { reducedMotion: 'reduce' }, async (page) => {
        watched = await page.evaluate(async (ms) => {
          const before = window.assetPage.signature();
          await new Promise((resolve) => setTimeout(resolve, ms));
          return { reduced: window.assetPage.current().reduced, same: window.assetPage.signature() === before && before !== '' };
        }, WATCH_MS);
      });
      verdict(clean(opened) && watched.reduced && watched.same, `reduced motion (${tier} tier): nothing changes over ${WATCH_MS} ms`);
    }
    if (record.animated) {
      let moved = false;
      await visit('reduced=0', {}, async (page) => {
        moved = await page.evaluate(async (ms) => {
          const before = window.assetPage.signature();
          await new Promise((resolve) => setTimeout(resolve, ms));
          return window.assetPage.signature() !== before;
        }, WATCH_MS);
      });
      verdict(moved, `full motion: the asset does change over ${WATCH_MS} ms (the measure is live)`);
    }

    // 4. The low tier.
    let low = { tier: '', composer: true, calls: -1 };
    const lowOpened = await visit('tier=low', {}, async (page) => {
      low = await page.evaluate(() => ({ tier: window.assetPage.current().tier, composer: window.assetPage.composer().enabled, calls: window.assetPage.drawCalls() }));
    });
    verdict(clean(lowOpened) && low.tier === 'low' && !low.composer && low.calls >= 0, `low tier renders without post-processing (${low.calls} draw call(s))`);
    let high = { effects: [] };
    await visit('tier=high', {}, async (page) => {
      high = await page.evaluate(() => window.assetPage.composer());
    });
    verdict(high.enabled === true, `high tier runs the composer (${high.effects.join(', ') || 'no effects'})`);

    // 5. Dispose.
    for (const tier of ['high', 'low']) {
      let counts = { baseline: { geometries: -1, textures: -1 }, mounted: { geometries: -1, textures: -1 }, after: { geometries: -2, textures: -2 } };
      const opened = await visit(`tier=${tier}`, {}, async (page) => {
        counts = await page.evaluate(async () => {
          const baseline = window.assetPage.baseline();
          const mounted = window.assetPage.memory();
          const after = await window.assetPage.teardown();
          return { baseline, mounted, after };
        });
      });
      const { baseline, mounted, after } = counts;
      verdict(
        clean(opened) && after.geometries === baseline.geometries && after.textures === baseline.textures,
        `dispose (${tier} tier): geometries ${baseline.geometries} → ${mounted.geometries} → ${after.geometries}, textures ${baseline.textures} → ${mounted.textures} → ${after.textures}`,
      );
    }
  }
} finally {
  await browser.close();
}
console.log(failed === 0 ? 'all checks pass' : `${failed} check(s) failed`);
if (failed > 0) process.exitCode = 1;
