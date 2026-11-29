/**
 * The navigation measurement of the check (ticket 03): the probe lists every page of the page plan in plan
 * order; every address opens its page on load; the arrow keys, the on-page controls, the act marker and the arc
 * map's stops move between pages, and after each move the probe reports the page on show.
 *
 * It reads the set only through its probe and what a reader can press or click.
 */
import { openPage } from './page.mjs';

/**
 * Every problem with moving through the set, as sentences; none means it passes.
 * @param {import('playwright').Browser} browser
 * @param {{ pages: { id: string, number: number, act: string }[] }} plan
 */
export async function navigationProblems(browser, plan) {
  const problems = [];
  const opened = await openPage(browser);
  const { page } = opened;
  const current = () => page.evaluate(() => window.infographics.current().id);
  /** Waits for the probe to report a page, and says so when it does not. */
  const expect = async (id, after) => {
    try {
      await page.waitForFunction((want) => window.infographics.current().id === want && window.infographics.settled(), id, { timeout: 5_000 });
    } catch {
      problems.push(`after ${after}, the probe reports ${await current()}, not ${id}`);
    }
  };
  try {
    const listed = await page.evaluate(() => window.infographics.pages.map((each) => each.id));
    const planned = plan.pages.map((each) => each.id);
    if (JSON.stringify(listed) !== JSON.stringify(planned)) problems.push(`the probe lists ${listed.length} pages (${listed.slice(0, 4).join(', ')}…), not the page plan's ${planned.length} in plan order`);
    const [first, second, third] = planned;
    const last = planned.at(-1);
    if (!first || !second || !third || !last) return [...problems, 'the page plan has fewer than three pages'];
    if ((await current()) !== first) problems.push(`the set opens on ${await current()}, not ${first}`);

    // Keys.
    await page.keyboard.press('ArrowRight');
    await expect(second, 'ArrowRight');
    await page.keyboard.press('ArrowLeft');
    await expect(first, 'ArrowLeft');
    await page.keyboard.press('End');
    await expect(last, 'End');
    await page.keyboard.press('Home');
    await expect(first, 'Home');

    // On-page controls.
    await page.locator('[data-nav="next"]:visible').click();
    await expect(second, 'clicking the next control');
    await page.locator('[data-nav="next"]:visible').click();
    await expect(third, 'clicking the next control again');
    await page.locator('[data-nav="prev"]:visible').click();
    await expect(second, 'clicking the previous control');
    await page.locator('[data-nav="index"]:visible').click();
    await expect(first, 'clicking the arc map control');

    // The act marker: each segment opens its act's first page.
    const lastAct = plan.pages.find((each) => each.act === plan.pages.at(-1)?.act);
    await page.locator('[data-nav="act"]:visible').last().click();
    if (lastAct) await expect(lastAct.id, 'clicking the last act in the act marker');
    await page.keyboard.press('Home');
    await expect(first, 'Home');

    // The arc map: every stop and every station opens its page.
    for (const each of plan.pages) {
      const stop = page.locator(`[data-stop="${each.id}"]`);
      if ((await stop.count()) !== 1) {
        problems.push(`the arc map has no stop for ${each.id}`);
        continue;
      }
      await stop.click();
      await expect(each.id, `clicking the stop for ${each.id}`);
      if ((await current()) !== first) {
        await page.keyboard.press('Home');
        await expect(first, 'Home');
      }
    }
    for (const act of [...new Set(plan.pages.map((each) => each.act))]) {
      const to = plan.pages.find((each) => each.act === act);
      await page.locator(`a[data-act="${act}"]`).click();
      if (to) await expect(to.id, `clicking the station ${act}`);
      await page.keyboard.press('Home');
      await expect(first, 'Home');
    }
  } finally {
    problems.push(...opened.errors.map((text) => `console error while moving: ${text}`));
    await opened.context.close();
  }

  // Every address opens its page on load, built or not.
  for (const each of plan.pages) {
    const at = await openPage(browser, { pageId: each.id });
    try {
      const shown = await at.page.evaluate(() => window.infographics.current().id);
      if (shown !== each.id) problems.push(`#${each.id} opens ${shown}`);
      problems.push(...at.errors.map((text) => `${each.id}: console error ${text}`));
    } finally {
      await at.context.close();
    }
  }
  return problems;
}
