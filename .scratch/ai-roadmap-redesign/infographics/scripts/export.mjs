/**
 * Exports each page of the built set as one 1920×1080 PNG in ../export/ (spec.md, "Delivery"). A page is
 * taken under reduced motion, so the image is its still (spec.md, "Motion and 3D"), once the probe says it
 * has settled.
 *
 * Usage, from infographics/: npm run export
 */
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { exportDir, exportName, featureDir, launchBrowser, openPage } from './page.mjs';

mkdirSync(exportDir, { recursive: true });
const browser = await launchBrowser();
try {
  const first = await openPage(browser);
  // A page not built yet is an empty panel: it has no image.
  const pages = (await first.page.evaluate(() => window.infographics.pages)).filter((each) => each.built);
  await first.context.close();
  for (const each of pages) {
    const opened = await openPage(browser, { pageId: each.id, reducedMotion: 'reduce' });
    try {
      const file = path.join(exportDir, exportName(each));
      await opened.page.screenshot({ path: file });
      console.log(`wrote ${path.relative(featureDir, file)}`);
    } finally {
      await opened.context.close();
    }
  }
} finally {
  await browser.close();
}
