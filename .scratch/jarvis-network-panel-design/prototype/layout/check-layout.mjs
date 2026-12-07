/**
 * The Jarvis layout version's own checks (ticket 20), offline, in Playwright. Measured facts only (the
 * ready signal, boxes, DOM text, console and requests), never pixels.
 *
 *   1. The version file reaches ready with no console error and no request, at 1440 and 1024 px, light and dark.
 *   2. The other regions are unchanged. At both widths and in several states, every region but the centre
 *      (strip, tabs, focus, findings, usage, skills, brain, tiers) and the prototype bar has the same box,
 *      the same DOM text and markup, and the same box for every element inside it, as in the original
 *      jarvis-layout.pre-panel.html (the page before the panel, which was jarvis-layout.prototype.html until
 *      layout v3 took its place). The centre region's own box is the same too.
 *   3. The original Jarvis layout prototype's sources and pre-panel page are byte-identical
 *      (../original-prototype.sha256).
 *   4. The version file is what the sources build now (layout/build.mjs --verify), unless --no-verify.
 *   5. With --meta: the meta prototype's checks (scripts/check-meta.mjs and every scripts/check-meta-*.mjs),
 *      one at a time, inside this layout (META_LAYOUT, scripts/page.mjs) at 1440 and at 1024 px.
 *
 * Usage, from the prototype folder:
 *   node layout/check-layout.mjs [--version vN] [--meta] [--no-verify]
 * Without --version it checks the newest file in layout/versions/.
 */
import { execFileSync, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { launchBrowser, prototypeDir } from '../scripts/page.mjs';
import { originalDir, versions } from './build.mjs';

const arg = (name) => { const at = process.argv.indexOf(name); return at >= 0 ? process.argv[at + 1] : null; };
const wanted = arg('--version');
// META_LAYOUT_FILE (as for scripts/page.mjs) checks an unreleased build, e.g. dist/jarvis-layout.next.html, without step 4
const version = process.env.META_LAYOUT_FILE ? { n: 'ext', file: path.resolve(process.env.META_LAYOUT_FILE) }
  : wanted ? versions().find((v) => `v${v.n}` === wanted) : versions().at(-1);
if (!version) throw new Error(wanted ? `no layout/versions/jarvis-layout.${wanted}.html` : 'no released version in layout/versions/');
const name = `v${version.n}`;
if (version.n === 'ext') process.argv.push('--no-verify');
const original = path.join(originalDir(), 'jarvis-layout.pre-panel.html');
const WIDTHS = [1440, 1024];
const OTHERS = ['strip', 'tabs', 'focus', 'findings', 'usage', 'skills', 'brain', 'tiers'];

let failed = 0;
function verdict(ok, what) {
  if (!ok) failed += 1;
  console.log(`  ${ok ? 'PASS' : 'FAIL'}  ${what}`);
}

const browser = await launchBrowser();
/** Opens a file at a viewport with a query string, collecting console errors and non-local requests. */
async function open(file, width, query, { ready }) {
  const context = await browser.newContext({ viewport: { width, height: 900 }, reducedMotion: 'reduce', offline: true });
  const page = await context.newPage();
  const errors = [], requests = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('request', (r) => { const u = r.url(); if (!/^(file|data|blob):/.test(u)) requests.push(u); });
  await page.goto(pathToFileURL(file).href + query);
  if (ready) await page.waitForSelector('html[data-ready="true"]', { state: 'attached', timeout: 30_000 });
  await page.evaluate(() => document.fonts.ready.then(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))));
  return { page, context, errors, requests };
}

/** Each region but the centre, and the prototype bar: box, text, markup and every inner box (client px). */
const regionFacts = (others) => {
  const round = (r) => [r.x, r.y, r.width, r.height].map((v) => Math.round(v * 2) / 2);
  const of = (el) => el && {
    box: round(el.getBoundingClientRect()),
    text: el.innerText,
    html: el.innerHTML,
    inner: [...el.querySelectorAll('*')].map((x) => round(x.getBoundingClientRect()).join(',')).join(' '),
  };
  return {
    ...Object.fromEntries(others.map((r) => [r, of(document.querySelector(`[data-region=${r}]`))])),
    proto: of(document.getElementById('proto')),
    centreBox: round(document.querySelector('[data-region=centre]').getBoundingClientRect()),
    theme: document.documentElement.dataset.theme,
  };
};

try {
  // ---------- 1. opens offline, clean ----------
  console.log(path.relative(prototypeDir, version.file));
  for (const width of WIDTHS) for (const theme of ['light', 'dark']) {
    const o = await open(version.file, width, `#theme=${theme}`, { ready: true });
    const facts = await o.page.evaluate(() => ({ hook: !!window.metaPanel?.ready, canvas: !!document.querySelector('[data-region=centre] .galaxy canvas'), theme: document.documentElement.dataset.theme }));
    await o.context.close();
    verdict(o.errors.length === 0 && o.requests.length === 0 && facts.hook && facts.canvas && facts.theme === theme,
      `${width} px, ${theme}: ready, the panel drawn, no console error, no request${o.errors.length + o.requests.length ? `: ${[...o.errors, ...o.requests].join(' | ').slice(0, 300)}` : ''}`);
  }

  // ---------- 2. the other regions are unchanged ----------
  console.log('The other regions, against the original jarvis-layout.pre-panel.html');
  // the same query string opens both: the original reads it, the version reads it after its fragment
  // the theme is named in every state: the original is light by default, the version dark since v4 (the owner, 2026-12-07)
  const states = ['?theme=light', '?theme=dark', '?focus=T2&theme=light', '?focus=tool:autoresearch&theme=dark', '?state=day1&cat=hide&theme=light', '?legend=on&theme=dark'];
  for (const width of WIDTHS) for (const query of states) {
    const a = await open(original, width, query, { ready: false });
    const before = await a.page.evaluate(regionFacts, OTHERS);
    await a.context.close();
    const b = await open(version.file, width, query, { ready: true });
    const after = await b.page.evaluate(regionFacts, OTHERS);
    await b.context.close();
    const differ = [...OTHERS, 'proto'].filter((r) => JSON.stringify(before[r]) !== JSON.stringify(after[r])).map((r) => {
      const x = before[r], y = after[r];
      return `${r} (${['box', 'text', 'html', 'inner'].filter((k) => JSON.stringify(x?.[k]) !== JSON.stringify(y?.[k])).join(', ')})`;
    });
    const centre = JSON.stringify(before.centreBox) === JSON.stringify(after.centreBox);
    verdict(differ.length === 0 && centre && before.theme === after.theme && b.errors.length === 0 && b.requests.length === 0,
      `${width} px ${query || '(rest)'}: ${OTHERS.length} regions and the prototype bar unchanged (box, text, markup, ${after.strip.inner.split(' ').length + OTHERS.slice(1).reduce((s, r) => s + after[r].inner.split(' ').length, 0)} inner boxes); centre box ${after.centreBox.slice(2).join(' × ')}${centre ? '' : ` (original ${before.centreBox.slice(2).join(' × ')})`}${differ.length ? `; differ: ${differ.join(', ')}` : ''}`);
  }
} finally {
  await browser.close();
}

// ---------- 3. the original is byte-identical ----------
console.log('The original');
const lines = readFileSync(path.resolve(prototypeDir, '..', 'original-prototype.sha256'), 'utf8').trim().split('\n');
const changed = lines.filter((line) => {
  const [hash, file] = line.split(/\s+\*?/);
  try { return createHash('sha256').update(readFileSync(path.join(originalDir(), file))).digest('hex') !== hash; } catch { return true; }
});
verdict(changed.length === 0, `the original Jarvis layout prototype's sources and pre-panel page are byte-identical (${lines.length} files)${changed.length ? `: ${changed.join(', ')}` : ''}`);

// ---------- 4. the version is what the sources build ----------
if (!process.argv.includes('--no-verify')) {
  console.log('Reproducible');
  let same = true;
  try { execFileSync(process.execPath, ['layout/build.mjs', '--verify', name], { cwd: prototypeDir, stdio: 'pipe' }); } catch { same = false; }
  verdict(same, `jarvis-layout.${name}.html is what layout/build.mjs builds, from the sources now or from its release commit`);
}

// ---------- 5. the meta checks inside the layout ----------
if (process.argv.includes('--meta')) {
  const scripts = ['check-meta.mjs', ...readdirSync(path.join(prototypeDir, 'scripts')).filter((f) => /^check-meta-\d+\.mjs$/.test(f)).sort()];
  for (const width of WIDTHS) {
    console.log(`The meta checks inside the layout at ${width} px (one at a time)`);
    for (const script of scripts) {
      const run = spawnSync(process.execPath, [`scripts/${script}`], { cwd: prototypeDir, encoding: 'utf8', env: { ...process.env, META_LAYOUT: String(width), META_LAYOUT_FILE: version.file } });
      const out = `${run.stdout}${run.stderr}`;
      const passes = (out.match(/^\s+PASS /gm) ?? []).length;
      const fails = out.split('\n').filter((l) => /^\s+FAIL /.test(l));
      verdict(run.status === 0 && fails.length === 0, `${script}: ${passes} pass${fails.length ? `; ${fails.map((l) => l.trim()).join(' / ').slice(0, 600)}` : ''}${run.status !== 0 && !fails.length ? `; exit ${run.status}: ${out.trim().split('\n').slice(-3).join(' ').slice(0, 300)}` : ''}`);
    }
  }
}

console.log(failed === 0 ? `all layout checks pass (${name})` : `${failed} layout check(s) failed (${name})`);
if (failed > 0) process.exitCode = 1;
