/**
 * The acceptance check of the AI disruption infographics (spec.md, "Testing Decisions"). It builds nothing:
 * it opens the built file in a headless browser, walks every page through the probe, and passes or fails on
 * the spec's nine measurements, and on four more the complete set needs: moving between pages (nav), the
 * cross-references between pages (x), the panel's fit at laptop and large-screen sizes (fit), and the
 * identity's tokens (t, from tokens-check.mjs, which reads the sources and not the built file).
 *
 * Usage, from infographics/: npm run check
 *
 * A measurement that needs the whole set is listed in EXPECTED until the set is whole. It is reported as an
 * expected failure (XFAIL) and does not fail the run; when it passes (XPASS) it should be taken off the list.
 */
import { existsSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { builtPath, exportDir, exportName, featureDir, glossaryPath, launchBrowser, openPage, PANEL } from './page.mjs';
import { readPage } from './read-page.mjs';
import { ACTS, ledgerProblems, PAGE_COUNT, readLedgerAndPlan } from './ledger-check.mjs';
import { navigationProblems } from './navigation-check.mjs';
import { tokenFaults } from './tokens-check.mjs';

/** Measurements that cannot pass before the set is whole, and the ticket that makes them pass. */
const EXPECTED = new Map();
// Measurement 8 has nothing to match until the feature glossary exists; it is then an expected failure, not a pass.
if (!existsSync(glossaryPath)) EXPECTED.set('8', 'needs the feature glossary (ticket 02)');
const MOST_WORDS = 60;
/** The built file's size budget (ADR 0003). */
const MOST_MB = 5;

/** A run takes about six minutes. One that has not finished in this many is stuck: it stops itself and says so. */
const MOST_MINUTES = 15;
setTimeout(() => {
  console.error(`The check did not finish in ${MOST_MINUTES} minutes and was stopped. Run it again; if it stops again, a page is not settling.`);
  process.exit(2);
}, MOST_MINUTES * 60_000).unref();

const { ledger, plan } = readLedgerAndPlan();
const GRADES = ledger.grades;
const sources = new Map(ledger.sources.map((source) => [source.id, source]));
const rows = new Map(ledger.claims.map((claim) => [claim.id, claim]));

/** The words in the feature glossary's avoid lists ("_Avoid_: a, b (note), c"), as the earlier infographic work reads them. */
function avoidWords() {
  if (!existsSync(glossaryPath)) return null;
  return [
    ...new Set(
      readFileSync(glossaryPath, 'utf8')
        .split(/\r?\n/)
        .filter((line) => line.startsWith('_Avoid_:'))
        .flatMap((line) => line.slice(line.indexOf(':') + 1).split(','))
        .map((item) => item.replace(/\(.*?\)/g, '').trim().toLowerCase())
        .filter(Boolean),
    ),
  ];
}

/**
 * The pages a page shares a finding with, worked out here from the ledger alone and not taken from the set's own
 * code (src/related.ts), so that the two can disagree: a row on both pages, or a row on one related to
 * a row on the other. The numbers of the other pages, sorted.
 */
function sharedFindingPages(number) {
  const here = ledger.claims.filter((claim) => claim.pages.includes(number));
  const others = here.flatMap((claim) => [...claim.pages, ...claim.related.flatMap((id) => rows.get(id)?.pages ?? [])]);
  return [...new Set(others)].filter((other) => other !== number).sort((a, b) => a - b);
}

/** The sizes the set must read at (spec.md, user story 50): a small laptop and a large screen. */
const SIZES = [
  { name: 'laptop', width: 1366, height: 768 },
  { name: 'large screen', width: 2560, height: 1440 },
];
/** The smallest text a reader is asked to read at the laptop size, in CSS pixels: 12 px on the 1920 panel. */
const SMALLEST_TEXT = 8.5;

/** The width and height a PNG file's header gives. */
function pngSize(file) {
  const bytes = readFileSync(file);
  return { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) };
}

/** A shown value as a number: "+38%" is 38, "−10%" is -10. */
const shownNumber = (shown) => Number(shown.replace(/−/g, '-').replace(/[^\d.+-]/g, ''));

/** @type {{ n: string, name: string, problems: string[], note?: string }[]} */
const results = [];
const measure = (n, name, problems, note) => results.push({ n, name, problems, note });

// 0. The ledger and the page plan, before the built set is opened.
measure('0', 'every ledger row has a source, a place and a grade, and names no page the page plan lacks', ledgerProblems(ledger, plan), `${ledger.claims.length} rows, ${plan.pages.length} planned pages`);

const browser = await launchBrowser();
/** What was read off each page, by page id. @type {Map<string, { moving: any, still: any, motion: string, stillMotion: string, sourceOpens: string[], links: string[], related: { number: number, opens: number }[] }>} */
const readings = new Map();
const requests = [];
const errors = [];
let pages = [];
try {
  const first = await openPage(browser);
  // Pages of the plan not built yet are empty panels: navigation reaches them, the measurements do not.
  pages = (await first.page.evaluate(() => window.infographics.pages)).filter((each) => each.built);
  await first.context.close();

  for (const each of pages) {
    const seen = {};
    for (const reducedMotion of ['no-preference', 'reduce']) {
      const opened = await openPage(browser, { pageId: each.id, reducedMotion });
      try {
        const shown = await opened.page.evaluate(() => window.infographics.current().id);
        if (shown !== each.id) throw new Error(`#${each.id} opened the page ${shown}`);
        seen[reducedMotion] = { page: await opened.page.evaluate(readPage), motion: await opened.page.evaluate(() => window.infographics.motion()) };
        if (reducedMotion === 'no-preference') {
          // A source mark can be opened: clicking it shows its record.
          seen.sourceOpens = [];
          for (const mark of await opened.page.locator('[data-source-mark]').all()) {
            await mark.click();
            const target = await mark.getAttribute('popovertarget');
            const open = target ? await opened.page.locator(`#${target}`).isVisible() : false;
            if (!open) seen.sourceOpens.push(`${each.id}: the source mark "${(await mark.textContent())?.trim()}" opens nothing`);
            await opened.page.keyboard.press('Escape');
          }
        }
        if (reducedMotion === 'no-preference') {
          // Every link inside the set, and the cross-references: each is opened, and must show the page it names.
          seen.links = await opened.page.evaluate((id) => [...document.querySelectorAll(`[data-page="${CSS.escape(id)}"] a`)].map((link) => link.getAttribute('href') ?? link.getAttribute('xlink:href') ?? '').filter((href) => href.startsWith('#')), each.id);
          seen.related = [];
          const here = opened.page.locator(`[data-page="${each.id}"]`);
          const mark = here.locator('[data-related-mark]');
          const count = (await mark.count()) === 1 ? await here.locator('[data-related-page]').count() : 0;
          for (let i = 0; i < count; i += 1) {
            await mark.click();
            const link = here.locator('[data-related-page]').nth(i);
            const number = Number(await link.getAttribute('data-related-page'));
            await link.click();
            // The page the link opens is the one on show once this page has left it.
            await opened.page.waitForFunction((id) => !document.querySelector(`[data-page="${CSS.escape(id)}"]`), each.id, { timeout: 5_000 }).catch(() => {});
            const shownNow = await opened.page.evaluate(() => Number(document.querySelector('[data-page]') && window.infographics.current().number));
            seen.related.push({ number, opens: shownNow });
            await opened.page.evaluate((id) => (location.hash = id), each.id);
            await opened.page.waitForFunction((id) => document.querySelector(`[data-page="${CSS.escape(id)}"] [data-related-mark]`), each.id, { timeout: 5_000 });
          }
        }
        requests.push(...opened.requests.map((url) => `${each.id}: ${url}`));
        errors.push(...opened.errors.map((text) => `${each.id} (${reducedMotion}): ${text}`));
      } finally {
        await opened.context.close();
      }
    }
    readings.set(each.id, { moving: seen['no-preference'].page, still: seen.reduce.page, motion: seen['no-preference'].motion, stillMotion: seen.reduce.motion, sourceOpens: seen.sourceOpens, links: seen.links, related: seen.related });
  }
  // The fit: at each size the whole panel is inside the window, and fills it one way.
  const fit = [];
  let smallest = { size: Infinity, at: '' };
  for (const size of SIZES) {
    const opened = await openPage(browser, { reducedMotion: 'reduce', viewport: size });
    try {
      for (const each of pages) {
        await opened.page.evaluate((id) => (location.hash = id), each.id);
        await opened.page.waitForFunction((id) => window.infographics.current().id === id && window.infographics.settled(), each.id, { timeout: 15_000 });
        const read = await opened.page.evaluate((id) => {
          const panel = document.querySelector(`[data-page="${CSS.escape(id)}"]`);
          const box = panel.getBoundingClientRect();
          let least = { size: Infinity, text: '' };
          const walker = document.createTreeWalker(panel, NodeFilter.SHOW_TEXT);
          for (let node = walker.nextNode(); node; node = walker.nextNode()) {
            const holder = node.parentElement;
            if (!node.textContent.trim() || !holder || holder.closest('title, desc, style') || !holder.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
            // The height the text is drawn at: its font size times every scale between it and the window.
            const drawn = holder.closest('svg') ? parseFloat(getComputedStyle(holder).fontSize) * Math.abs(holder.getScreenCTM().d) : parseFloat(getComputedStyle(holder).fontSize) * (box.width / panel.offsetWidth);
            if (drawn < least.size) least = { size: drawn, text: node.textContent.trim().slice(0, 30) };
          }
          return { box: { left: box.left, top: box.top, right: box.right, bottom: box.bottom }, least, scrolls: document.documentElement.scrollWidth > innerWidth || document.documentElement.scrollHeight > innerHeight };
        }, each.id);
        const { left, top, right, bottom } = read.box;
        const inside = left >= -0.5 && top >= -0.5 && right <= size.width + 0.5 && bottom <= size.height + 0.5;
        const fills = right - left >= size.width - 1 || bottom - top >= size.height - 1;
        if (!inside || !fills || read.scrolls) fit.push(`${each.id} at ${size.name} (${size.width}×${size.height}): the panel is at ${[left, top, right, bottom].map((v) => v.toFixed(0)).join(', ')}${read.scrolls ? ' and the window scrolls' : ''}`);
        if (size.name === 'laptop') {
          if (read.least.size < SMALLEST_TEXT - 0.05) fit.push(`${each.id} at ${size.name}: "${read.least.text}" is drawn at ${read.least.size.toFixed(1)} px, under ${SMALLEST_TEXT}`);
          if (read.least.size < smallest.size) smallest = { size: read.least.size, at: `${each.id} "${read.least.text}"` };
        }
      }
      fit.push(...opened.errors.map((text) => `console error at ${size.name}: ${text}`));
    } finally {
      await opened.context.close();
    }
  }
  measure('fit', `at ${SIZES.map((size) => `${size.name} (${size.width}×${size.height})`).join(' and ')} every panel is whole inside the window, and no text is under ${SMALLEST_TEXT} px on the laptop`, fit, `smallest text on the laptop: ${smallest.size.toFixed(1)} px, ${smallest.at}`);
  measure('nav', 'the probe lists the page plan in order; addresses, keys, controls, act marker and arc map open their pages', await navigationProblems(browser, plan));
} finally {
  await browser.close();
}

// 1. Parts of each page; and, for the whole set, its size and its cover of the arc.
measure(
  '1a',
  'each page has a headline, an act marker, a grade and a source mark that opens',
  pages.flatMap((each) => {
    const { moving, sourceOpens } = readings.get(each.id);
    if (moving.missing) return [`${each.id}: the page is not on show at its address`];
    const { headline, act, grade, sourceMarks } = moving.parts;
    const planned = plan.pages.find((other) => other.number === each.number);
    return [
      ...(planned?.id === each.id && planned.act === each.act ? [] : [`${each.id}: page ${each.number} is ${planned ? `${planned.id} (${planned.act}) in the page plan` : 'not in the page plan'}`]),
      ...(headline.length === 1 ? [] : [`${each.id}: ${headline.length} headlines`]),
      ...(act.length === 1 ? [] : [`${each.id}: ${act.length} act markers`]),
      ...(grade.length === 1 && GRADES.includes(grade[0]) ? [] : [`${each.id}: grade ${grade.join(', ') || 'missing'}`]),
      ...(sourceMarks.length > 0 ? [] : [`${each.id}: no source mark`]),
      ...sourceOpens,
    ];
  }),
);
const uncovered = ACTS.filter((act) => !pages.some((each) => each.act === act));
const unbuilt = plan.pages.filter((planned) => !pages.some((each) => each.id === planned.id));
measure('1b', `the set has ${PAGE_COUNT.least} to ${PAGE_COUNT.most} pages, every act has a page, and every page of the page plan is built`, [
  ...unbuilt.map((planned) => `page ${planned.number}, ${planned.id}, is not built: it is an empty panel`),
  ...(pages.length >= PAGE_COUNT.least && pages.length <= PAGE_COUNT.most ? [] : [`${pages.length} page(s)`]),
  ...(uncovered.length === 0 ? [] : [`no page in the act(s): ${uncovered.join(', ')}`]),
]);

// 2. Claims against the ledger.
measure(
  '2',
  'every claim drawn has a ledger row with a source and a place; every row a page uses is on it; no number without a claim',
  pages.flatMap((each) => {
    const { moving } = readings.get(each.id);
    if (moving.missing) return [];
    const problems = [];
    for (const id of moving.claims) {
      const row = rows.get(id);
      if (!row) problems.push(`${each.id}: the claim ${id} has no ledger row`);
      else if (!sources.has(row.source) || !row.place?.trim()) problems.push(`${each.id}: the row ${id} has no known source or no place in it`);
      else if (!row.pages.includes(each.number)) problems.push(`${each.id}: the row ${id} does not name page ${each.number}`);
    }
    for (const row of ledger.claims.filter((claim) => claim.pages.includes(each.number))) {
      if (!moving.claims.includes(row.id)) problems.push(`${each.id}: the row ${row.id} names page ${each.number} but is not drawn on it`);
    }
    for (const text of moving.unclaimed) problems.push(`${each.id}: a number with no claim: "${text.slice(0, 60)}"`);
    for (const { claim, shown } of moving.values) {
      const value = rows.get(claim ?? '')?.value;
      if (value === undefined || shownNumber(shown) !== value) problems.push(`${each.id}: "${shown}" is shown for ${claim}, the ledger holds ${value}`);
    }
    return problems;
  }),
  (() => {
    const built = new Set(pages.map((each) => each.number));
    const later = ledger.claims.filter((claim) => claim.pages.some((number) => !built.has(number)));
    const unused = ledger.claims.filter((claim) => claim.pages.length === 0);
    return `${ledger.claims.length - unused.length} rows are used on a page; ${unused.length} are marked unused (they name no page)${later.length > 0 ? `; ${later.length} row(s) name pages not built yet` : ''}`;
  })(),
);

// 3. Words outside drawing labels.
measure(
  '3',
  `no page has more than ${MOST_WORDS} words outside drawing labels`,
  pages.flatMap((each) => {
    const { words } = readings.get(each.id).moving;
    return words && words.length > MOST_WORDS ? [`${each.id}: ${words.length} words`] : [];
  }),
  pages.map((each) => `${each.id} ${readings.get(each.id).moving.words?.length ?? 0}`).join(', '),
);

// 4. No request leaves the file, no console error, in either motion.
const builtMb = statSync(builtPath).size / 1024 / 1024;
measure(
  '4',
  `no request leaves the file, no console error, and the file is within ${MOST_MB} MB`,
  [...requests.map((url) => `request ${url}`), ...errors.map((text) => `console error ${text}`), ...(builtMb > MOST_MB ? [`the built file is ${builtMb.toFixed(2)} MB`] : [])],
  `${builtMb.toFixed(2)} MB`,
);

// 5. The style guide's contrast contract.
measure(
  '5',
  'contrast holds on every page: 4.5:1 for text (3:1 large), 3:1 for marks',
  pages.flatMap((each) => {
    const { moving, still } = readings.get(each.id);
    // Both the motion's rest and the still are measured; a fault found in both is reported once.
    const faults = (kind) => [...new Set([...(moving.contrast?.[kind] ?? []), ...(still.contrast?.[kind] ?? [])])];
    return [...faults('texts').map((problem) => `${each.id}: text ${problem}`), ...faults('marks').map((problem) => `${each.id}: mark ${problem}`)];
  }),
);

// 6. Reduced motion shows the still, with the same claims.
measure(
  '6',
  'under reduced motion every page shows its still, carrying the same claim ids',
  pages.flatMap((each) => {
    const { moving, still, stillMotion } = readings.get(each.id);
    const problems = stillMotion === 'still' ? [] : [`${each.id}: plays its motion under reduced motion`];
    if (JSON.stringify(moving.claims) !== JSON.stringify(still.claims)) problems.push(`${each.id}: the still carries ${still.claims?.join(' ')} and the motion ${moving.claims?.join(' ')}`);
    return problems;
  }),
  pages.map((each) => `${each.id} ${readings.get(each.id).motion}`).join(', '),
);

// 7. Exported images.
measure(
  '7',
  'one exported image per page at 1920×1080',
  pages.flatMap((each) => {
    const file = path.join(exportDir, exportName(each));
    if (!existsSync(file)) return [`${each.id}: no ${path.relative(featureDir, file)} (run npm run export)`];
    const { width, height } = pngSize(file);
    return width === PANEL.width && height === PANEL.height ? [] : [`${each.id}: ${width}×${height}`];
  }),
);

// 8. No avoided word is visible, in the singular or the plural ("wrapper" also finds "wrappers"). The plural
// takes "es" only after s, x, z, ch or sh, so that "stat" does not find "states".
const avoid = avoidWords();
const plural = (word) => (/(s|x|z|ch|sh)$/i.test(word) ? '(es)?' : 's?');
measure(
  '8',
  'no word from the feature glossary’s avoid lists is visible',
  avoid === null ? ['no feature glossary in the feature folder'] : pages.flatMap((each) => {
    const { visibleText } = readings.get(each.id).moving;
    return avoid.filter((word) => new RegExp(`\\b${word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}${plural(word)}\\b`, 'i').test(visibleText ?? '')).map((word) => `${each.id}: "${word}"`);
  }),
  avoid === null ? 'no feature glossary yet: nothing measured' : `${avoid.length} avoided words`,
);

// 9. Planning items point to earlier pages.
const planPages = pages.filter((each) => each.act === 'plan');
measure('9', 'every planning item points to at least one earlier page', [
  ...(planPages.length === 0 ? ['no planning page in the set yet'] : []),
  ...planPages.flatMap((each) => {
    const items = readings.get(each.id).moving.planItems ?? [];
    return [
      ...(items.length === 0 ? [`${each.id}: no planning items`] : []),
      ...items.filter((item) => !item.refs.some((number) => number < each.number && pages.some((other) => other.number === number))).map((item) => `${each.id}: "${item.item}" points to no earlier page`),
    ];
  }),
]);

// t. The identity: tokens only, its contrast, and grades that survive greyscale (tokens-check.mjs).
measure('t', 'no page or drawing holds a colour or font value; the identity keeps its contrast contract; the evidence grades are told apart by line and fill alone', tokenFaults());

// x. Cross-references: pages that share a finding point at each other, and every link inside the set opens a built page.
const builtIds = new Set(pages.map((each) => each.id));
measure(
  'x',
  'pages that share a finding point at each other, each cross-reference opens the page it names, and every link inside the set opens a built page',
  pages.flatMap((each) => {
    const { related = [], links = [] } = readings.get(each.id);
    const want = sharedFindingPages(each.number);
    const shown = related.map((link) => link.number).sort((a, b) => a - b);
    return [
      ...(JSON.stringify(shown) === JSON.stringify(want) ? [] : [`${each.id}: points at page(s) ${shown.join(', ') || 'none'}; the ledger's related rows reach ${want.join(', ') || 'none'}`]),
      ...related.filter((link) => link.opens !== link.number).map((link) => `${each.id}: the cross-reference to page ${link.number} opens page ${link.opens}`),
      ...[...new Set(links)].filter((href) => !builtIds.has(decodeURIComponent(href.slice(1)))).map((href) => `${each.id}: the link ${href} opens no built page`),
    ];
  }),
  `${pages.reduce((sum, each) => sum + (readings.get(each.id).related?.length ?? 0), 0)} cross-references`,
);

let failed = 0;
for (const { n, name, problems, note } of results) {
  const expected = EXPECTED.get(n);
  const verdict = problems.length === 0 ? (expected ? 'XPASS' : 'pass') : expected ? 'XFAIL' : 'FAIL';
  if (verdict === 'FAIL') failed += 1;
  console.log(`${verdict.padEnd(5)}  ${n.padEnd(3)}  ${name}${expected ? `  (expected: ${expected})` : ''}`);
  if (note) console.log(`           ${note}`);
  for (const problem of problems.slice(0, 12)) console.log(`           ${problem}`);
  if (problems.length > 12) console.log(`           and ${problems.length - 12} more`);
  if (verdict === 'XPASS') console.log('           passes now: take it off EXPECTED in scripts/check.mjs');
}
console.log(failed === 0 ? `checked ${pages.length} page(s): every measurement passes or fails as expected` : `${failed} measurement(s) failed`);
if (failed > 0) process.exitCode = 1;
