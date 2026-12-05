/**
 * The redesign-21 contact sheet: captures/redesign-21/index.html, one offline page that shows every
 * capture before | after, side by side, for the owner to judge (the spec's "Visual evaluation
 * protocol"). A pair is two pictures with the same relative name:
 *
 *   Panel           before/panel/<file>             | after/panel/<file>
 *   Representative  before/rep/<file>               | after/rep/<file>
 *   Assets          before/assets/<asset-id>/<file> | ../<asset-id>/<file>   (captures/<asset-id>/, recaptured in place)
 *   Layout          ../layout-v1/<file>             | ../layout-v2-candidate/<file>
 *   Form alone      before/form/<folder>/<file>     | ../<folder>/<file>     (captures/form-alone/, captures/form-alone-12/)
 *
 * A side that has no picture of that name shows "not captured yet". A pair whose two files hold the
 * same bytes says so: until an asset is recaptured, its "after" is still the v1 picture. The page
 * loads its images lazily, filters by words in a name, and needs nothing but the pictures beside it:
 * no script library, no font, no network. It takes its colours from the browser (CSS system colours
 * and color-scheme), so it names none. Run it again after any capture; it reads what is on disk.
 *
 * Usage, from the prototype folder:  node scripts/contact-sheet-21.mjs
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { builtAssets } from '../src/registry.ts';
import { OUT, pngSize, rel, sha256 } from './redesign-21.mjs';

/** Text as HTML text or an attribute value. */
const esc = (/** @type {unknown} */ text) => String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
/** A folder from the page's own folder, as a URL: each part encoded, '..' kept. */
const url = (/** @type {string} */ folder, /** @type {string} */ name) => [...folder.split('/'), name].map((part) => (part === '..' ? part : encodeURIComponent(part))).join('/');
const pngsIn = (/** @type {string} */ folder) => {
  const dir = path.join(OUT, folder);
  return existsSync(dir) ? readdirSync(dir).filter((name) => name.endsWith('.png')) : [];
};
const foldersIn = (/** @type {string} */ folder) => {
  const dir = path.join(OUT, folder);
  return existsSync(dir) ? readdirSync(dir, { withFileTypes: true }).filter((entry) => entry.isDirectory()).map((entry) => entry.name) : [];
};
const readJson = (/** @type {string} */ file) => (existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : null);

// ---------- what is on disk ----------
mkdirSync(OUT, { recursive: true });
const manifests = { before: readJson(path.join(OUT, 'before', 'manifest.json')), after: readJson(path.join(OUT, 'after', 'manifest.json')) };
/** How each picture was taken, by the name its side's manifest gives it. */
const byFile = (/** @type {any} */ manifest) => new Map((manifest?.files ?? []).map((/** @type {any} */ record) => [record.file, record]));
const recordsByFile = { before: byFile(manifests.before), after: byFile(manifests.after) };

/** The built assets in registry order, then any other folder the before side holds. */
const assetIds = [...new Set([...builtAssets().map((record) => record.id), ...foldersIn('before/assets').sort()])];
const formFolders = [...new Set(['form-alone', 'form-alone-12', ...foldersIn('before/form').sort()])];

/**
 * The groups: each set pairs a "before" folder with an "after" folder (both from captures/redesign-21/).
 * `manifest` is the folder's name in the side's manifest, where it has one.
 * @type {{ id: string, title: string, about: string, sets: { title: string | null, before: string, after: string, manifest?: string }[] }[]}
 */
const GROUPS = [
  {
    id: 'panel', title: 'Panel',
    about: 'The composed panel: the meta page\'s region, 808 x 640 in a 1440 x 900 viewport, at reduced-motion rest. Names are theme--tier--state; @2x is device pixel ratio 2.',
    sets: [{ title: null, before: 'before/panel', after: 'after/panel', manifest: 'panel' }],
  },
  {
    id: 'rep', title: 'Representative',
    about: 'Asset pages, <asset-id>--<state>--<view>, each at 720 x 720 with device pixel ratio 2 (@2x) and at 1440 x 900: every asset\'s first state and view, the cluster gem lit and unlit in each view, each status and liveness asset in each view.',
    sets: [{ title: null, before: 'before/rep', after: 'after/rep', manifest: 'rep' }],
  },
  {
    id: 'assets', title: 'Assets',
    about: 'Every asset page state x view x {1440 x 900, 720 x 720}. Before is the copy of the committed v1 captures (before/assets/<asset-id>/); after is captures/<asset-id>/ itself, recaptured in place with npm run capture.',
    sets: assetIds.map((id) => ({ title: id, before: `before/assets/${id}`, after: `../${id}`, manifest: `assets/${id}` })),
  },
  {
    id: 'layout', title: 'Layout',
    about: 'The integrated Jarvis layout: captures/layout-v1/ beside captures/layout-v2-candidate/.',
    sets: [{ title: null, before: '../layout-v1', after: '../layout-v2-candidate' }],
  },
  {
    id: 'form', title: 'Form alone',
    about: 'The greyscale "form alone" captures: the copy of the committed ones (before/form/<folder>/) beside captures/<folder>/, recaptured in place.',
    sets: formFolders.map((folder) => ({ title: folder, before: `before/form/${folder}`, after: `../${folder}`, manifest: `form/${folder}` })),
  },
];

/** One side of a pair: the picture's URL and size, or null when that side has no picture of the name. */
function sideOf(/** @type {string} */ folder, /** @type {string} */ name) {
  const file = path.join(OUT, folder, name);
  if (!existsSync(file)) return null;
  const [width, height] = pngSize(file);
  return { file, href: url(folder, name), width, height, bytes: statSync(file).size };
}

/** How the before picture was taken, in a line, when its manifest says. */
function howTaken(/** @type {any} */ record) {
  if (!record) return '';
  const parts = [];
  if (record.page) parts.push(`${record.page}${record.fragment ? ` at ${record.fragment}` : ''}`);
  if (record.viewport) parts.push(`viewport ${record.viewport.join(' x ')}${record.dpr ? `, device pixel ratio ${record.dpr}` : ''}`);
  if (record.reducedMotion === 'no-preference') parts.push('full motion');
  if (record.note) parts.push(record.note);
  return parts.join('; ');
}

let total = 0;
const sections = GROUPS.map((group) => {
  const tally = { pairs: 0, both: 0, beforeOnly: 0, afterOnly: 0, same: 0 };
  const sets = group.sets.map((set) => {
    const names = [...new Set([...pngsIn(set.before), ...pngsIn(set.after)])].sort();
    const rows = names.map((name) => {
      const before = sideOf(set.before, name), after = sideOf(set.after, name);
      const same = !!before && !!after && before.bytes === after.bytes && sha256(before.file) === sha256(after.file);
      tally.pairs += 1;
      if (before && after) tally.both += 1; else if (before) tally.beforeOnly += 1; else tally.afterOnly += 1;
      if (same) tally.same += 1;
      const sizes = [...new Set([before, after].filter(Boolean).map((each) => `${each?.width} x ${each?.height}`))];
      const flags = [
        sizes.length > 1 ? `the sizes differ: ${sizes.join(' and ')} px` : `${sizes[0]} px`,
        same ? 'the same bytes on both sides: not recaptured yet, or unchanged' : '',
        howTaken(set.manifest ? recordsByFile.before.get(`${set.manifest}/${name}`) ?? recordsByFile.after.get(`${set.manifest}/${name}`) : null),
      ].filter(Boolean);
      const figure = (/** @type {string} */ label, /** @type {ReturnType<typeof sideOf>} */ side) => (side
        ? `<figure><figcaption>${label}</figcaption><a href="${esc(side.href)}" target="_blank" rel="noopener"><img loading="lazy" decoding="async" src="${esc(side.href)}" width="${side.width}" height="${side.height}" alt="${esc(`${label}: ${set.title ? `${set.title}/` : ''}${name}`)}"></a></figure>`
        : `<figure><figcaption>${label}</figcaption><p class="none">not captured yet</p></figure>`);
      const key = [group.title, set.title ?? '', name].join(' ').toLowerCase();
      return `<article class="pair" data-key="${esc(key)}"${before && after ? ' data-both="1"' : ''}${same ? ' data-same="1"' : ''}>`
        + `<h4>${esc(name)} <small>${esc(flags.join(' · '))}</small></h4>`
        + `<div class="sides">${figure('before', before)}${figure('after', after)}</div></article>`;
    });
    if (!rows.length) return set.title ? '' : '<p class="none">not captured yet: neither side has a picture</p>';
    return `<section class="set">${set.title ? `<h3>${esc(set.title)} <small>${rows.length} ${rows.length === 1 ? 'pair' : 'pairs'}</small></h3>` : ''}\n${rows.join('\n')}\n</section>`;
  }).filter(Boolean);
  total += tally.pairs;
  const counts = tally.pairs
    ? [`${tally.pairs} ${tally.pairs === 1 ? 'pair' : 'pairs'}`, `${tally.both} with both sides`, tally.beforeOnly ? `${tally.beforeOnly} before only` : '', tally.afterOnly ? `${tally.afterOnly} after only` : '', tally.same ? `${tally.same} with the same bytes on both sides` : ''].filter(Boolean).join(', ')
    : 'nothing captured on either side';
  console.log(`${group.title}: ${counts}`);
  return {
    group, tally,
    html: `<section class="group" id="g-${group.id}"><h2>${esc(group.title)} <small>${esc(counts)}</small></h2>\n<p class="dim">${esc(group.about)}</p>\n${sets.join('\n') || '<p class="none">not captured yet: neither side has a picture</p>'}\n</section>`,
  };
});

// ---------- the head of the page: what each side is, and the frame-time records ----------
const short = (/** @type {unknown} */ commit) => String(commit ?? 'unknown').slice(0, 12);
/** The pictures the capture script drew itself (a copied capture's record carries no renderer). */
const drawnBy = (/** @type {any} */ manifest) => (manifest?.files ?? []).filter((/** @type {any} */ record) => record.renderer);
const renderersOf = (/** @type {any} */ manifest) => [...new Set(drawnBy(manifest).map((/** @type {any} */ record) => record.renderer))];

function sideLine(/** @type {'before' | 'after'} */ side) {
  const manifest = manifests[side];
  if (!manifest) return `<li><b>${side}</b>: not captured yet (no ${side}/manifest.json)</li>`;
  const run = manifest.lastRun ?? {};
  const counts = Object.entries(manifest.counts ?? {}).filter(([, count]) => count).map(([level, count]) => `${level} ${count}`).join(', ');
  /** @type {Map<string, number>} */
  const commits = new Map();
  for (const record of drawnBy(manifest)) commits.set(record.commit, (commits.get(record.commit) ?? 0) + 1);
  const drawnAt = [...commits].sort((a, b) => b[1] - a[1]).map(([commit, count]) => `<code>${esc(short(commit))}</code>${commits.size > 1 ? ` (${count})` : ''}`).join(', ');
  const renderers = renderersOf(manifest);
  return `<li><b>${side}</b>: ${esc(counts || 'no files')}`
    + `${drawnAt ? `; panel and rep drawn at commit ${drawnAt}` : ''}`
    + `${run.sourcesLastChangedAt ? `, sources last changed at <code>${esc(short(run.sourcesLastChangedAt))}</code>` : ''}`
    + `${run.uncommittedSources?.length ? `, with ${run.uncommittedSources.length} uncommitted source file(s) in the last run` : ''}`
    + `${renderers.length ? `; by ${esc(renderers.join(' and '))}` : ''}`
    + `; last run ${esc(run.written ?? 'at an unknown time')}`
    + `${run.failed?.length ? `, in which <b>${run.failed.length} shot(s) failed</b>` : ''}`
    + ` (<a href="${side}/manifest.json">manifest</a>)</li>`;
}

/** A line for the head of the page when the two sides were not drawn by the same renderer: the pictures then differ by more than the sources. */
function rendererLine() {
  const before = renderersOf(manifests.before), after = renderersOf(manifests.after);
  if (!before.length || !after.length || (before.length === 1 && after.length === 1 && before[0] === after[0])) return '';
  return `<p><b>The two sides were not drawn by the same renderer</b>: before by ${esc(before.join(' and '))}; after by ${esc(after.join(' and '))}.</p>`;
}

const ms = (/** @type {unknown} */ value) => (typeof value === 'number' ? value.toFixed(1) : 'n/a');
const perf = readdirSync(OUT).filter((name) => /^perf-.+\.json$/.test(name)).sort().map((name) => {
  const record = readJson(path.join(OUT, name));
  const runs = (record?.runs ?? []).map((/** @type {any} */ run) => `<tr><td>${esc(run.tier)}</td><td>${esc(run.dpr)}</td><td>${esc(run.canvas ? run.canvas.join(' x ') : 'n/a')}</td>`
    + `<td>${esc(run.frames?.intervals ?? 'n/a')}</td><td>${ms(run.frames?.intervalP50)}</td><td>${ms(run.frames?.intervalP95)}</td><td>${ms(run.frames?.workP50)}</td><td>${ms(run.frames?.workP95)}</td>`
    + `<td>${esc(run.drawCalls ?? 'n/a')}</td><td>${run.valid ? 'yes' : `no: ${esc((run.reasons ?? []).join('; '))}`}</td></tr>`).join('\n');
  return `<details><summary><a href="${esc(encodeURIComponent(name))}">${esc(name)}</a>: ${record?.valid ? 'a valid measurement' : `<b>not a valid measurement</b>${record?.reason ? ` (${esc(record.reason)})` : ''}`}`
    + `${record?.note ? `; note: ${esc(record.note)}` : ''}; commit <code>${esc(String(record?.commit ?? 'unknown').slice(0, 12))}</code>; ${esc(record?.gpu ?? 'no renderer string')}</summary>\n`
    + `<table><thead><tr><th>tier</th><th>DPR</th><th>canvas px</th><th>intervals</th><th>interval p50 ms</th><th>p95 ms</th><th>work p50 ms</th><th>p95 ms</th><th>draw calls</th><th>valid</th></tr></thead>\n<tbody>${runs}</tbody></table></details>`;
});

const STYLE = `
:root { color-scheme: dark; }
:root[data-scheme=light] { color-scheme: light; }
html { background: Canvas; color: CanvasText; }
body { margin: 0; font: 13px/1.45 ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; }
header { position: sticky; top: 0; z-index: 1; background: Canvas; border-bottom: 1px solid GrayText; padding: 8px 16px; }
main { padding: 0 16px 64px; }
h1 { font-size: 15px; margin: 0 0 6px; }
h2 { font-size: 15px; margin: 36px 0 4px; padding-top: 10px; border-top: 1px solid GrayText; }
h3 { font-size: 13px; margin: 24px 0 4px; }
h4 { font-size: 12px; margin: 0 0 4px; overflow-wrap: anywhere; }
small, .dim, figcaption { color: GrayText; font-weight: 400; }
.dim { margin: 4px 0; max-width: 110ch; }
.bar { display: flex; flex-wrap: wrap; gap: 6px 16px; align-items: center; }
.bar input[type=search] { flex: 1 1 320px; min-width: 0; font: inherit; padding: 4px 6px; }
nav { margin-top: 6px; display: flex; flex-wrap: wrap; gap: 4px 16px; }
ul { margin: 6px 0; padding-left: 18px; }
.pair { margin: 12px 0 22px; }
.sides { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; align-items: start; }
figure { margin: 0; min-width: 0; }
figcaption { font-size: 11px; text-transform: uppercase; letter-spacing: 0.08em; margin-bottom: 2px; }
img { display: block; max-width: 100%; height: auto; border: 1px solid GrayText; }
.none { margin: 0; padding: 24px 12px; border: 1px dashed GrayText; color: GrayText; }
table { border-collapse: collapse; margin: 6px 0 10px; }
th, td { border: 1px solid GrayText; padding: 2px 8px; text-align: right; font-weight: 400; }
th { color: GrayText; }
[hidden] { display: none !important; }
`;

// The page's own script: the filter and the three switches. No template text inside it.
const SCRIPT = [
  "const find = (selector) => document.querySelector(selector);",
  "const words = find('.q'), both = find('.both'), changed = find('.changed'), light = find('.light'), count = find('.count');",
  "const pairs = [...document.querySelectorAll('.pair')];",
  "function apply() {",
  "  const terms = words.value.toLowerCase().split(/\\s+/).filter(Boolean);",
  "  const active = terms.length > 0 || both.checked || changed.checked;",
  "  let shown = 0;",
  "  for (const pair of pairs) {",
  "    const key = pair.dataset.key;",
  "    pair.hidden = terms.some((term) => !key.includes(term)) || (both.checked && !pair.dataset.both) || (changed.checked && !!pair.dataset.same);",
  "    if (!pair.hidden) shown += 1;",
  "  }",
  "  for (const block of document.querySelectorAll('.set, .group')) block.hidden = active && !block.querySelector('.pair:not([hidden])');",
  "  count.textContent = shown + ' of ' + pairs.length + ' pairs shown';",
  "  document.documentElement.dataset.scheme = light.checked ? 'light' : 'dark';",
  "}",
  "for (const control of [words, both, changed, light]) control.addEventListener('input', apply);",
  "apply();",
].join('\n');

const html = `<!doctype html>
<html lang="en" data-scheme="dark">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Redesign 21: before | after</title>
<style>${STYLE}</style>
</head>
<body>
<header>
<h1>Redesign 21: before | after <small>captures for judging, never for assertions</small></h1>
<div class="bar">
<input type="search" class="q" placeholder="filter: words in a group, asset or file name, e.g. panel dark hover 2x" aria-label="Filter the pairs by words in their names">
<label><input type="checkbox" class="both"> both sides only</label>
<label><input type="checkbox" class="changed"> hide pairs with the same bytes</label>
<label><input type="checkbox" class="light"> light page</label>
<span class="count dim"></span>
</div>
<nav>${sections.map(({ group, tally }) => `<a href="#g-${group.id}">${esc(group.title)} <small>${tally.pairs}</small></a>`).join('\n')}
<a href="#g-perf">Frame time <small>${perf.length}</small></a></nav>
</header>
<main>
<ul>
${sideLine('before')}
${sideLine('after')}
</ul>
${rendererLine()}
<p class="dim">Both sides are drawn by the same script (scripts/capture-redesign-21.mjs) from the test-only build that treats every registry entry with a version as approved: the same cameras, viewports, data state, and reduced-motion rest. A picture opens at full size in a new tab.</p>
${sections.map((section) => section.html).join('\n')}
<section id="g-perf"><h2>Frame time <small>${perf.length ? `${perf.length} record(s), scripts/perf-21.mjs` : 'not measured yet'}</small></h2>
<p class="dim">Frame intervals and each frame's own work at the 808 x 640 region, full motion, on the machine's GPU (spec D18). Numbers, not pictures: they are here so the judge has them beside the look.</p>
${perf.join('\n') || '<p class="none">not measured yet</p>'}
</section>
</main>
<script>
${SCRIPT}
</script>
</body>
</html>
`;

const out = path.join(OUT, 'index.html');
writeFileSync(out, html);
console.log(`${rel(out)}: ${total} pairs, ${(html.length / 1024).toFixed(0)} kB`);
