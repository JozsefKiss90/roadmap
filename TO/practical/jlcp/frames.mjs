// Copied into the isolated prototype for capture. No pixel-based acceptance.
import { copyFileSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright';
import { openAsset, settle } from './scripts/page.mjs';

const theme = process.argv[2];
const id = 'l3-rez-bipyramid';
copyFileSync(`dist/${id}.html`, `${theme}.html`);
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const results = [];
try {
  for (const view of theme === 'paper' ? ['paper'] : ['high', 'low', 'side', 'panel', 'motion']) {
    const motion = view === 'motion';
    const tier = view === 'low' ? 'low' : 'high';
    const fragment = `state=dark&view=${view === 'side' ? 'side' : 'three-quarter'}&tier=${tier}`;
    const width = view === 'panel' ? 808 : 720, height = view === 'panel' ? 640 : 720;
    const { page, context, errors, requests } = await openAsset(browser, id, {
      fragment, width, height, reducedMotion: motion ? 'no-preference' : 'reduce',
    });
    await settle(page);
    const facts = () => page.evaluate(() => {
      const api = window.assetPage;
      return { current: api.current(), calls: api.drawCalls(), composer: api.composer(), signature: api.signature() };
    });
    const before = await facts();
    await page.screenshot({ path: `${view}${motion ? '1' : ''}.png` });
    await page.waitForTimeout(450);
    await settle(page);
    const after = await facts();
    if (motion) await page.screenshot({ path: 'motion2.png' });
    if (errors.length || requests.length || after.calls !== 1 || after.current.tier !== tier ||
        after.current.reduced !== !motion || after.composer.enabled !== (tier === 'high') ||
        (tier === 'high' && !after.composer.bloom?.members.includes('rez-bipyramid:particles')) ||
        !before.signature || (before.signature !== after.signature) !== motion) throw new Error('review facts failed');
    results.push({ view, fragment, width, height, dpr: 1, renderer: 'swiftshader', before, after });
    await context.close();
  }
  writeFileSync(`${theme}.json`, JSON.stringify(results));
} finally { await browser.close(); }
